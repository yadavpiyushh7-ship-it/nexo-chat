import { useState, useEffect, useCallback } from 'react';

export const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/admin.directory.user.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

const TOKEN_STORAGE_KEY = 'nexo_google_oauth_token';
const USER_STORAGE_KEY = 'nexo_google_oauth_user';
const EXPIRY_STORAGE_KEY = 'nexo_google_oauth_expires_at';
const SCOPES_STORAGE_KEY = 'nexo_google_oauth_scopes';
const AUTH_EVENT_NAME = 'nexo-google-auth-changed';
const DEFAULT_GOOGLE_CLIENT_ID = '820142913816-jr2pcg3iujlj6qp311e3vlhq552me9kk.apps.googleusercontent.com';

export function getGoogleClientId() {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (envId && !envId.includes('aapki-copied')) return envId;
  try {
    const stored = (localStorage.getItem('nexo_google_client_id') || '').trim();
    if (stored) return stored;
  } catch {}
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function ensureGisScriptLoaded() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.oauth2) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.oauth2)));
      existing.addEventListener('error', () => resolve(false));
      setTimeout(() => resolve(Boolean(window.google?.accounts?.oauth2)), 2500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.oauth2));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function readStoredAuth() {
  try {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY) || null;
    const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    const expiresAt = Number(sessionStorage.getItem(EXPIRY_STORAGE_KEY) || 0);
    const scopes = sessionStorage.getItem(SCOPES_STORAGE_KEY) || '';
    if (token && expiresAt && Date.now() >= expiresAt) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      sessionStorage.removeItem(EXPIRY_STORAGE_KEY);
      sessionStorage.removeItem(SCOPES_STORAGE_KEY);
      return { token: null, user: null, expiresAt: 0, scopes: '' };
    }
    return { token, user, expiresAt, scopes };
  } catch {
    return { token: null, user: null, expiresAt: 0, scopes: '' };
  }
}

function writeStoredAuth(token, user, { expiresIn = 3500, scopes = GOOGLE_OAUTH_SCOPES } = {}) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      const exp = Date.now() + Math.max(60, Number(expiresIn) || 3500) * 1000;
      sessionStorage.setItem(EXPIRY_STORAGE_KEY, String(exp));
      sessionStorage.setItem(SCOPES_STORAGE_KEY, scopes || GOOGLE_OAUTH_SCOPES);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(EXPIRY_STORAGE_KEY);
      sessionStorage.removeItem(SCOPES_STORAGE_KEY);
    }

    if (user) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT_NAME));
  }
}

export function clearGoogleAuthSession() {
  writeStoredAuth(null, null);
}

