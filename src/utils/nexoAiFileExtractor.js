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

function findParagraphOwner(node) {
  let curr = node?.parentNode || null;
  while (curr) {
    if (String(curr.localName || '').toLowerCase() === 'p') {
      return curr;
    }
    curr = curr.parentNode || null;
  }
  return null;
}

export function extractXmlSlideText(xmlText = '') {
  if (typeof DOMParser !== 'undefined') {
    try {
      const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
      const textNodes = xmlDoc.getElementsByTagNameNS('*', 't');
      const lines = [];
      let currentParagraph = null;
      let currentLineParts = [];

      for (let i = 0; i < textNodes.length; i += 1) {
        const node = textNodes[i];
        const val = String(node.textContent || '');
        if (!val.trim()) continue;
        const para = findParagraphOwner(node);
        if (para !== currentParagraph) {
          if (currentLineParts.length > 0) {
            lines.push(currentLineParts.join('').trim());
          }
          currentParagraph = para;
          currentLineParts = [val];
        } else {
          currentLineParts.push(val);
        }
      }
      if (currentLineParts.length > 0) {
        lines.push(currentLineParts.join('').trim());
      }
      const clean = lines.filter(Boolean).join('\n');
      if (clean) return clean;
    } catch {}
  }

  const paraMatches = [...String(xmlText).matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi)];
  if (paraMatches.length > 0) {
    const lines = paraMatches
      .map((pm) => {
        const tMatches = [...String(pm[1] || '').matchAll(/<(?:[a-zA-Z0-9_-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/gi)];
        return tMatches
          .map((tm) =>
            String(tm[1] || '')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
          )
          .join('')
          .trim();
      })
      .filter(Boolean);
    if (lines.length > 0) return lines.join('\n');
  }

  const matches = [...String(xmlText).matchAll(/<(?:[a-zA-Z0-9_-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/gi)];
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
    .join('\n');
}

export async function extractNexoAiAttachment({
  rawFile = null,
  attachment = null,
  fileUrl = null,
  url = null,
  mediaUrl = null,
  image = null,
  mimeType = '',
  fileName = '',
  fileExt = '',
  fileSize = '',
} = {}) {
  const resolvedSourceUrl = fileUrl || url || attachment || mediaUrl || image || '';
  if (!rawFile && !resolvedSourceUrl) return null;

  const resolvedName =
    rawFile?.name || fileName || (image ? 'Uploaded_Image.png' : 'Attached_File');
  const extLower = (
    fileExt ||
    (resolvedName.includes('.') ? resolvedName.split('.').pop() : '')
  )
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const rawMime = (rawFile?.type || mimeType || '').toLowerCase();

  let cachedArrayBuffer = null;
  const readArrayBuffer = async () => {
    if (cachedArrayBuffer) return cachedArrayBuffer;
    if (rawFile && typeof rawFile.arrayBuffer === 'function') {
      cachedArrayBuffer = await rawFile.arrayBuffer();
      return cachedArrayBuffer;
    }
    if (resolvedSourceUrl) {
      if (typeof fetch === 'function') {
        try {
          const resp = await fetch(resolvedSourceUrl);
          if (resp.ok) {
            cachedArrayBuffer = await resp.arrayBuffer();
            return cachedArrayBuffer;
          }
        } catch {}
      }
      if (resolvedSourceUrl.includes('base64,')) {
        cachedArrayBuffer = dataUrlToBytes(resolvedSourceUrl).bytes.buffer;
        return cachedArrayBuffer;
      }
    }
    return null;
  };

  const readUtf8Text = async () => {
    const buf = await readArrayBuffer();
    if (buf) {
      return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buf));
    }
    if (rawFile && typeof rawFile.text === 'function') {
      return rawFile.text();
    }
    if (resolvedSourceUrl.startsWith('data:') && resolvedSourceUrl.includes('base64,')) {
      return new TextDecoder('utf-8', { fatal: false }).decode(
        dataUrlToBytes(resolvedSourceUrl).bytes
      );
    }
    return '';
  };

  const getBase64AndDataUrl = async (fallbackMime) => {
    if (resolvedSourceUrl && resolvedSourceUrl.startsWith('data:') && resolvedSourceUrl.includes('base64,')) {
      return {
        dataUrl: resolvedSourceUrl,
        base64: resolvedSourceUrl.split('base64,')[1] || '',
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

  // 1. PowerPoint (.pptx, .ppt) — unzip XML slides via JSZip + DOMParser getElementsByTagNameNS("*", "t")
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
          const xmlText = await zip.files[entryPath].async('string');
          const txt = extractXmlSlideText(xmlText);
          if (txt) {
            slidesText.push(`Slide ${slideNum}:\n${txt}`);
          }
        }

        if (slidesText.length > 0) {
          return {
            fileName: resolvedName,
            mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            extractedText: slidesText.join('\n\n'),
          };
        }

        return {
          fileName: resolvedName,
          mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          metadataSummary: `Presentation ${resolvedName} (${slideEntries.length} slide(s)) contained no selectable text nodes (slides may consist of embedded images).`,
        };
      }
    } catch (err) {
      return {
        fileName: resolvedName,
        mimeType: rawMime || 'application/vnd.ms-powerpoint',
        metadataSummary: `File: ${resolvedName} (${fileSize || 'unknown size'}, .${extLower || 'ppt'}) — could not parse XML slides (${err?.message || 'binary .ppt format'}).`,
      };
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
    } catch (err) {
      return {
        fileName: resolvedName,
        mimeType: rawMime || 'application/msword',
        metadataSummary: `File: ${resolvedName} (${fileSize || 'unknown size'}, .${extLower || 'doc'}) — text extraction note: ${err?.message || 'binary format'}.`,
      };
    }
    return {
      fileName: resolvedName,
      mimeType: rawMime || 'application/msword',
      metadataSummary: `File: ${resolvedName} (${fileSize || 'unknown size'}, extension .${extLower || 'doc'})`,
    };
  }

  // 3. Spreadsheets (.xlsx, .xls, .ods, .csv, .tsv) — never send as inlineData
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
    return {
      fileName: resolvedName,
      mimeType: rawMime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      metadataSummary: `Spreadsheet: ${resolvedName} (${fileSize || 'unknown size'})`,
    };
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

  // 6. PDF -> inlineData with application/pdf
  if (extLower === 'pdf' || rawMime === 'application/pdf') {
    const { base64 } = await getBase64AndDataUrl('application/pdf');
    if (base64) {
      return {
        fileName: resolvedName,
        mimeType: 'application/pdf',
        base64Data: base64,
      };
    }
  }

  // 7. Other files: try UTF-8 readable text first, otherwise safe metadata (never raw binary as inlineData)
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
