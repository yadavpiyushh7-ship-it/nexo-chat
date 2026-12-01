// Nexo Scam Shield: real-time phishing, OTP theft, fake fee, & malicious link detection

const TRUSTED_SYSTEM_CHAT_IDS = new Set([
  'bot_nexo_ai',
  'self_vault',
  'chat_placement_cell',
  'chat_dsa_group',
  'chat_placement_bot',
]);

const SHORTENER_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'cutt.ly',
  'is.gd',
  'shorturl.at',
  'tiny.cc',
  'ow.ly',
];

const SCAM_RULES = [
  {
    id: 'otp_credential',
    severity: 'high',
    label: 'Asks for OTP, PIN, CVV, or bank password',
    regex: /\b(share|send|tell|give|enter|verify)\b[^.!?\n]{0,45}\b(otp|pin|cvv|mpin|atm\s*pin|password|2fa\s*code|verification\s*code)\b|\b(otp|cvv|mpin)\b[^.!?\n]{0,30}\b(share|send|urgent|expire)\b/i,
  },
  {
    id: 'fake_fee',
    severity: 'high',
    label: 'Requests upfront registration, job, or security deposit fee',
    regex: /\b(registration\s*fee|processing\s*fee|security\s*deposit|joining\s*fee|refundable\s*fee|pay\s*rs\.?\s*\d+|send\s*₹\s*\d+|upfront\s*(payment|fee)|guaranteed\s*placement\s*(pay|fee))\b/i,
  },
  {
    id: 'upi_collect',
    severity: 'high',
    label: 'Contains UPI payment / collect request trigger',
    regex: /(upi:\/\/pay|pa=[\w.-]+@[\w.-]+|\bapprove\s*(your\s*)?(upi|gpay|phonepe|paytm)\s*(request|collect|mandate)\b|\benter\s*upi\s*pin\b)/i,
  },
  {
    id: 'executable_download',
    severity: 'high',
    label: 'Links to potentially dangerous installer (.apk / .exe / .msi)',
    regex: /(https?:\/\/[^\s]+\.(apk|exe|msi|bat|scr|cmd)(\?[^\s]*)?|\binstall\s+this\s+\.apk\b)/i,
  },
  {
    id: 'account_urgency',
    severity: 'medium',
    label: 'Urgency / account suspension phishing language',
    regex: /\b(kyc\s*(expired|blocked|update)|account\s*(will\s*be\s*)?(suspended|blocked|terminated)|claim\s*(your\s*)?(lottery|prize|reward|cashback)|urgent\s*action\s*required)\b/i,
  },
];

export function extractUrls(text) {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+|upi:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

export function isSuspiciousUrl(url) {
  if (!url || typeof url !== 'string') return { suspicious: false, reason: '' };
  if (/^upi:\/\//i.test(url)) {
    return { suspicious: true, reason: 'Direct UPI payment deep-link' };
  }
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      return { suspicious: true, reason: `Direct IP address URL (${host})` };
    }
    if (host.startsWith('xn--') || /[^\x00-\x7F]/.test(host)) {
      return { suspicious: true, reason: `Possible lookalike / punycode domain (${host})` };
    }
    if (SHORTENER_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) {
      return { suspicious: true, reason: `Masked shortened URL (${host})` };
    }
    if (/\.(apk|exe|msi|bat|scr|cmd)$/i.test(parsed.pathname)) {
      return { suspicious: true, reason: `Executable file download (${parsed.pathname.split('/').pop()})` };
    }
    if (/(g00gle|paytm-|sbi-kyc|hdfc-verify|amazon-prize|whatsapp-gift|nexo-verify)/i.test(host)) {
      return { suspicious: true, reason: `Lookalike phishing hostname (${host})` };
    }
  } catch {
    return { suspicious: true, reason: 'Malformed external URL' };
  }
  return { suspicious: false, reason: '' };
}

export function analyzeMessageForScam(text) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    return { isRisky: false, severity: null, reasons: [], urls: [] };
  }

  const reasons = [];
  let maxSeverity = null;

  for (const rule of SCAM_RULES) {
    if (rule.regex.test(text)) {
      reasons.push(rule.label);
      if (rule.severity === 'high' || !maxSeverity) {
        maxSeverity = rule.severity;
      }
    }
  }

  const urls = extractUrls(text);
  for (const url of urls) {
    const urlCheck = isSuspiciousUrl(url);
    if (urlCheck.suspicious && !reasons.includes(urlCheck.reason)) {
      reasons.push(urlCheck.reason);
      maxSeverity = 'high';
    }
  }

  return {
    isRisky: reasons.length > 0,
    severity: maxSeverity,
    reasons,
    urls,
  };
}

export function isTrustedOrSystemChat(chat, trustedIds = []) {
  if (!chat) return true;
  if (chat.isSelfChat || chat.isGroup || chat.isPlacementAlert) return true;
  if (TRUSTED_SYSTEM_CHAT_IDS.has(chat.id)) return true;
  if (chat.isTrusted === true) return true;
  const normalizedHandle = String(chat.handle || '').replace(/^@/, '').toLowerCase();
  if (trustedIds.includes(chat.id) || (chat.recipientId && trustedIds.includes(chat.recipientId))) {
    return true;
  }
  if (normalizedHandle && trustedIds.includes(`@${normalizedHandle}`)) {
    return true;
  }
  return false;
}
