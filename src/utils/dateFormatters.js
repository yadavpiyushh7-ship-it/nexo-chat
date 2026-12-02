// Timezone-safe WhatsApp-style chat date & schedule slot helpers

const PAD2 = (n) => String(n).padStart(2, '0');

/**
 * Extract an authentic Date object from a message without ever fabricating "today"
 * for legacy messages that lack an ISO timestamp.
 */
export function resolveMessageDate(msg) {
  if (!msg) return null;

  const rawIso = msg.created_at || msg.createdAt || msg.timestamp;
  if (rawIso) {
    const parsed = new Date(rawIso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  // Legacy Nexo dynamic IDs embed 13-digit Unix ms timestamps (e.g. m_1764..., m_call_1764...)
  if (typeof msg.id === 'string') {
    const match = msg.id.match(/(?:^|_)(\d{13})(?:_|$)/);
    if (match) {
      const ms = Number(match[1]);
      if (ms >= 1577836800000 && ms <= 2208988800000) {
        const fromId = new Date(ms);
        if (!Number.isNaN(fromId.getTime())) return fromId;
      }
    }
  }

  if (typeof msg.date === 'string' && msg.date.trim()) {
    const trimmed = msg.date.trim();
    if (/^today$/i.test(trimmed)) return new Date();
    if (/^yesterday$/i.test(trimmed)) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return d;
    }
    const parsedDate = new Date(trimmed);
    if (!Number.isNaN(parsedDate.getTime())) return parsedDate;
  }

  return null;
}

/**
 * Return local calendar YYYY-MM-DD key for grouping consecutive chat messages.
 */
export function toLocalDateKey(input) {
  if (!input) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${PAD2(d.getMonth() + 1)}-${PAD2(d.getDate())}`;
}

export function getCalendarDayDiff(msgDate, nowDate = new Date()) {
  if (!(msgDate instanceof Date) || Number.isNaN(msgDate.getTime())) return null;
  const msgLocalMidnight = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate());
  const nowLocalMidnight = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  return Math.round((nowLocalMidnight.getTime() - msgLocalMidnight.getTime()) / 86400000);
}

/**
 * Format an ISO timestamp into WhatsApp-style chat date divider:
 * - Same calendar day -> "Today"
 * - 1 calendar day ago -> "Yesterday"
 * - 2..6 days ago -> Weekday name (e.g. "Thursday")
 * - Older than 6 days -> Full date (e.g. "24 November 2026")
 */
export function formatChatDateDivider(isoString, nowDate = new Date()) {
  if (!isoString) return '';
  const d = isoString instanceof Date ? isoString : new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';

  const diffDays = getCalendarDayDiff(d, nowDate);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays >= 2 && diffDays <= 6) {
    return d.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Resolve divider key + label for a message object (handling legacy dateless messages safely).
 */
export function getMessageDividerInfo(msg, todayLabel = 'Today', nowDate = new Date()) {
  const resolved = resolveMessageDate(msg);
  if (resolved) {
    const key = toLocalDateKey(resolved);
    const label = formatChatDateDivider(resolved, nowDate);
    return {
      key,
      label: label === 'Today' ? todayLabel : label,
    };
  }
  if (typeof msg?.date === 'string' && msg.date.trim()) {
    return {
      key: `legacy_${msg.date.trim().toLowerCase()}`,
      label: msg.date.trim(),
    };
  }
  return { key: 'legacy_undated', label: '' };
}

/**
 * Extract numeric Unix millisecond timestamp from a message object.
 */
export function getMessageTimeMs(msg) {
  if (!msg) return 0;
  const resolved = resolveMessageDate(msg);
  if (resolved && !Number.isNaN(resolved.getTime())) {
    return resolved.getTime();
  }
  return 0;
}

/**
 * Compute full millisecond activity timestamp for a chat object (for true chronological sorting).
 */
export function getChatLastMessageTimeMs(chat) {
  if (!chat) return 0;
  const msgs = Array.isArray(chat.messages) ? chat.messages : [];
  const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
  const lastMs = getMessageTimeMs(lastMsg);
  const storedMs = Number(chat.lastMessageTimeMs || 0);
  return Math.max(storedMs, lastMs);
}

/**
 * Format left chat-list timestamp:
 * - Today -> "h:mm am/pm"
 * - Yesterday -> "Yesterday"
 * - Within last 7 days (2..6 days ago) -> Weekday name ("Monday", "Tuesday", ...)
 * - Older -> "DD/MM/YYYY"
 */
export function formatSidebarTimestamp(msg, nowDate = new Date()) {
  if (!msg) return '';
  const resolved = resolveMessageDate(msg);
  if (!resolved) {
    return msg.date || msg.time || '';
  }

  const diffDays = getCalendarDayDiff(resolved, nowDate);
  if (diffDays === 0) {
    return (
      resolved
        .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
        .toLowerCase() ||
      msg.time ||
      ''
    );
  }
  if (diffDays === 1) return 'Yesterday';
  if (diffDays >= 2 && diffDays <= 6) {
    return resolved.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return `${PAD2(resolved.getDate())}/${PAD2(resolved.getMonth() + 1)}/${resolved.getFullYear()}`;
}

/**
 * Format message bubble clock time cleanly in user local timezone.
 */
export function formatMessageTime(msg) {
  if (!msg) return '';
  const rawIso = msg.created_at || msg.createdAt || msg.timestamp;
  if (rawIso) {
    const d = new Date(rawIso);
    if (!Number.isNaN(d.getTime())) {
      return d
        .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
        .toLowerCase();
    }
  }
  return msg.time || '';
}

/**
 * Compute default next upcoming 30-minute local slot for Meet scheduler.
 */
export function getNextUpcomingSlot(baseDate = new Date()) {
  const next = new Date(baseDate.getTime());
  if (next.getMinutes() < 30) {
    next.setMinutes(30, 0, 0);
  } else {
    next.setHours(next.getHours() + 1, 0, 0, 0);
  }
  return {
    date: `${next.getFullYear()}-${PAD2(next.getMonth() + 1)}-${PAD2(next.getDate())}`,
    time: `${PAD2(next.getHours())}:${PAD2(next.getMinutes())}`,
    durationMins: 30,
  };
}

/**
 * Format local Date object as RFC3339 string with local numeric timezone offset (+05:30).
 */
export function toLocalRfc3339(dateObj) {
  const tzOffsetMins = -dateObj.getTimezoneOffset();
  const sign = tzOffsetMins >= 0 ? '+' : '-';
  const absMins = Math.abs(tzOffsetMins);
  const offH = PAD2(Math.floor(absMins / 60));
  const offM = PAD2(absMins % 60);
  return `${dateObj.getFullYear()}-${PAD2(dateObj.getMonth() + 1)}-${PAD2(dateObj.getDate())}T${PAD2(dateObj.getHours())}:${PAD2(dateObj.getMinutes())}:${PAD2(dateObj.getSeconds())}${sign}${offH}:${offM}`;
}

/**
 * Build start/end RFC3339 ISO timestamps and display string from date, time, and duration.
 */
export function computeScheduleRange(dateStr, timeStr, durationMins = 30) {
  const slot = getNextUpcomingSlot();
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '') ? dateStr : slot.date;
  const safeTime = /^\d{2}:\d{2}$/.test(timeStr || '') ? timeStr : slot.time;
  const safeDur = Math.max(15, Number(durationMins) || 30);

  const [y, m, d] = safeDate.split('-').map(Number);
  const [hh, mm] = safeTime.split(':').map(Number);
  const startDate = new Date(y, m - 1, d, hh, mm, 0, 0);
  const endDate = new Date(startDate.getTime() + safeDur * 60000);

  const datePart = startDate.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const startClock = startDate
    .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase();
  const endClock = endDate
    .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase();

  let timeZone = 'UTC';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {}

  return {
    startDate,
    endDate,
    startIso: toLocalRfc3339(startDate),
    endIso: toLocalRfc3339(endDate),
    timeZone,
    displayLabel: `${datePart} • ${startClock} – ${endClock}`,
  };
}
