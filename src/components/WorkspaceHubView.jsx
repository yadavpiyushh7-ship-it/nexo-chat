import React, { useState, useEffect, useRef } from 'react';
import {
  Mail,
  Video,
  Sparkles,
  Send,
  BookmarkPlus,
  ExternalLink,
  Share2,
  Check,
  Loader2,
  FileText,
  Calendar,
  Reply,
  Plus,
  Search,
  X,
  LogOut,
  AlertCircle,
  RefreshCw,
  Presentation,
  Copy,
  Pencil,
  Star,
  Inbox,
  Clock,
  Send as SentIcon,
  File as DraftIcon,
  ChevronLeft,
  ChevronRight,
  Forward
} from 'lucide-react';
import { requestAI } from '../lib/aiClient';
import {
  useGoogleAuth,
  exportPresentationToGoogleSlides,
  createGoogleMeetSpace,
  createGoogleCalendarEvent,
  buildGoogleCalendarTemplateUrl,
  launchInstantGoogleMeet,
  sanitizeMeetUrl,
} from '../lib/googleApis';
import { getNextUpcomingSlot, computeScheduleRange } from '../utils/dateFormatters';
import {
  extractEmailContentParts,
  resolveInlineCidImages,
  buildSandboxedEmailDocument,
} from '../utils/gmailParser';
import GmailComposeWindow from './GmailComposeWindow';
import { supabase } from '../lib/supabase';

const GMAIL_READ_STORAGE_KEY = 'nexo_gmail_read_ids';

function readPersistedGmailReadSet() {
  try {
    const raw = localStorage.getItem(GMAIL_READ_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function savePersistedGmailReadId(emailId) {
  if (!emailId) return readPersistedGmailReadSet();
  const next = readPersistedGmailReadSet();
  next.add(emailId);
  try {
    localStorage.setItem(GMAIL_READ_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-400)));
  } catch {}
  return next;
}

const ACTIVE_MEET_STORAGE_KEY = 'nexo_active_meet_v1';

const SAMPLE_PLACEMENT_EMAILS = [
  {
    id: 'em_1',
    from: 'JECRC Training & Placement Cell <tpo@jecrc.edu>',
    subject: 'Shortlist & OA Link: 2027 Batch SDE Intern + PPO Drive',
    date: '9:05 am',
    tag: 'Inbox',
    unread: true,
    starred: true,
    labelIds: ['INBOX', 'UNREAD', 'STARRED'],
    snippet: 'Registrations are open for the upcoming SDE Intern + Full-Time PPO recruitment drive (CTC 14–18 LPA). Eligibility: CGPA >= 7.5...',
    body: 'Dear B.Tech CSE (AI & ML) Students,\n\nRegistrations are open for the upcoming SDE Intern + Full-Time PPO recruitment drive (CTC 14–18 LPA). Eligibility: CGPA >= 7.5 with zero active backlogs.\n\nOnline Assessment Date: Saturday, 10:00 AM IST on HackerRank (2 DSA Medium/Hard + 1 SQL query).\nPortal Link: https://placements.jecrc.edu/drives/2027-sde\n\nPlease verify your resume PDF before Friday 6:00 PM.',
    htmlBody: `<div style="max-width:560px;margin:8px auto;border:1px solid #E0E0E0;border-radius:8px;overflow:hidden;background:#FFFFFF;font-family:'Google Sans','Roboto',Arial,sans-serif;">
      <div style="padding:20px 24px 12px;border-bottom:1px solid #F1F3F4;">
        <div style="font-size:18px;font-weight:700;color:#1F1F1F;">JECRC Training &amp; Placement Cell</div>
        <div style="font-size:13px;color:#5F6368;margin-top:4px;">2027 Batch Campus Recruitment Notification</div>
      </div>
      <div style="padding:20px 24px;color:#1F1F1F;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 12px;">Dear B.Tech CSE (AI &amp; ML) Students,</p>
        <p style="margin:0 0 14px;">Registrations are open for the upcoming <strong>SDE Intern + Full-Time PPO</strong> recruitment drive (CTC 14–18 LPA). Eligibility requires <strong>CGPA &ge; 7.5</strong> with zero active backlogs.</p>
        <div style="background:#F8F9FA;border:1px solid #E0E0E0;border-radius:6px;padding:12px 14px;margin:0 0 18px;font-size:13px;">
          <strong>Online Assessment:</strong> Saturday, 10:00 AM IST on HackerRank (2 DSA Medium/Hard + 1 SQL query)
        </div>
        <a href="https://placements.jecrc.edu/drives/2027-sde" target="_blank" style="display:inline-block;background:#0B57D0;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:6px;">Open OA Portal</a>
        <p style="margin:18px 0 0;font-size:12.5px;color:#5F6368;">Please verify your resume PDF before Friday 6:00 PM.</p>
      </div>
    </div>`,
  },
  {
    id: 'em_2',
    from: 'University Campus Recruitment <careers@techcorp.io>',
    subject: 'Technical Interview Slot Confirmation — AI & Backend Engineering',
    date: 'Yesterday',
    tag: 'Inbox',
    unread: false,
    starred: false,
    labelIds: ['INBOX'],
    snippet: 'Thank you for submitting your Nexo Capstone portfolio. We would like to schedule your 45-minute Technical Round covering DSA...',
    body: 'Hi Piyush,\n\nThank you for submitting your Nexo Capstone portfolio. We would like to schedule your 45-minute Technical Round covering DSA, DBMS Indexing, and System Architecture.\n\nPlease confirm availability for Thursday 3:00 PM IST via Google Meet.',
    htmlBody: `<div style="max-width:560px;margin:8px auto;border:1px solid #E0E0E0;border-radius:8px;padding:22px 24px;background:#FFFFFF;font-family:'Google Sans','Roboto',Arial,sans-serif;color:#1F1F1F;font-size:14px;line-height:1.6;">
      <div style="font-size:17px;font-weight:700;color:#1F1F1F;margin-bottom:12px;">Technical Interview Invitation</div>
      <p style="margin:0 0 12px;">Hi Piyush,</p>
      <p style="margin:0 0 14px;">Thank you for submitting your <strong>Nexo Capstone</strong> portfolio. We would like to schedule your 45-minute Technical Round covering DSA, DBMS Indexing, and System Architecture.</p>
      <a href="https://meet.google.com" target="_blank" style="display:inline-block;background:#0B57D0;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13px;padding:9px 18px;border-radius:6px;">Confirm Interview Slot</a>
    </div>`,
  },
  {
    id: 'em_3',
    from: 'GitHub Campus Experts <campus@github.com>',
    subject: 'Open Source & Portfolio Audit Checklist for 2027 Grads',
    date: '22 Nov',
    tag: 'Inbox',
    unread: false,
    starred: true,
    labelIds: ['INBOX', 'STARRED'],
    snippet: 'Make sure every pinned repository includes a clear architecture diagram, live demo URL, benchmark metrics, and reproducible setup steps...',
    body: 'Make sure every pinned repository includes a clear architecture diagram, live demo URL, benchmark metrics, and reproducible setup steps before recruiter screening.',
    htmlBody: '',
  },
];

function GmailEmblemIcon() {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" className="flex-shrink-0">
      <path fill="#4285F4" d="M1.64 18h3.82V8.73L0 4.64v11.72C0 17.27.73 18 1.64 18Z" />
      <path fill="#34A853" d="M18.54 18h3.82c.91 0 1.64-.73 1.64-1.64V4.64l-5.46 4.09V18Z" />
      <path fill="#FBBC04" d="M18.54 1.64v7.09L24 4.64V2.45C24 .43 21.69-.72 20.07.49l-1.53 1.15Z" />
      <path fill="#EA4335" d="M5.46 8.73V1.64L12 6.55l6.54-4.91v7.09L12 13.64 5.46 8.73Z" />
      <path fill="#C5221F" d="M0 2.45v2.19l5.46 4.09V1.64L3.93.49C2.31-.72 0 .43 0 2.45Z" />
    </svg>
  );
}

function GoogleGIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function encodeMimeEmailBase64Url({ to, cc = '', bcc = '', subject, body, htmlBody = '' }) {
  const isHtml = Boolean(htmlBody && String(htmlBody).trim());
  const headers = [
    `To: ${to}`,
    ...(cc ? [`Cc: ${cc}`] : []),
    ...(bcc ? [`Bcc: ${bcc}`] : []),
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject || '')))}?=`,
    'MIME-Version: 1.0',
    isHtml
      ? 'Content-Type: text/html; charset="UTF-8"'
      : 'Content-Type: text/plain; charset="UTF-8"',
    '',
    isHtml ? htmlBody : (body || ''),
  ].join('\r\n');

  const base64 = btoa(unescape(encodeURIComponent(headers)));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function ensureGisScriptLoaded() {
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

export default function WorkspaceHubView({
  user = null,
  chats = [],
  onSendMessageToChat,
  onSaveToVault,
  onShowToast,
  initialTab = 'gmail',
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'gmail' | 'meet'

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Shared Google Identity Services Auth State (gmail, calendar, contacts, slides, sheets, youtube)
  const {
    token: googleToken,
    user: googleUser,
    isSignedIn,
    loading: authLoading,
    error: authError,
    clearError: clearAuthError,
    signIn: signInGoogle,
    signOut: signOutGoogle,
  } = useGoogleAuth();
  const [syncingInbox, setSyncingInbox] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Google Slides Export State
  const [exportingSlides, setExportingSlides] = useState(false);
  const [exportedSlidesUrl, setExportedSlidesUrl] = useState('');

  // Gmail State (Material 3 Folders, Pagination, HTML Reader & Persistent Read IDs)
  const [emails, setEmails] = useState(() => {
    const readSet = readPersistedGmailReadSet();
    return SAMPLE_PLACEMENT_EMAILS.map((em) => ({
      ...em,
      unread: Boolean(em.unread) && !readSet.has(em.id),
    }));
  });
  const [emailSearch, setEmailSearch] = useState('');
  const [activeGmailFolder, setActiveGmailFolder] = useState('INBOX'); // 'INBOX' | 'STARRED' | 'SNOOZED' | 'SENT' | 'DRAFT'
  const [gmailPage, setGmailPage] = useState(0);
  const [selectedEmail, setSelectedEmail] = useState(() => {
    const readSet = readPersistedGmailReadSet();
    const first = SAMPLE_PLACEMENT_EMAILS[0];
    return { ...first, unread: Boolean(first.unread) && !readSet.has(first.id) };
  });
  const [iframeHeight, setIframeHeight] = useState(320);
  const [emailSummary, setEmailSummary] = useState('');
  const [summarizingEmail, setSummarizingEmail] = useState(false);

  // Reply & Compose State
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [draftingReply, setDraftingReply] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState('');

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sendingCompose, setSendingCompose] = useState(false);
  const [composeError, setComposeError] = useState('');

  // Meet + Scheduler + MoM State (Single Persistent Active Meeting — Zero Fake Defaults)
  const [targetChatId, setTargetChatId] = useState(chats[1]?.id || chats[0]?.id || 'self_vault');
  const [activeMeeting, setActiveMeeting] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_MEET_STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return parsed ? { ...parsed, meetUrl: sanitizeMeetUrl(parsed.meetUrl) } : null;
    } catch {
      return null;
    }
  });
  const defaultSlot = getNextUpcomingSlot();
  const [newMeetTitle, setNewMeetTitle] = useState('');
  const [newMeetDate, setNewMeetDate] = useState(defaultSlot.date);
  const [newMeetTime, setNewMeetTime] = useState(defaultSlot.time);
  const [newMeetDuration, setNewMeetDuration] = useState('30');
  const [newMeetType, setNewMeetType] = useState('Mock Interview');
  const [schedulingMeet, setSchedulingMeet] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [copiedMeetUrl, setCopiedMeetUrl] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from('profiles')
      .select('focus_reply')
      .eq('id', user.id)
      .limit(1)
      .then(({ data }) => {
        const raw = data?.[0]?.focus_reply;
        if (!raw || !raw.startsWith('{')) return;
        const parsed = JSON.parse(raw);
        if (parsed?.activeMeeting && !localStorage.getItem(ACTIVE_MEET_STORAGE_KEY)) {
          const sanitized = {
            ...parsed.activeMeeting,
            meetUrl: sanitizeMeetUrl(parsed.activeMeeting.meetUrl),
          };
          setActiveMeeting(sanitized);
          try {
            localStorage.setItem(ACTIVE_MEET_STORAGE_KEY, JSON.stringify(sanitized));
          } catch {}
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const persistActiveMeeting = async (nextMeeting) => {
    setActiveMeeting(nextMeeting);
    try {
      if (nextMeeting) {
        localStorage.setItem(ACTIVE_MEET_STORAGE_KEY, JSON.stringify(nextMeeting));
      } else {
        localStorage.removeItem(ACTIVE_MEET_STORAGE_KEY);
      }
    } catch {}
    if (user?.id) {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('focus_reply')
          .eq('id', user.id)
          .limit(1);
        let merged = {};
        try {
          const existing = data?.[0]?.focus_reply;
          if (existing?.startsWith('{')) merged = JSON.parse(existing);
        } catch {}
        merged.activeMeeting = nextMeeting;
        await supabase.from('profiles').upsert({
          id: user.id,
          username: user.username || '@piyush_dev',
          full_name: user.name || 'Piyush Yadav',
          focus_reply: JSON.stringify(merged),
          updated_at: new Date().toISOString(),
        });
      } catch {}
    }
  };

  const [momInput, setMomInput] = useState(
    'Attended by Piyush Yadav, Placement Coordinator, and CSE Study Squad. Decided to freeze PDF resumes by Friday 6 PM. Scheduled DSA mock OA for Saturday 10 AM focusing on Sliding Window, Graphs, and SQL Joins. Assigned System Design OS/CN notes sharing.'
  );
  const [momOutput, setMomOutput] = useState('');
  const [generatingMom, setGeneratingMom] = useState(false);

  const handleContinueWithGoogle = async () => {
    const res = await signInGoogle();
    if (res?.ok && res?.token) {
      onShowToast?.(`Connected to Google Workspace (${res.user?.email || 'Live'})!`);
      await fetchLiveGmailInbox(res.token);
    } else if (res?.error) {
      onShowToast?.(res.error);
    }
  };

  const handleGoogleSignOut = () => {
    signOutGoogle();
    setEmails(SAMPLE_PLACEMENT_EMAILS);
    setSelectedEmail(SAMPLE_PLACEMENT_EMAILS[0]);
    setExportedSlidesUrl('');
    onShowToast?.('Signed out from Google Workspace.');
  };

  useEffect(() => {
    if (googleToken) {
      fetchLiveGmailInbox(googleToken, activeGmailFolder);
    }
  }, [googleToken, activeGmailFolder]);

  const handleExportMoMToSlides = async () => {
    if (!momOutput) return;
    let activeToken = googleToken;
    if (!activeToken) {
      const res = await signInGoogle();
      if (!res?.ok || !res?.token) {
        onShowToast?.(res?.error || 'Please sign in with Google to export to Google Slides.');
        return;
      }
      activeToken = res.token;
    }

    setExportingSlides(true);
    try {
      const { url } = await exportPresentationToGoogleSlides({
        accessToken: activeToken,
        title: `Nexo Minutes of Meeting — ${new Date().toLocaleDateString()}`,
        bodyText: momOutput,
      });
      setExportedSlidesUrl(url);
      window.open(url, '_blank', 'noopener,noreferrer');
      onShowToast?.('Exported MoM deck to Google Slides!');
    } catch (err) {
      onShowToast?.(err?.message || 'Google Slides export failed.');
    } finally {
      setExportingSlides(false);
    }
  };

  const fetchLiveGmailInbox = async (accessToken, folderId = activeGmailFolder, customQuery = '') => {
    setSyncingInbox(true);
    try {
      const params = new URLSearchParams({ maxResults: '25' });
      if (folderId && folderId !== 'SNOOZED') {
        params.set('labelIds', folderId);
      }
      if (customQuery.trim()) {
        params.set('q', customQuery.trim());
      }
      const listRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!listRes.ok) {
        throw new Error(`Gmail API error (${listRes.status})`);
      }
      const listJson = await listRes.json();
      if (!Array.isArray(listJson.messages) || listJson.messages.length === 0) {
        setEmails([]);
        setSelectedEmail(null);
        return;
      }

      const detailed = await Promise.all(
        listJson.messages.slice(0, 25).map(async (m) => {
          const r = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          if (!r.ok) return null;
          const d = await r.json();
          const headers = d.payload?.headers || [];
          const getH = (n) => headers.find((h) => h.name?.toLowerCase() === n)?.value || '';
          const parts = extractEmailContentParts(d.payload, { html: '', text: '', cids: [] });
          const resolvedHtml = parts.html
            ? await resolveInlineCidImages({
                messageId: d.id,
                html: parts.html,
                cids: parts.cids,
                accessToken,
              })
            : '';
          const rawDate = getH('date');
          let formattedDate = rawDate?.slice(0, 16) || 'Recent';
          if (rawDate) {
            const parsedDt = new Date(rawDate);
            if (!Number.isNaN(parsedDt.getTime())) {
              const now = new Date();
              const sameDay =
                parsedDt.getFullYear() === now.getFullYear() &&
                parsedDt.getMonth() === now.getMonth() &&
                parsedDt.getDate() === now.getDate();
              formattedDate = sameDay
                ? parsedDt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()
                : parsedDt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            }
          }
          const plainFallback =
            parts.text ||
            (resolvedHtml
              ? resolvedHtml.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
              : '') ||
            d.snippet ||
            '';
          return {
            id: d.id,
            from: getH('from') || 'Gmail Sender',
            subject: getH('subject') || '(No Subject)',
            date: formattedDate,
            tag: d.labelIds?.includes('SENT') ? 'Sent' : d.labelIds?.includes('DRAFT') ? 'Draft' : 'Inbox',
            labelIds: d.labelIds || ['INBOX'],
            unread: d.labelIds?.includes('UNREAD') || false,
            starred: d.labelIds?.includes('STARRED') || false,
            snippet: d.snippet || plainFallback.slice(0, 110),
            body: plainFallback,
            htmlBody: resolvedHtml,
          };
        })
      );

      const clean = detailed.filter(Boolean);
      const persistedReadSet = readPersistedGmailReadSet();
      const hydrated = clean.map((em) => ({
        ...em,
        unread: Boolean(em.unread) && !persistedReadSet.has(em.id),
      }));
      setEmails(hydrated);
      setGmailPage(0);
      setSelectedEmail(hydrated[0] || null);
    } catch (err) {
      console.warn('Gmail inbox sync error:', err);
      onShowToast?.(err?.message || 'Unable to sync Gmail inbox');
    } finally {
      setSyncingInbox(false);
    }
  };

  const markEmailAsRead = (em) => {
    if (!em?.id) return;
    savePersistedGmailReadId(em.id);
    setEmails((prev) =>
      prev.map((x) => (x.id === em.id ? { ...x, unread: false } : x))
    );
    setSelectedEmail((prev) => (prev?.id === em.id ? { ...prev, unread: false } : prev));

    if (googleToken && !String(em.id).startsWith('em_')) {
      fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(em.id)}/modify`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${googleToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ removeLabelIds: ['UNREAD'] }),
      }).catch(() => {});
    }
  };

  const handleSummarizeEmail = async () => {
    if (!selectedEmail) return;
    setSummarizingEmail(true);
    setEmailSummary('');
    try {
      const res = await requestAI({
        mode: 'summarize',
        messages: [{ senderName: selectedEmail.from, text: `${selectedEmail.subject}\n\n${selectedEmail.body}` }],
      });
      setEmailSummary(res);
    } finally {
      setSummarizingEmail(false);
    }
  };

  const handleDraftAIReply = async () => {
    if (!selectedEmail) return;
    setReplyOpen(true);
    setReplyError('');
    setDraftingReply(true);
    try {
      const res = await requestAI({
        mode: 'rewrite',
        tone: 'Professional',
        text: `Confirming receipt of "${selectedEmail.subject}". I meet the eligibility criteria and will complete the assessment/slot promptly. Regards, Piyush Yadav (B.Tech CSE AI & ML).`,
      });
      setReplyText(res);
    } finally {
      setDraftingReply(false);
    }
  };

  const sendViaGmailApi = async ({ to, cc = '', bcc = '', subject, body = '', htmlBody = '' }) => {
    const raw = encodeMimeEmailBase64Url({ to, cc, bcc, subject, body, htmlBody });
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${googleToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (!res.ok) {
      let detail = `Gmail API returned HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson?.error?.message) detail = errJson.error.message;
      } catch {}
      throw new Error(detail);
    }
    return res.json();
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedEmail) return;

    if (!googleToken) {
      setReplyError('Please sign in with "Continue with Google" to send via Gmail API, or use Default Mail App.');
      return;
    }

    setReplyError('');
    setSendingReply(true);
    try {
      await sendViaGmailApi({
        to: selectedEmail.from,
        subject: selectedEmail.subject.startsWith('Re:') ? selectedEmail.subject : `Re: ${selectedEmail.subject}`,
        body: replyText,
      });
      setReplyOpen(false);
      setReplyText('');
      onShowToast?.(`Reply delivered via Gmail API to ${selectedEmail.from.split('<')[0].trim()}!`);
    } catch (err) {
      setReplyError(err?.message || 'Failed to deliver reply via Gmail API.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendComposeEmail = async ({ to, cc, bcc, subject, htmlBody, plainBody }) => {
    if (!to?.trim() || !subject?.trim()) return;

    if (!googleToken) {
      setComposeError('Sign in with Google first to send directly via Gmail API.');
      return;
    }

    setComposeError('');
    setSendingCompose(true);
    try {
      const result = await sendViaGmailApi({
        to: to.trim(),
        cc: cc || '',
        bcc: bcc || '',
        subject: subject.trim(),
        body: plainBody || '',
        htmlBody: htmlBody || '',
      });

      const deliveredMail = {
        id: result?.id || `em_sent_${Date.now()}`,
        from: `${googleUser?.email || 'You'} -> ${to.trim()}`,
        subject: subject.trim(),
        date: 'Just now',
        tag: 'Sent',
        labelIds: ['SENT'],
        unread: false,
        snippet: (plainBody || '').slice(0, 110),
        body: plainBody || '',
        htmlBody: htmlBody || '',
      };
      setEmails((prev) => [deliveredMail, ...prev]);
      setSelectedEmail(deliveredMail);
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      onShowToast?.(`Email delivered via Gmail API to ${to.trim()}!`);
    } catch (err) {
      setComposeError(err?.message || 'Gmail API send failed.');
    } finally {
      setSendingCompose(false);
    }
  };

  const buildMailtoHref = (to, subject, body) =>
    `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(body || '')}`;

  const handleForwardEmailToChat = () => {
    if (!selectedEmail) return;
    const payload = `📧 **[Forwarded Email] ${selectedEmail.subject}**\nFrom: ${selectedEmail.from}\n\n${emailSummary || selectedEmail.body}`;
    onSendMessageToChat?.(targetChatId, { text: payload });
    onShowToast?.('Forwarded email to selected chat!');
  };

  const handleForwardToVault = () => {
    if (!selectedEmail) return;
    const payload = `📧 **[Gmail Saved] ${selectedEmail.subject}**\nFrom: ${selectedEmail.from}\n\n${emailSummary || selectedEmail.body}`;
    onSaveToVault?.(payload, '#Placement');
    onShowToast?.('Saved email (#Placement)!');
  };

  const handleCreateScheduleMeet = async (e) => {
    e.preventDefault();
    if (!newMeetTitle.trim() || schedulingMeet) return;
    if (!googleToken) {
      onShowToast?.('Please click "Continue with Google" first to create a live Google Meet room.');
      return;
    }
    const selectedTarget = chats.find((c) => c.id === targetChatId);
    const titleStr = newMeetTitle.trim();
    const { startIso, endIso, displayLabel, timeZone } = computeScheduleRange(
      newMeetDate,
      newMeetTime,
      Number(newMeetDuration) || 30
    );

    setSchedulingMeet(true);
    try {
      const { meetingUri } = await createGoogleMeetSpace({ accessToken: googleToken });

      let calendarEventId = null;
      let calendarHtmlLink = null;
      let calendarSynced = false;
      try {
        const calRes = await createGoogleCalendarEvent({
          accessToken: googleToken,
          summary: titleStr,
          description: `${newMeetType} • Nexo Workspace (${selectedTarget?.name || 'Study Vault'})\nGoogle Meet: ${meetingUri}`,
          location: meetingUri,
          startDateTime: startIso,
          endDateTime: endIso,
          timeZone,
        });
        calendarEventId = calRes.eventId;
        calendarHtmlLink = calRes.htmlLink;
        calendarSynced = true;
      } catch (calErr) {
        console.warn('Calendar API event sync skipped:', calErr?.message);
      }

      const created = {
        id: `mt_${Date.now()}`,
        title: titleStr,
        targetChatId,
        targetChatName: selectedTarget?.name || 'Study Vault',
        host: googleUser?.email ? `Host: ${googleUser.email}` : `Scheduled by ${user?.name || 'You'} (${user?.username || '@piyush_dev'})`,
        time: displayLabel,
        date: newMeetDate,
        startTime: newMeetTime,
        durationMins: Number(newMeetDuration) || 30,
        startIso,
        endIso,
        timeZone,
        meetUrl: meetingUri,
        type: newMeetType,
        calendarEventId,
        calendarHtmlLink,
      };
      await persistActiveMeeting(created);
      setNewMeetTitle('');
      const refreshedSlot = getNextUpcomingSlot();
      setNewMeetDate(refreshedSlot.date);
      setNewMeetTime(refreshedSlot.time);
      onShowToast?.(
        calendarSynced
          ? `Google Meet created & added to Google Calendar!`
          : `Google Meet created: ${meetingUri} — Click "Add to Google Calendar" to save to Calendar.`
      );
    } catch (err) {
      onShowToast?.(`${err?.message || 'Google Meet creation failed.'} Please click "Continue with Google" again.`);
    } finally {
      setSchedulingMeet(false);
    }
  };

  const handleOpenOrSyncCalendar = async () => {
    if (!activeMeeting || syncingCalendar) return;
    if (activeMeeting.calendarHtmlLink) {
      window.open(activeMeeting.calendarHtmlLink, '_blank', 'noopener,noreferrer');
      return;
    }

    const cleanMeet = sanitizeMeetUrl(activeMeeting.meetUrl);
    const fallbackRange = computeScheduleRange(
      activeMeeting.date,
      activeMeeting.startTime,
      activeMeeting.durationMins || 30
    );
    const startIso = activeMeeting.startIso || fallbackRange.startIso;
    const endIso = activeMeeting.endIso || fallbackRange.endIso;
    const details = `${activeMeeting.type || 'Meeting'} • Nexo Workspace\nGoogle Meet: ${cleanMeet}`;

    if (googleToken) {
      setSyncingCalendar(true);
      try {
        const calRes = await createGoogleCalendarEvent({
          accessToken: googleToken,
          summary: activeMeeting.title,
          description: details,
          location: cleanMeet,
          startDateTime: startIso,
          endDateTime: endIso,
          timeZone: activeMeeting.timeZone || fallbackRange.timeZone,
        });
        await persistActiveMeeting({
          ...activeMeeting,
          calendarEventId: calRes.eventId,
          calendarHtmlLink: calRes.htmlLink,
        });
        onShowToast?.('Added event to your Google Calendar!');
        if (calRes.htmlLink) {
          window.open(calRes.htmlLink, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch (err) {
        onShowToast?.('Opening pre-filled Google Calendar event...');
      } finally {
        setSyncingCalendar(false);
      }
    }

    const templateUrl = buildGoogleCalendarTemplateUrl({
      title: activeMeeting.title,
      startDateTime: startIso,
      endDateTime: endIso,
      details,
      location: cleanMeet,
    });
    window.open(templateUrl, '_blank', 'noopener,noreferrer');
  };

  const handleInstantMeetWorkspace = async () => {
    if (schedulingMeet) return;
    setSchedulingMeet(true);
    try {
      const res = await launchInstantGoogleMeet({
        accessToken: googleToken,
        onErrorToast: (msg) => onShowToast?.(msg),
      });
      if (res?.createdViaMeetApi && res.meetingUri) {
        const selectedTarget = chats.find((c) => c.id === targetChatId);
        await persistActiveMeeting({
          id: `mt_${Date.now()}`,
          title: 'Instant Google Meet',
          targetChatId,
          targetChatName: selectedTarget?.name || 'Study Vault',
          host: googleUser?.email ? `Host: ${googleUser.email}` : `Host: ${user?.name || 'You'}`,
          time: 'Live Now',
          meetUrl: res.meetingUri,
          type: 'Instant Meet',
        });
        onShowToast?.(`Google Meet room ready: ${res.meetingUri}`);
      }
    } finally {
      setSchedulingMeet(false);
    }
  };

  const handleGenerateMoM = async () => {
    if (!momInput.trim()) return;
    setGeneratingMom(true);
    setMomOutput('');
    try {
      const res = await requestAI({
        mode: 'mom',
        text: momInput,
      });
      setMomOutput(res);
    } finally {
      setGeneratingMom(false);
    }
  };

  const handlePostMoMToChat = () => {
    if (!momOutput) return;
    onSendMessageToChat?.(targetChatId, { text: momOutput });
    onShowToast?.('Minutes of Meeting posted to chat!');
  };

  const filteredEmails = emails.filter((em) => {
    if (!googleToken && activeGmailFolder === 'STARRED' && !em.starred) return false;
    if (!googleToken && activeGmailFolder === 'SENT' && !em.labelIds?.includes('SENT')) return false;
    if (!googleToken && activeGmailFolder === 'DRAFT' && !em.labelIds?.includes('DRAFT')) return false;
    if (!googleToken && activeGmailFolder === 'SNOOZED') return false;
    const q = emailSearch.toLowerCase();
    return (
      !q ||
      em.subject.toLowerCase().includes(q) ||
      em.from.toLowerCase().includes(q) ||
      em.body.toLowerCase().includes(q)
    );
  });

  const pageSize = 25;
  const pagedEmails = filteredEmails.slice(gmailPage * pageSize, (gmailPage + 1) * pageSize);
  const unreadInboxCount = emails.filter((e) => e.unread).length;

  const gmailFolders = [
    { id: 'INBOX', label: 'Inbox', icon: Inbox, badge: unreadInboxCount || null },
    { id: 'STARRED', label: 'Starred', icon: Star, badge: null },
    { id: 'SNOOZED', label: 'Snoozed', icon: Clock, badge: null },
    { id: 'SENT', label: 'Sent', icon: SentIcon, badge: null },
    { id: 'DRAFT', label: 'Drafts', icon: DraftIcon, badge: null },
  ];

  const openForwardModalForEmail = (em) => {
    if (!em) return;
    setComposeError('');
    setComposeTo('');
    setComposeSubject(em.subject.startsWith('Fwd:') ? em.subject : `Fwd: ${em.subject}`);
    setComposeBody(
      `\n\n---------- Forwarded message ---------\nFrom: ${em.from}\nDate: ${em.date}\nSubject: ${em.subject}\n\n${em.body}`
    );
    setComposeOpen(true);
  };

  return (
    <div
      id={activeTab === 'gmail' ? 'nexo-gmail-workspace' : undefined}
      className="flex-1 h-full flex flex-col bg-[#F6F8FC] dark:bg-[#0b141a] overflow-hidden"
    >
      {/* Top Bar: Material 3 Gmail Header when activeTab === 'gmail', or Workspace Meet Header */}
      <div className="min-h-[64px] px-4 sm:px-5 py-2 bg-[#F6F8FC] dark:bg-[#111b21] border-b border-[#E0E0E0]/80 dark:border-[#222e35] flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        {/* Left Column: Gmail Emblem / Workspace Title + Mode Switcher */}
        <div className="flex items-center gap-3.5 min-w-0">
          {activeTab === 'gmail' ? (
            <div className="flex items-center gap-2.5 pr-1">
              <GmailEmblemIcon />
              <span className="text-[22px] font-normal tracking-tight text-[#444746] dark:text-white">
                Gmail
              </span>
            </div>
          ) : (
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-[#111b21] dark:text-white truncate">
                Google Workspace Hub
              </h2>
            </div>
          )}

          <div className="flex bg-white/90 dark:bg-[#202c33] p-1 rounded-full border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('gmail')}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'gmail'
                  ? 'bg-[#C2E7FF] text-[#001D35] shadow-xs'
                  : 'text-[#444746] dark:text-[#8696a0]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Gmail</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meet')}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'meet'
                  ? 'bg-[#0B57D0] text-white shadow-xs'
                  : 'text-[#444746] dark:text-[#8696a0]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Meet & MoM</span>
            </button>
          </div>
        </div>

        {/* Center Full-Width #EAF1FB Search mail Pill (in Gmail view) */}
        {activeTab === 'gmail' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (googleToken) fetchLiveGmailInbox(googleToken, activeGmailFolder, emailSearch);
            }}
            className="flex-1 min-w-[210px] max-w-xl"
          >
            <div className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-4 text-[#444746] dark:text-[#8696a0]" />
              <input
                type="text"
                value={emailSearch}
                onChange={(e) => setEmailSearch(e.target.value)}
                placeholder="Search mail"
                className="w-full pl-11 pr-8 py-2.5 rounded-full bg-[#EAF1FB] dark:bg-[#202c33] text-[14px] text-[#1F1F1F] dark:text-white placeholder-[#444746] dark:placeholder-[#8696a0] focus:outline-none focus:bg-white dark:focus:bg-[#2a3942] focus:shadow-sm transition-all"
              />
              {emailSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setEmailSearch('');
                    if (googleToken) fetchLiveGmailInbox(googleToken, activeGmailFolder, '');
                  }}
                  className="absolute right-3 text-[#444746] hover:text-[#1F1F1F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        )}

        {/* Right Column: Pagination + Connected Google Account Pill */}
        <div className="flex items-center gap-2 ml-auto">
          {activeTab === 'gmail' && (
            <div className="hidden lg:flex items-center gap-1 text-[12px] text-[#444746] dark:text-[#8696a0] mr-1 font-numeric">
              <span>
                {filteredEmails.length === 0
                  ? '0 of 0'
                  : `${gmailPage * pageSize + 1}–${Math.min((gmailPage + 1) * pageSize, filteredEmails.length)} of ${filteredEmails.length}`}
              </span>
              <button
                type="button"
                disabled={gmailPage === 0}
                onClick={() => setGmailPage((p) => Math.max(0, p - 1))}
                className="p-1.5 rounded-full hover:bg-black/5 disabled:opacity-35 cursor-pointer"
                title="Newer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={(gmailPage + 1) * pageSize >= filteredEmails.length}
                onClick={() => setGmailPage((p) => p + 1)}
                className="p-1.5 rounded-full hover:bg-black/5 disabled:opacity-35 cursor-pointer"
                title="Older"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {isSignedIn ? (
            <div className="relative flex items-center gap-1.5" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => fetchLiveGmailInbox(googleToken, activeGmailFolder, emailSearch)}
                disabled={syncingInbox}
                className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
                title="Refresh Gmail"
              >
                <RefreshCw className={`w-4 h-4 ${syncingInbox ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="rounded-full focus:outline-none cursor-pointer"
                title={googleUser.email || 'Google Account'}
              >
                {googleUser.picture ? (
                  <img
                    src={googleUser.picture}
                    alt={googleUser.name || 'Google Profile'}
                    className="w-8 h-8 rounded-full object-cover border border-[#DADCE0] hover:ring-2 hover:ring-[#0B57D0]/30 transition-all"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#0B57D0] text-white text-[13px] font-bold flex items-center justify-center border border-[#DADCE0] hover:ring-2 hover:ring-[#0B57D0]/30">
                    {(googleUser.email || 'G').charAt(0).toUpperCase()}
                  </div>
                )}
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl bg-white dark:bg-[#202c33] shadow-2xl border border-[#DADCE0] dark:border-white/15 p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-center gap-3">
                    {googleUser.picture ? (
                      <img
                        src={googleUser.picture}
                        alt={googleUser.name || 'Google Profile'}
                        className="w-11 h-11 rounded-full object-cover border border-[#DADCE0] flex-shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#0B57D0] text-white text-[16px] font-bold flex items-center justify-center flex-shrink-0">
                        {(googleUser.email || 'G').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1F1F1F] dark:text-white truncate">
                        {googleUser.name || 'Google User'}
                      </p>
                      <p className="text-[12px] text-[#5F6368] dark:text-[#8696a0] truncate">
                        {googleUser.email}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Live Synced</span>
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-[#ECEFF1] dark:border-white/10 pt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        fetchLiveGmailInbox(googleToken, activeGmailFolder, emailSearch);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#EAF1FB] hover:bg-[#D3E3FD] text-[#0B57D0] text-[12px] font-medium cursor-pointer"
                    >
                      Refresh Inbox
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        handleGoogleSignOut();
                      }}
                      className="px-3.5 py-1.5 rounded-full border border-[#DADCE0] dark:border-white/15 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-[#444746] hover:text-rose-600 dark:text-[#e9edef] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleContinueWithGoogle}
              disabled={authLoading}
              className="h-[38px] px-4 rounded-full bg-white dark:bg-[#202c33] border border-[#E0E0E0] dark:border-white/15 shadow-xs hover:shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" /> : <GoogleGIcon />}
              <span className="text-[12.5px] font-medium text-[#1F1F1F] dark:text-[#e9edef] whitespace-nowrap">
                Continue with Google
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {activeTab === 'gmail' ? (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-[#F6F8FC] dark:bg-[#0b141a]">
          {/* Left Material 3 Folder Sidebar */}
          <div className="w-full md:w-48 lg:w-52 px-3 py-3 flex md:flex-col gap-2 overflow-x-auto md:overflow-x-visible flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setComposeError('');
                setComposeTo('');
                setComposeSubject('');
                setComposeBody('');
                setComposeOpen(true);
              }}
              className="px-4 py-3 rounded-2xl bg-[#C2E7FF] hover:bg-[#b2dcf9] text-[#001D35] text-[13.5px] font-semibold shadow-xs hover:shadow-md flex items-center gap-2.5 cursor-pointer transition-all flex-shrink-0 w-fit md:w-fit"
            >
              <Pencil className="w-4 h-4" />
              <span>Compose</span>
            </button>

            <nav className="flex md:flex-col gap-1 flex-1">
              {gmailFolders.map((folder) => {
                const FolderIcon = folder.icon;
                const active = activeGmailFolder === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setActiveGmailFolder(folder.id);
                      setGmailPage(0);
                    }}
                    className={`px-3.5 py-2 rounded-full text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#D3E3FD] dark:bg-[#004a77] text-[#001D35] dark:text-white font-bold'
                        : 'text-[#444746] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/5 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <FolderIcon className="w-4 h-4" />
                      <span>{folder.label}</span>
                    </span>
                    {folder.badge ? (
                      <span className="text-[11.5px] font-bold font-numeric">{folder.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Center-Left Compact Gmail Thread List */}
          <div className="w-full md:w-[320px] lg:w-[350px] md:my-2 md:rounded-2xl bg-white dark:bg-[#111b21] border border-[#E0E0E0]/80 dark:border-[#222e35] flex flex-col max-h-[34vh] md:max-h-full overflow-hidden flex-shrink-0">
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F4] dark:divide-[#222e35]">
              {syncingInbox ? (
                <div className="p-8 flex flex-col items-center justify-center gap-2 text-[13px] text-[#5F6368]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
                  <span>Syncing {activeGmailFolder.toLowerCase()} from Gmail API...</span>
                </div>
              ) : pagedEmails.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[#5F6368] dark:text-[#8696a0]">
                  No conversations in {activeGmailFolder.toLowerCase()}.
                </div>
              ) : (
                pagedEmails.map((em) => {
                  const isSelected = selectedEmail?.id === em.id;
                  const senderShort = em.from.split('<')[0].trim().replace(/"/g, '') || em.from;
                  return (
                    <div
                      key={em.id}
                      onClick={() => {
                        setSelectedEmail({ ...em, unread: false });
                        setEmailSummary('');
                        setReplyOpen(false);
                        setReplyError('');
                        markEmailAsRead(em);
                      }}
                      className={`px-3.5 py-2.5 cursor-pointer transition-colors flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-[#D3E3FD]/45 dark:bg-[#202c33]'
                          : em.unread
                          ? 'bg-white dark:bg-[#111b21] hover:bg-[#F2F6FC] dark:hover:bg-[#202c33]/50'
                          : 'bg-[#F8FAFD]/70 dark:bg-[#111b21]/90 hover:bg-[#F2F6FC] dark:hover:bg-[#202c33]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEmails((prev) =>
                            prev.map((x) => (x.id === em.id ? { ...x, starred: !x.starred } : x))
                          );
                        }}
                        className="mt-0.5 text-[#5F6368] hover:text-amber-500 cursor-pointer flex-shrink-0"
                        title={em.starred ? 'Starred' : 'Not starred'}
                      >
                        <Star className={`w-4 h-4 ${em.starred ? 'text-amber-500 fill-amber-400' : ''}`} />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[13px] truncate ${em.unread ? 'font-bold text-[#1F1F1F] dark:text-white' : 'font-normal text-[#444746] dark:text-[#aebac1]'}`}>
                            {senderShort}
                          </span>
                          <span className={`font-numeric text-[11px] flex-shrink-0 ${em.unread ? 'font-bold text-[#1F1F1F] dark:text-white' : 'font-normal text-[#5F6368] dark:text-[#8696a0]'}`}>
                            {em.date}
                          </span>
                        </div>
                        <p className={`text-[12.5px] truncate ${em.unread ? 'font-bold text-[#1F1F1F] dark:text-white' : 'font-normal text-[#444746] dark:text-[#e9edef]'}`}>
                          {em.subject}
                        </p>
                        <p className="text-[11.5px] text-[#5F6368] dark:text-[#8696a0] truncate mt-0.5">
                          {em.snippet || em.body}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: #FFFFFF Rounded-2xl Reading Container + HTML Iframe + Reply/Forward Pills */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 md:pr-5 pb-24 md:pb-6">
            {selectedEmail ? (
              <div className="bg-white dark:bg-[#111b21] rounded-2xl p-5 sm:p-6 border border-[#E0E0E0]/80 dark:border-white/10 shadow-xs space-y-4 max-w-4xl">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E0E0E0]/70 dark:border-[#222e35]">
                  <div className="min-w-0 flex-1 select-text cursor-text">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[20px] font-normal text-[#1F1F1F] dark:text-[#e9edef] leading-snug">
                        {selectedEmail.subject}
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-[#EEEEEE] dark:bg-[#202c33] text-[#444746] dark:text-[#aebac1] text-[11px] font-medium">
                        {selectedEmail.tag}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#5F6368] dark:text-[#8696a0] mt-1.5">
                      <span className="font-semibold text-[#1F1F1F] dark:text-[#e9edef]">{selectedEmail.from}</span> • <span className="font-numeric">{selectedEmail.date}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSummarizeEmail}
                      disabled={summarizingEmail}
                      className="px-3 py-1.5 rounded-full bg-[#EAF1FB] hover:bg-[#D3E3FD] text-[#0B57D0] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {summarizingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>AI Summarize</span>
                    </button>
                  </div>
                </div>

                {/* Real text/html Email Sandboxed Renderer */}
                <div className="rounded-xl overflow-hidden border border-[#E0E0E0]/60 bg-white">
                  <iframe
                    key={selectedEmail.id}
                    title={selectedEmail.subject}
                    sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                    srcDoc={buildSandboxedEmailDocument({
                      html: selectedEmail.htmlBody,
                      text: selectedEmail.body,
                    })}
                    onLoad={(e) => {
                      try {
                        const doc = e.currentTarget?.contentDocument;
                        const nextH = doc?.documentElement?.scrollHeight || doc?.body?.scrollHeight || 280;
                        setIframeHeight(Math.max(240, Math.min(nextH + 24, 1600)));
                      } catch {}
                    }}
                    style={{ height: `${iframeHeight}px` }}
                    className="w-full border-0 bg-white block"
                  />
                </div>

                {/* Gmail Signature Reply / Forward Pill Buttons + Nexo Chat Forwarder */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyOpen(true);
                        setReplyError('');
                      }}
                      className="px-5 py-2 rounded-full border border-[#747775]/50 hover:bg-[#F2F6FC] dark:hover:bg-[#202c33] text-[#444746] dark:text-[#e9edef] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Reply className="w-4 h-4" />
                      <span>Reply</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openForwardModalForEmail(selectedEmail)}
                      className="px-5 py-2 rounded-full border border-[#747775]/50 hover:bg-[#F2F6FC] dark:hover:bg-[#202c33] text-[#444746] dark:text-[#e9edef] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Forward className="w-4 h-4" />
                      <span>Forward</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDraftAIReply}
                      className="px-4 py-2 rounded-full bg-[#C2E7FF] hover:bg-[#b2dcf9] text-[#001D35] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Draft Reply</span>
                    </button>
                  </div>

                  {/* Compact Forward to Nexo Chat Selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={targetChatId}
                      onChange={(e) => setTargetChatId(e.target.value)}
                      className="px-3 py-1.5 rounded-full bg-[#F6F8FC] dark:bg-[#202c33] text-[12px] font-medium text-[#1F1F1F] dark:text-white border border-[#E0E0E0] dark:border-[#222e35] max-w-[175px]"
                    >
                      {chats.map((c) => (
                        <option key={c.id} value={c.id}>
                          Target: {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleForwardEmailToChat}
                      className="px-3.5 py-1.5 rounded-full bg-[#EAF1FB] hover:bg-[#D3E3FD] text-[#0B57D0] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Forward to Nexo Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleForwardToVault}
                      className="px-3 py-1.5 rounded-full bg-[#F6F8FC] dark:bg-[#202c33] hover:bg-[#E8EAED] text-[#444746] dark:text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-[#0B57D0]" />
                      <span>Save Note</span>
                    </button>
                  </div>
                </div>

                {/* AI Summary Result */}
                {emailSummary && (
                  <div className="p-4 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35] space-y-1.5 animate-fadeIn">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00a884]">
                      Nexo AI Placement Summary
                    </span>
                    <div className="text-[13.5px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-wrap leading-relaxed select-text cursor-text">
                      {emailSummary}
                    </div>
                  </div>
                )}

                {/* Draft Reply Composer */}
                {replyOpen && (
                  <form onSubmit={handleSendReply} className="p-4 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold text-[#111b21] dark:text-white">
                        Draft Reply ({isSignedIn ? 'Gmail API Ready' : 'Google Sign-In Required'})
                      </span>
                      {draftingReply && <Loader2 className="w-4 h-4 animate-spin text-[#0055ff]" />}
                    </div>

                    {!isSignedIn && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-800 dark:text-amber-300">
                        <span>Click "Continue with Google" to send directly, or use Default Mail App.</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleContinueWithGoogle}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111b21] text-[#111b21] dark:text-white font-semibold border border-black/10 flex items-center gap-1.5 cursor-pointer"
                          >
                            <GoogleGIcon />
                            <span>Continue with Google</span>
                          </button>
                          <a
                            href={buildMailtoHref(
                              selectedEmail.from.match(/<([^>]+)>/)?.[1] || selectedEmail.from,
                              `Re: ${selectedEmail.subject}`,
                              replyText
                            )}
                            className="px-2.5 py-1 rounded-lg bg-[#0055ff] text-white font-semibold"
                          >
                            Default Mail App
                          </a>
                        </div>
                      </div>
                    )}

                    {replyError && (
                      <div className="text-[12px] text-rose-600 dark:text-rose-400 font-medium">{replyError}</div>
                    )}

                    <textarea
                      rows={4}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write your reply..."
                      className="w-full p-3 rounded-xl bg-white dark:bg-[#111b21] text-[13.5px] text-[#111b21] dark:text-white border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0055ff]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyOpen(false)}
                        className="px-3 py-1.5 rounded-lg text-[12.5px] text-[#667781] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!isSignedIn || sendingReply}
                        className="px-4 py-1.5 rounded-lg bg-[#00a884] disabled:opacity-50 text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {sendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Send via Gmail</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111b21] rounded-2xl p-12 border border-[#E0E0E0]/80 dark:border-white/10 text-center text-[13.5px] text-[#5F6368] dark:text-[#8696a0]">
                Select an email from your Gmail thread list to read it here.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Dedicated Google Meet Scheduler + Instant Meet + AI MoM Generator */
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Meeting Scheduler & Google Meet Schedule */}
            <div className="lg:col-span-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15.5px] font-bold text-[#111b21] dark:text-white flex items-center gap-2">
                  <Calendar className="w-4.5 h-4.5 text-[#0055ff]" />
                  <span>Google Meet Scheduler</span>
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInstantMeetWorkspace}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Create Instant Meet</span>
                  </button>
                  <select
                    value={targetChatId}
                    onChange={(e) => setTargetChatId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#202c33] text-[12px] font-semibold text-[#111b21] dark:text-white border border-black/10 dark:border-white/10 max-w-[155px]"
                  >
                    {chats.map((c) => (
                      <option key={c.id} value={c.id}>
                        To: {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Schedule New Google Meet Form */}
              <form
                onSubmit={handleCreateScheduleMeet}
                className="p-4 rounded-2xl bg-white dark:bg-[#111b21] border border-black/5 dark:border-white/10 shadow-sm space-y-2.5"
              >
                <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] block">
                  Schedule / Create Google Meet
                </span>
                <input
                  type="text"
                  required
                  value={newMeetTitle}
                  onChange={(e) => setNewMeetTitle(e.target.value)}
                  placeholder="Meeting title (e.g. Resume & Graph Mock Round)"
                  className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0055ff]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-semibold text-[#667781] dark:text-[#8696a0] px-1">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      aria-label="Meeting date"
                      value={newMeetDate}
                      onChange={(e) => setNewMeetDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0055ff] font-numeric"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-semibold text-[#667781] dark:text-[#8696a0] px-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      required
                      aria-label="Start time"
                      value={newMeetTime}
                      onChange={(e) => setNewMeetTime(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0055ff] font-numeric"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10.5px] font-semibold text-[#667781] dark:text-[#8696a0] px-1">
                      Duration
                    </label>
                    <select
                      aria-label="Duration"
                      value={newMeetDuration}
                      onChange={(e) => setNewMeetDuration(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0055ff]"
                    >
                      <option value="30">30 mins</option>
                      <option value="45">45 mins</option>
                      <option value="60">1 hour</option>
                      <option value="120">2 hours</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <select
                    value={newMeetType}
                    onChange={(e) => setNewMeetType(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-white"
                  >
                    <option value="Mock Interview">Mock Interview</option>
                    <option value="Pre-Placement Talk">Pre-Placement Talk</option>
                    <option value="Group Study">Group Study</option>
                  </select>
                  <button
                    type="submit"
                    disabled={schedulingMeet}
                    className="px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-60 text-white text-[12.5px] font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    {schedulingMeet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                    <span>{schedulingMeet ? 'Creating...' : 'Create'}</span>
                  </button>
                </div>
              </form>

              {activeMeeting ? (
                <div
                  key={activeMeeting.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#00a884]/15 text-[#00a884] text-[11px] font-bold">
                      {activeMeeting.type}
                    </span>
                    <span className="font-numeric text-[12px] font-medium text-[#667781] dark:text-[#8696a0]">
                      {activeMeeting.time}
                    </span>
                  </div>

                  <h4 className="text-[15px] font-bold text-[#111b21] dark:text-[#e9edef] select-text cursor-text">
                    {activeMeeting.title}
                  </h4>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] select-text cursor-text">
                    With <strong className="text-[#111b21] dark:text-[#e9edef]">{activeMeeting.targetChatName || 'Study Peer'}</strong> • {activeMeeting.host}
                  </p>

                  {/* Visible Google Meet URL + Copy Link button */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35]">
                    <span className="text-[12px] font-mono text-[#00a884] truncate select-text cursor-text">
                      {sanitizeMeetUrl(activeMeeting.meetUrl)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const cleanUrl = sanitizeMeetUrl(activeMeeting.meetUrl);
                        navigator.clipboard?.writeText(cleanUrl);
                        setCopiedMeetUrl(true);
                        setTimeout(() => setCopiedMeetUrl(false), 2000);
                        onShowToast?.('Meet link copied to clipboard!');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] text-[11.5px] font-semibold text-[#111b21] dark:text-[#e9edef] hover:text-[#00a884] flex items-center gap-1 flex-shrink-0 cursor-pointer"
                    >
                      {copiedMeetUrl ? <Check className="w-3.5 h-3.5 text-[#00a884]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedMeetUrl ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const cleanUrl = sanitizeMeetUrl(activeMeeting.meetUrl);
                        if (cleanUrl === 'https://meet.google.com/') {
                          if (!googleToken) {
                            onShowToast?.('Please click "Continue with Google" first to generate a Meet room.');
                            return;
                          }
                          try {
                            const { meetingUri } = await createGoogleMeetSpace({ accessToken: googleToken });
                            await persistActiveMeeting({ ...activeMeeting, meetUrl: meetingUri });
                            window.open(meetingUri, '_blank', 'noopener,noreferrer');
                          } catch (err) {
                            onShowToast?.(`${err?.message || 'Meet error'} — Please click "Continue with Google" again.`);
                          }
                          return;
                        }
                        window.open(cleanUrl, '_blank', 'noopener,noreferrer');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Join Google Meet</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenOrSyncCalendar}
                      disabled={syncingCalendar}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0055ff]/10 hover:bg-[#0055ff]/20 text-[#0055ff] dark:text-[#60a5fa] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {syncingCalendar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                      <span>{activeMeeting.calendarHtmlLink ? 'View in Calendar' : 'Add to Google Calendar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSendMessageToChat?.(activeMeeting.targetChatId || targetChatId, {
                          text: `📹 **Google Meet Invite: ${activeMeeting.title}**\n🕒 ${activeMeeting.time}\n🔗 Join Link: ${activeMeeting.meetUrl}`,
                        });
                        onShowToast?.('Meet link shared in chat!');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-slate-200 dark:hover:bg-[#2a3942] text-[#111b21] dark:text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#00a884]" />
                      <span>Share Meet Link in Chat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        persistActiveMeeting(null);
                        onShowToast?.('Scheduled meeting cleared.');
                      }}
                      className="ml-auto px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[12px] font-semibold cursor-pointer"
                    >
                      Clear / Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-white dark:bg-[#111b21] border border-dashed border-[#e9edef] dark:border-[#222e35] text-center text-[13px] text-[#667781] dark:text-[#8696a0]">
                  No active meeting scheduled. Fill the form above to schedule a Google Meet — it will stay saved across tabs and reloads.
                </div>
              )}
            </div>

            {/* Right: AI Minutes of Meeting (MoM) Generator */}
            <div className="lg:col-span-6">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#00a884]/15 text-[#00a884]">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-[#111b21] dark:text-[#e9edef]">
                      AI Minutes of Meeting (MoM) Generator
                    </h3>
                    <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">
                      Generates Title, Date, Attendees, Discussion Points, Decisions & Deadlines
                    </p>
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={momInput}
                  onChange={(e) => setMomInput(e.target.value)}
                  placeholder="Paste meeting discussion notes or call transcript..."
                  className="w-full p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] text-[#111b21] dark:text-[#e9edef] border border-[#e9edef] dark:border-[#222e35] focus:border-[#00a884] focus:outline-none select-text cursor-text"
                />

                <button
                  type="button"
                  onClick={handleGenerateMoM}
                  disabled={generatingMom || !momInput.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {generatingMom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Generate Structured MoM</span>
                </button>

                {momOutput && (
                  <div className="p-4 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35] space-y-3 animate-fadeIn">
                    <div className="text-[13.5px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto select-text cursor-text">
                      {momOutput}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-black/5 dark:border-white/10">
                      <button
                        type="button"
                        onClick={handlePostMoMToChat}
                        className="px-3.5 py-1.5 rounded-xl bg-[#00a884] text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post MoM to Group Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportMoMToSlides}
                        disabled={exportingSlides}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {exportingSlides ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Presentation className="w-3.5 h-3.5" />}
                        <span>Export to Google Slides</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveToVault?.(momOutput, '#Important');
                          onShowToast?.('MoM saved!');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#111b21] text-[#0055ff] dark:text-sky-400 text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save MoM Note</span>
                      </button>
                    </div>
                    {exportedSlidesUrl && (
                      <a
                        href={exportedSlidesUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-amber-600 dark:text-amber-400 hover:underline pt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Exported Google Slides Deck</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authentic Docked Google Gmail "New Message" Compose Window */}
      <GmailComposeWindow
        isOpen={composeOpen}
        isSignedIn={isSignedIn}
        googleUser={googleUser}
        authLoading={authLoading}
        onSignIn={handleContinueWithGoogle}
        initialTo={composeTo}
        initialSubject={composeSubject}
        initialText={composeBody}
        sending={sendingCompose}
        error={composeError}
        onClose={() => setComposeOpen(false)}
        onSend={handleSendComposeEmail}
        onScheduleToast={(msg) => onShowToast?.(msg)}
      />
    </div>
  );
}