export function useGoogleAuth() {
  const [auth, setAuth] = useState(readStoredAuth);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const sync = () => setAuth(readStoredAuth());
    window.addEventListener(AUTH_EVENT_NAME, sync);
    return () => window.removeEventListener(AUTH_EVENT_NAME, sync);
  }, []);

  const signIn = useCallback(async () => {
    setError('');
    const clientId = getGoogleClientId();

    setLoading(true);
    const loaded = await ensureGisScriptLoaded();
    if (!loaded || !window.google?.accounts?.oauth2) {
      setLoading(false);
      const msg = 'Google Identity Services failed to load. Check network or ad-blocker.';
      setError(msg);
      return { ok: false, error: msg };
    }

    return new Promise((resolve) => {
      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: GOOGLE_OAUTH_SCOPES,
          callback: async (tokenResponse) => {
            if (tokenResponse?.error || !tokenResponse?.access_token) {
              setLoading(false);
              const errMsg =
                tokenResponse?.error_description ||
                tokenResponse?.error ||
                'Google sign-in was cancelled.';
              setError(errMsg);
              resolve({ ok: false, error: errMsg });
              return;
            }

            const accessToken = tokenResponse.access_token;
            let profile = { email: 'Connected Google Account', name: 'Google User', picture: '' };
            try {
              const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${accessToken}` },
              });
              if (profileRes.ok) {
                const p = await profileRes.json();
                profile = {
                  email: p.email || profile.email,
                  name: p.name || profile.name,
                  picture: p.picture || '',
                };
              }
            } catch {}

            writeStoredAuth(accessToken, profile, {
              expiresIn: tokenResponse.expires_in,
              scopes: tokenResponse.scope || GOOGLE_OAUTH_SCOPES,
            });
            setAuth(readStoredAuth());
            setLoading(false);
            resolve({ ok: true, token: accessToken, user: profile });
          },
        });
        tokenClient.requestAccessToken({ prompt: 'consent' });
      } catch (err) {
        setLoading(false);
        const msg = err?.message || 'Google OAuth initialization failed';
        setError(msg);
        resolve({ ok: false, error: msg });
      }
    });
  }, []);

  const signOut = useCallback(() => {
    const current = readStoredAuth();
    try {
      if (current.token && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(current.token, () => {});
      }
    } catch {}
    writeStoredAuth(null, null);
    setAuth({ token: null, user: null, expiresAt: 0, scopes: '' });
    setError('');
  }, []);

  const hasContactsScope = Boolean(
    auth.token &&
      (!auth.scopes || String(auth.scopes).includes('contacts'))
  );

  return {
    token: auth.token,
    user: auth.user,
    isSignedIn: Boolean(auth.token && auth.user),
    hasContactsScope,
    loading,
    error,
    clearError: () => setError(''),
    signIn,
    signOut,
  };
}

/**
 * Google People API: Fetch friends/contacts with names, emails & photos
 */
export async function fetchGoogleContacts(accessToken) {
  if (!accessToken) {
    const err = new Error('Google Contacts access token missing.');
    err.status = 401;
    err.isAuthError = true;
    throw err;
  }
  const res = await fetch(
    'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,photos&pageSize=30',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    let msg = `Google People API returned HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) msg = errJson.error.message;
    } catch {}
    if (res.status === 401 || res.status === 403 || /UNAUTHENTICATED|invalid authentication credentials/i.test(msg)) {
      writeStoredAuth(null, null);
    }
    const apiErr = new Error(msg);
    apiErr.status = res.status;
    apiErr.isAuthError = res.status === 401 || res.status === 403;
    throw apiErr;
  }
  const data = await res.json();
  const connections = Array.isArray(data.connections) ? data.connections : [];

  return connections
    .map((person, idx) => {
      const name = person.names?.[0]?.displayName || '';
      const email = person.emailAddresses?.[0]?.value || '';
      const photo = person.photos?.[0]?.url || '';
      if (!name && !email) return null;
      const baseHandle = (email ? email.split('@')[0] : name)
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_');
      return {
        id: person.resourceName || `gcontact_${idx}_${Date.now()}`,
        full_name: name || email.split('@')[0],
        email,
        photo,
        username: `@${baseHandle}`,
        mood: email ? `Google Contact • ${email}` : 'Google Contact',
      };
    })
    .filter(Boolean);
}

/**
 * Google Slides API: Create a formatted presentation deck and populate MoM / AI slides
 */
export async function exportPresentationToGoogleSlides({ accessToken, title, bodyText }) {
  const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!createRes.ok) {
    let msg = `Google Slides API returned HTTP ${createRes.status}`;
    try {
      const err = await createRes.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {}
    throw new Error(msg);
  }

  const pres = await createRes.json();
  const presentationId = pres.presentationId;
  const firstSlide = pres.slides?.[0];

  const requests = [];
  if (firstSlide?.pageElements) {
    const titleEl = firstSlide.pageElements.find((el) => el.shape?.placeholder?.type === 'CENTERED_TITLE' || el.shape?.placeholder?.type === 'TITLE');
    const subEl = firstSlide.pageElements.find((el) => el.shape?.placeholder?.type === 'SUBTITLE');
    if (titleEl?.objectId) {
      requests.push({
        insertText: { objectId: titleEl.objectId, text: title },
      });
    }
    if (subEl?.objectId) {
      requests.push({
        insertText: {
          objectId: subEl.objectId,
          text: `Generated via Nexo AI Workspace • ${new Date().toLocaleDateString()}`,
        },
      });
    }
  }

  // Split content cleanly into chunks of ~950 chars across formatted content slides
  const cleanText = (bodyText || '').replace(/\*\*/g, '');
  const paragraphs = cleanText.split(/\n{2,}/).filter(Boolean);
  const chunks = [];
  let current = '';
  for (const p of paragraphs) {
    if ((current + '\n\n' + p).length > 900 && current) {
      chunks.push(current.trim());
      current = p;
    } else {
      current = current ? `${current}\n\n${p}` : p;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  if (chunks.length === 0) chunks.push(cleanText || 'Nexo Presentation Notes');

  chunks.slice(0, 6).forEach((chunk, idx) => {
    const slideId = `nexo_slide_${idx}_${Date.now()}`;
    const titleId = `nexo_title_${idx}_${Date.now()}`;
    const bodyId = `nexo_body_${idx}_${Date.now()}`;

    requests.push({
      createSlide: {
        objectId: slideId,
        slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
        placeholderIdMappings: [
          { layoutPlaceholder: { type: 'TITLE', index: 0 }, objectId: titleId },
          { layoutPlaceholder: { type: 'BODY', index: 0 }, objectId: bodyId },
        ],
      },
    });
    requests.push({
      insertText: {
        objectId: titleId,
        text: chunks.length > 1 ? `${title} (${idx + 1}/${Math.min(chunks.length, 6)})` : title,
      },
    });
    requests.push({
      insertText: {
        objectId: bodyId,
        text: chunk,
      },
    });
  });

  if (requests.length > 0) {
    await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    });
  }

  return {
    presentationId,
    url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
  };
}

/**
 * Google Docs API: Create a formatted Minutes of Meeting document
 */
export async function exportMomToGoogleDocs({ accessToken, title, bodyText }) {
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: title || 'Nexo Minutes of Meeting' }),
  });

  if (!createRes.ok) {
    let msg = `Google Docs API returned HTTP ${createRes.status}`;
    try {
      const err = await createRes.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {}
    throw new Error(msg);
  }

  const doc = await createRes.json();
  const documentId = doc.documentId;
  const cleanText = `${title || 'Minutes of Meeting'}\n\n${(bodyText || '').replace(/\*\*/g, '')}`;

  await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            location: { index: 1 },
            text: cleanText,
          },
        },
      ],
    }),
  });

  return {
    documentId,
    url: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

/**
 * Escape and download a UTF-8 BOM CSV file as a clean offline spreadsheet fallback.
 */
export function downloadSpreadsheetCsvFallback({ title = 'Nexo Tracker', rows = [] } = {}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const csvLines = safeRows.map((row) =>
    (Array.isArray(row) ? row : [row])
      .map((cell) => {
        const s = String(cell ?? '').replace(/\r?\n/g, ' ');
        return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      })
      .join(',')
  );
  const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
  const slug =
    String(title || 'nexo-tracker')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'nexo-tracker';

  if (typeof window === 'undefined') return csvContent;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return `${slug}.csv`;
}

function columnIndexToA1Letter(indexZeroBased) {
  let num = indexZeroBased + 1;
  let letters = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters || 'A';
}

/**
 * Google Sheets API: Create a titled, styled, frozen-header spreadsheet and populate all rows
 * BEFORE returning the URL so Sheets never opens a blank "Untitled spreadsheet".
 */
export async function exportTrackerToGoogleSheets({ accessToken, title, rows = [] }) {
  const sheetTitle = String(title || 'Nexo DSA & Placement Tracker — 2026').trim();
  const safeRows = Array.isArray(rows) ? rows.filter((r) => Array.isArray(r) && r.length > 0) : [];
  const headerRow = safeRows[0] || ['Title', 'Category', 'Status', 'Link', 'Notes'];
  const colCount = Math.max(1, ...safeRows.map((r) => r.length), headerRow.length);
  const endCol = columnIndexToA1Letter(colCount - 1);
  const maxRow = Math.max(100, safeRows.length);

  const createBody = {
    properties: { title: sheetTitle },
    sheets: [
      {
        properties: {
          sheetId: 0,
          title: 'Sheet1',
          gridProperties: {
            frozenRowCount: 1,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              {
                values: headerRow.map((cell) => ({
                  userEnteredValue: { stringValue: String(cell ?? '') },
                  userEnteredFormat: {
                    backgroundColor: { red: 0.102, green: 0.451, blue: 0.91 }, // #1A73E8
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                    horizontalAlignment: 'LEFT',
                    verticalAlignment: 'MIDDLE',
                  },
                })),
              },
            ],
          },
        ],
      },
    ],
  };

  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(createBody),
  });

  if (!createRes.ok) {
    let msg = `Google Sheets API returned HTTP ${createRes.status}`;
    try {
      const err = await createRes.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {}
    throw new Error(msg);
  }

  const sheet = await createRes.json();
  const spreadsheetId = sheet.spreadsheetId;

  if (safeRows.length > 0) {
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:${endCol}${maxRow}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: `Sheet1!A1:${endCol}${maxRow}`,
          majorDimension: 'ROWS',
          values: safeRows,
        }),
      }
    );

    if (!putRes.ok) {
      let msg = `Google Sheets value write failed (HTTP ${putRes.status})`;
      try {
        const err = await putRes.json();
        if (err?.error?.message) msg = err.error.message;
      } catch {}
      throw new Error(msg);
    }

    // Re-apply header styling across full width + wrap text + auto-resize all columns cleanly
    try {
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                repeatCell: {
                  range: {
                    sheetId: 0,
                    startRowIndex: 0,
                    endRowIndex: 1,
                    startColumnIndex: 0,
                    endColumnIndex: colCount,
                  },
                  cell: {
                    userEnteredFormat: {
                      backgroundColor: { red: 0.102, green: 0.451, blue: 0.91 },
                      textFormat: {
                        foregroundColor: { red: 1, green: 1, blue: 1 },
                        bold: true,
                        fontSize: 10,
                      },
                      verticalAlignment: 'MIDDLE',
                    },
                  },
                  fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
                },
              },
              {
                updateDimensionProperties: {
                  range: {
                    sheetId: 0,
                    dimension: 'ROWS',
                    startIndex: 0,
                    endIndex: 1,
                  },
                  properties: { pixelSize: 34 },
                  fields: 'pixelSize',
                },
              },
              {
                autoResizeDimensions: {
                  dimensions: {
                    sheetId: 0,
                    dimension: 'COLUMNS',
                    startIndex: 0,
                    endIndex: colCount,
                  },
                },
              },
            ],
          }),
        }
      );
    } catch {
      // Non-fatal formatting fallback; values are already populated
    }
  }

  return {
    spreadsheetId,
    url: sheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

/**
 * Google Meet REST API (v2): Create a real Google Meet space cleanly without /new redirect loops
 */
export async function createGoogleMeetSpace({ accessToken } = {}) {
  if (!accessToken) {
    throw new Error('Not signed in with Google. Please click "Continue with Google" first.');
  }

  const res = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    let msg = `Google Meet API returned HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {}
    throw new Error(msg);
  }

  const data = await res.json();
  const meetingUri =
    data?.meetingUri ||
    (data?.meetingCode ? `https://meet.google.com/${data.meetingCode}` : null);

  if (!meetingUri) {
    throw new Error('Google Meet API did not return a meetingUri.');
  }

  return {
    name: data?.name || null,
    meetingCode: data?.meetingCode || null,
    meetingUri,
    meetUrl: meetingUri,
  };
}

export async function createGoogleMeetEvent({ accessToken } = {}) {
  return createGoogleMeetSpace({ accessToken });
}

function toGoogleCalendarCompactUtc(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Build a fallback Google Calendar Web Template URL (always works without API token).
 */
export function buildGoogleCalendarTemplateUrl({
  title = 'Nexo Google Meet',
  startDateTime,
  endDateTime,
  details = '',
  location = '',
} = {}) {
  const startCompact = toGoogleCalendarCompactUtc(startDateTime);
  const endCompact = toGoogleCalendarCompactUtc(endDateTime);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
  });
  if (startCompact && endCompact) {
    params.set('dates', `${startCompact}/${endCompact}`);
  }
  if (details) params.set('details', details);
  if (location) params.set('location', location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Google Calendar REST API (v3): Create an event on the user's primary Google Calendar.
 */
export async function createGoogleCalendarEvent({
  accessToken,
  summary,
  description = '',
  location = '',
  startDateTime,
  endDateTime,
  timeZone,
} = {}) {
  if (!accessToken) {
    throw new Error('Not signed in with Google.');
  }
  const tz =
    timeZone ||
    (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC') ||
    'UTC';

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: summary || 'Nexo Google Meet',
      description,
      location,
      start: {
        dateTime: startDateTime,
        timeZone: tz,
      },
      end: {
        dateTime: endDateTime,
        timeZone: tz,
      },
    }),
  });

  if (!res.ok) {
    let msg = `Google Calendar API returned HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {}
    const error = new Error(msg);
    error.status = res.status;
    throw error;
  }

  const data = await res.json();
  return {
    eventId: data?.id || null,
    htmlLink: data?.htmlLink || null,
    start: data?.start || null,
    end: data?.end || null,
  };
}

/**
 * Admin SDK Directory Audit helper:
 * Queries Google Admin SDK Directory v1 when signed in as a Google Workspace admin,
 * with graceful local Nexo directory fallback for standard @gmail.com accounts.
 */
export async function fetchAdminDirectoryAudit({
  accessToken,
  currentUser,
  members = [],
  admins = [],
} = {}) {
  const adminSet = new Set(Array.isArray(admins) ? admins : []);
  const fallbackDirectory = [
    ...(currentUser?.id
      ? [
          {
            id: currentUser.id,
            name: currentUser.name || 'You',
            email: currentUser.username || '@piyush_dev',
            role: adminSet.size === 0 || adminSet.has(currentUser.id) ? 'Admin' : 'Member',
            status: 'Active',
          },
        ]
      : []),
    ...members
      .filter((m) => m && m.id !== currentUser?.id)
      .map((m) => ({
        id: m.id || m.handle,
        name: m.name || 'Nexo Member',
        email: m.handle || m.username || '@peer',
        role: adminSet.has(m.id)
          ? 'Admin'
          : /bot|tpo|mod|coord/i.test(`${m.name} ${m.handle}`)
          ? 'Coordinator'
          : 'Member',
        status: 'Active',
      })),
  ];

  if (accessToken) {
    try {
      const res = await fetch(
        'https://admin.googleapis.com/admin/directory/v1/users?customer=my_customer&maxResults=15&orderBy=email',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (res.ok) {
        const data = await res.json();
        const users = Array.isArray(data?.users) ? data.users : [];
        if (users.length > 0) {
          return {
            source: 'Google Admin SDK Directory',
            isWorkspaceAdmin: true,
            users: users.map((u) => ({
              id: u.id,
              name: u.name?.fullName || u.primaryEmail,
              email: u.primaryEmail,
              role: u.isAdmin ? 'Admin' : u.isDelegatedAdmin ? 'Coordinator' : 'Member',
              status: u.suspended ? 'Suspended' : 'Active',
            })),
          };
        }
      }
    } catch {}
  }

  return {
    source: 'Nexo Local Directory (Consumer @gmail.com Fallback)',
    isWorkspaceAdmin: false,
    users: fallbackDirectory,
  };
}

/**
 * Sanitize legacy /new Meet URLs so tabs never hit redirect loops
 */
export function sanitizeMeetUrl(url) {
  if (!url || /meet\.google\.com\/new\/?(\?.*)?$/i.test(url)) {
    return 'https://meet.google.com/';
  }
  return url;
}

/**
 * Open a Google Meet space safely in a new tab with noopener,noreferrer (no Edge/Chrome reload loops)
 */
export async function launchInstantGoogleMeet({ accessToken, onErrorToast } = {}) {
  if (!accessToken) {
    const errMsg = 'Please click "Continue with Google" to create a Google Meet room.';
    onErrorToast?.(errMsg);
    return { meetUrl: null, createdViaMeetApi: false, error: errMsg };
  }

  try {
    const { meetingUri } = await createGoogleMeetSpace({ accessToken });
    if (typeof window !== 'undefined') {
      window.open(meetingUri, '_blank', 'noopener,noreferrer');
    }
    return { meetUrl: meetingUri, meetingUri, createdViaMeetApi: true };
  } catch (err) {
    const msg = `${err?.message || 'Failed to create Google Meet space.'} Please click "Continue with Google" again.`;
    onErrorToast?.(msg);
    return { meetUrl: null, createdViaMeetApi: false, error: msg };
  }
}
