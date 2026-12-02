import JSZip from 'jszip';
import mammoth from 'mammoth/mammoth.browser';
import * as XLSX from 'xlsx';

const CODE_MARKUP_TEXT_EXTS = new Set([
  'txt', 'md', 'json', 'xml', 'yaml', 'yml', 'sql', 'log', 'ini', 'env',
  'cpp', 'c', 'h', 'hpp', 'py', 'java', 'js', 'jsx', 'ts', 'tsx',
  'html', 'css', 'scss', 'sh', 'bat', 'ps1', 'php', 'rb', 'go', 'rs',
  'kt', 'swift', 'r', 'm',
]);

const SPREADSHEET_EXTS = new Set(['xlsx', 'xls', 'ods', 'csv', 'tsv']);
const PPT_EXTS = new Set(['pptx', 'ppt']);
const WORD_EXTS = new Set(['docx', 'doc']);
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'bmp', 'svg']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'webm', 'm4a', 'aac', 'flac']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi']);

function dataUrlToBytes(dataUrl = '') {
  const commaIdx = String(dataUrl).indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : String(dataUrl);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { bytes, base64 };
}

function bytesToBase64(uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < uint8Array.length; i += chunk) {
    binary += String.fromCharCode(...uint8Array.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function isMostlyPrintableText(str = '') {
  if (!str) return false;
  const sample = str.slice(0, 4000);
  let badChars = 0;
  for (let i = 0; i < sample.length; i += 1) {
    const code = sample.charCodeAt(i);
    if (code === 0 || (code < 32 && code !== 9 && code !== 10 && code !== 13)) {
      badChars += 1;
    }
  }
  return badChars / sample.length < 0.05;
}

async function convertSvgOrBmpToPngBase64(dataUrl) {
  if (typeof document === 'undefined' || !dataUrl) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const w = Math.max(1, img.naturalWidth || img.width || 1024);
        const h = Math.max(1, img.naturalHeight || img.height || 768);
        canvas.width = Math.min(w, 2048);
        canvas.height = Math.min(h, 2048);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngDataUrl = canvas.toDataURL('image/png');
        const idx = pngDataUrl.indexOf('base64,');
        resolve(idx >= 0 ? pngDataUrl.slice(idx + 7) : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function extractXmlSlideText(xmlString = '') {
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(xmlString, 'application/xml');
      const nodes = doc.getElementsByTagNameNS('*', 't');
      const runs = [];
      for (let i = 0; i < nodes.length; i += 1) {
        const val = (nodes[i].textContent || '').trim();
        if (val) runs.push(val);
      }
      if (runs.length > 0) return runs.join(' ');
    } catch {}
  }
  const matches = [...String(xmlString).matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)];
  return matches
    .map((m) =>
      String(m[1] || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim()
    )
    .filter(Boolean)
    .join(' ');
}

export async function extractNexoAiAttachment({
  rawFile = null,
  attachment = null,
  image = null,
  mimeType = '',
  fileName = '',
  fileExt = '',
  fileSize = '',
} = {}) {
  if (!rawFile && !attachment && !image) return null;

  const resolvedName =
    rawFile?.name || fileName || (image ? 'Uploaded_Image.png' : 'Attached_File');
  const extLower = (
    fileExt ||
    (resolvedName.includes('.') ? resolvedName.split('.').pop() : '')
  )
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const rawMime = (rawFile?.type || mimeType || '').toLowerCase();
  const srcDataUrl = image || attachment || '';

  const readArrayBuffer = async () => {
    if (rawFile && typeof rawFile.arrayBuffer === 'function') {
      return rawFile.arrayBuffer();
    }
    if (srcDataUrl.includes('base64,')) {
      return dataUrlToBytes(srcDataUrl).bytes.buffer;
    }
    return null;
  };

  const readUtf8Text = async () => {
    if (rawFile && typeof rawFile.text === 'function') {
      return rawFile.text();
    }
    if (srcDataUrl.startsWith('data:')) {
      return new TextDecoder('utf-8', { fatal: false }).decode(dataUrlToBytes(srcDataUrl).bytes);
    }
    return '';
  };

  const getBase64AndDataUrl = async (fallbackMime) => {
    if (srcDataUrl && srcDataUrl.includes('base64,')) {
      return {
        dataUrl: srcDataUrl,
        base64: srcDataUrl.split('base64,')[1] || '',
      };
    }
    const buf = await readArrayBuffer();
    if (!buf) return { dataUrl: '', base64: '' };
    const b64 = bytesToBase64(new Uint8Array(buf));
    return {
      dataUrl: `data:${fallbackMime};base64,${b64}`,
      base64: b64,
    };
  };

  // 1. PowerPoint (.pptx, .ppt) — unzip XML slides via JSZip (never send as inlineData)
  if (
    PPT_EXTS.has(extLower) ||
    rawMime.includes('presentationml') ||
    rawMime.includes('ms-powerpoint')
  ) {
    try {
      const arrayBuffer = await readArrayBuffer();
      if (arrayBuffer) {
        const zip = await JSZip.loadAsync(arrayBuffer);
        const slideEntries = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
          .sort((a, b) => {
            const na = Number((a.match(/slide(\d+)\.xml/i) || [])[1] || 0);
            const nb = Number((b.match(/slide(\d+)\.xml/i) || [])[1] || 0);
            return na - nb;
          });

        const slidesText = [];
        for (const entryPath of slideEntries) {
          const slideNum = (entryPath.match(/slide(\d+)\.xml/i) || [])[1] || slidesText.length + 1;
          const xml = await zip.files[entryPath].async('string');
          const txt = extractXmlSlideText(xml);
          if (txt) slidesText.push(`Slide ${slideNum}: ${txt}`);
        }

        if (slidesText.length > 0) {
          return {
            fileName: resolvedName,
            mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            extractedText: slidesText.join('\n\n'),
          };
        }
      }
    } catch {
      // Legacy binary .ppt fallback — never send as inlineData
    }
    return {
      fileName: resolvedName,
      mimeType: rawMime || 'application/vnd.ms-powerpoint',
      metadataSummary: `File: ${resolvedName} (${fileSize || 'unknown size'}, extension .${extLower || 'ppt'})`,
    };
  }

  // 2. Word Documents (.docx, .doc) — extract text via mammoth (never send as inlineData)
  if (
    WORD_EXTS.has(extLower) ||
    rawMime.includes('wordprocessingml.document') ||
    rawMime === 'application/msword'
  ) {
    try {
      const arrayBuffer = await readArrayBuffer();
      if (arrayBuffer) {
        const { value } = await mammoth.extractRawText({ arrayBuffer });
        if ((value || '').trim()) {
          return {
            fileName: resolvedName,
            mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            extractedText: value.trim(),
          };
        }
      }
    } catch {
      // Legacy binary .doc fallback
    }
    return {
      fileName: resolvedName,
      mimeType: rawMime || 'application/msword',
      metadataSummary: `File: ${resolvedName} (${fileSize || 'unknown size'}, extension .${extLower || 'doc'})`,
    };
  }

  // 3. Spreadsheets (.xlsx, .xls, .ods, .csv, .tsv) — convert every sheet via XLSX.utils.sheet_to_csv
  if (
    SPREADSHEET_EXTS.has(extLower) ||
    rawMime.includes('spreadsheetml') ||
    rawMime.includes('ms-excel') ||
    rawMime.includes('opendocument.spreadsheet')
  ) {
    if (extLower === 'csv' || extLower === 'tsv') {
      const txt = await readUtf8Text();
      if (txt.trim()) {
        return {
          fileName: resolvedName,
          mimeType: rawMime || 'text/csv',
          extractedText: txt.trim(),
        };
      }
    } else {
      try {
        const arrayBuffer = await readArrayBuffer();
        if (arrayBuffer) {
          const wb = XLSX.read(arrayBuffer, { type: 'array' });
          const sheetSections = wb.SheetNames.map((sheetName) => {
            const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]);
            return csv && csv.trim() ? `[Sheet: ${sheetName}]\n${csv.trim()}` : '';
          }).filter(Boolean);
          if (sheetSections.length > 0) {
            return {
              fileName: resolvedName,
              mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              extractedText: sheetSections.join('\n\n'),
            };
          }
        }
      } catch {}
    }
  }

  // 4. All Code, Markup & Text Files
  if (CODE_MARKUP_TEXT_EXTS.has(extLower) || rawMime.startsWith('text/')) {
    const txt = await readUtf8Text();
    if (txt.trim()) {
      return {
        fileName: resolvedName,
        mimeType: rawMime || 'text/plain',
        extractedText: txt.trim(),
      };
    }
  }

  // 5. Images (.png, .jpg, .jpeg, .webp, .gif, .heic, .bmp, .svg)
  if (IMAGE_EXTS.has(extLower) || rawMime.startsWith('image/') || Boolean(image)) {
    const isSvgOrBmp =
      extLower === 'svg' ||
      extLower === 'bmp' ||
      rawMime.includes('svg') ||
      rawMime.includes('bmp');

    if (isSvgOrBmp) {
      const { dataUrl } = await getBase64AndDataUrl(
        extLower === 'svg' ? 'image/svg+xml' : 'image/bmp'
      );
      const pngB64 = await convertSvgOrBmpToPngBase64(dataUrl);
      if (pngB64) {
        return {
          fileName: resolvedName,
          mimeType: 'image/png',
          base64Data: pngB64,
        };
      }
      if (extLower === 'svg' || rawMime.includes('svg')) {
        const svgText = await readUtf8Text();
        if (svgText.trim()) {
          return {
            fileName: resolvedName,
            mimeType: 'image/svg+xml',
            extractedText: svgText.trim(),
          };
        }
      }
    }

    const normalizedImgMime =
      extLower === 'png'
        ? 'image/png'
        : extLower === 'webp'
        ? 'image/webp'
        : extLower === 'gif'
        ? 'image/gif'
        : extLower === 'heic'
        ? 'image/heic'
        : rawMime && rawMime.startsWith('image/') && !rawMime.includes('svg') && !rawMime.includes('bmp')
        ? (rawMime === 'image/jpg' ? 'image/jpeg' : rawMime)
        : 'image/jpeg';

    const { base64 } = await getBase64AndDataUrl(normalizedImgMime);
    if (base64) {
      return {
        fileName: resolvedName,
        mimeType: normalizedImgMime,
        base64Data: base64,
      };
    }
  }

  // 6. PDF, Audio & Video -> inlineData with exact mimeType
  if (
    extLower === 'pdf' ||
    rawMime === 'application/pdf' ||
    AUDIO_EXTS.has(extLower) ||
    rawMime.startsWith('audio/') ||
    VIDEO_EXTS.has(extLower) ||
    rawMime.startsWith('video/')
  ) {
    const fallbackMime =
      extLower === 'pdf'
        ? 'application/pdf'
        : AUDIO_EXTS.has(extLower)
        ? `audio/${extLower === 'mp3' ? 'mpeg' : extLower}`
        : VIDEO_EXTS.has(extLower)
        ? `video/${extLower === 'mov' ? 'quicktime' : extLower}`
        : 'application/octet-stream';
    const exactMime = rawMime || fallbackMime;
    const { base64 } = await getBase64AndDataUrl(exactMime);
    if (base64) {
      return {
        fileName: resolvedName,
        mimeType: exactMime,
        base64Data: base64,
      };
    }
  }

  // 7. Unknown file extensions: try UTF-8 readable text first, otherwise safe metadata
  try {
    const candidateText = await readUtf8Text();
    if (candidateText && candidateText.trim() && isMostlyPrintableText(candidateText)) {
      return {
        fileName: resolvedName,
        mimeType: rawMime || 'text/plain',
        extractedText: candidateText.trim(),
      };
    }
  } catch {}

  return {
    fileName: resolvedName,
    mimeType: rawMime || 'application/octet-stream',
    metadataSummary: `File: ${resolvedName} | Size: ${fileSize || (rawFile ? `${rawFile.size} bytes` : 'Unknown')} | Extension: .${extLower || 'bin'}`,
  };
}
