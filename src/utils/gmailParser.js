// Gmail API MIME Recursive Parser, UTF-8 Base64URL Decoder & Inline CID Attachment Resolver

/**
 * Decode RFC 4648 Base64URL string cleanly into UTF-8 text.
 */
export function decodeBase64UrlUtf8(data) {
  if (!data) return '';
  try {
    const padded = String(data)
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(String(data).length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function base64UrlToStandardBase64(data = '') {
  return String(data)
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(String(data).length / 4) * 4, '=');
}

/**
 * Recursively walk Gmail message.payload tree to extract text/html, text/plain,
 * and inline Content-ID (cid:) image attachments.
 */
export function extractEmailContentParts(payload, acc = { html: '', text: '', cids: [] }) {
  if (!payload) return acc;

  const mime = String(payload.mimeType || '').toLowerCase();
  const headers = Array.isArray(payload.headers) ? payload.headers : [];
  const getHeader = (name) =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

  if (mime === 'text/html' && payload.body?.data && !acc.html) {
    acc.html = decodeBase64UrlUtf8(payload.body.data);
  } else if (mime === 'text/plain' && payload.body?.data && !acc.text) {
    acc.text = decodeBase64UrlUtf8(payload.body.data);
  }

  const contentIdRaw = getHeader('Content-ID') || getHeader('X-Attachment-Id');
  const contentId = contentIdRaw.replace(/^<|>$/g, '').trim();
  if (contentId || (mime.startsWith('image/') && payload.body?.attachmentId)) {
    acc.cids.push({
      cid: contentId,
      mimeType: mime || 'image/png',
      attachmentId: payload.body?.attachmentId || null,
      inlineData: payload.body?.data || null,
    });
  }

  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      extractEmailContentParts(part, acc);
    }
  }

  return acc;
}

/**
 * Resolve `src="cid:..."` references in decoded Gmail HTML via messages.attachments.get.
 */
export async function resolveInlineCidImages({ messageId, html, cids = [], accessToken }) {
  if (!html || !Array.isArray(cids) || cids.length === 0) return html;
  let resolvedHtml = html;

  for (const item of cids) {
    if (!item.cid && !item.attachmentId) continue;
    let dataUrl = '';

    if (item.inlineData) {
      dataUrl = `data:${item.mimeType};base64,${base64UrlToStandardBase64(item.inlineData)}`;
    } else if (accessToken && messageId && item.attachmentId) {
      try {
        const res = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(item.attachmentId)}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data) {
            dataUrl = `data:${item.mimeType};base64,${base64UrlToStandardBase64(json.data)}`;
          }
        }
      } catch {}
    }

    if (dataUrl && item.cid) {
      const escapedCid = item.cid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      resolvedHtml = resolvedHtml.replace(new RegExp(`cid:${escapedCid}`, 'gi'), dataUrl);
    }
  }

  return resolvedHtml;
}

function escapeHtmlBasic(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Build a complete, clean HTML document for the sandboxed Gmail reader iframe.
 */
export function buildSandboxedEmailDocument({ html = '', text = '' } = {}) {
  const hasRichHtml = Boolean(html && String(html).trim());
  const linkedPlainHtml = !hasRichHtml
    ? `<div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6; color: #1f1f1f; border: 1px solid #E0E0E0; border-radius: 8px; padding: 20px; background: #ffffff;">${escapeHtmlBasic(text).replace(
        /(https?:\/\/[^\s<]+)/g,
        '<a href="$1" target="_blank" rel="noopener noreferrer" style="color: #0b57d0; text-decoration: underline;">$1</a>'
      )}</div>`
    : html;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <base target="_blank" />
  <style>
    html, body {
      margin: 0;
      padding: 12px 16px;
      background-color: #ffffff;
      color: #1f1f1f;
      font-family: 'Google Sans', 'Roboto', Arial, sans-serif;
      font-size: 14px;
      line-height: 1.55;
      word-break: break-word;
      overflow-x: hidden;
    }
    img { max-width: 100%; height: auto; }
    table { max-width: 100% !important; }
    a { color: #0b57d0; }
  </style>
</head>
<body>${linkedPlainHtml}</body>
</html>`;
}
