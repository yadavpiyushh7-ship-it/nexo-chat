import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Video,
  Phone,
  Keyboard,
  Plus,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  FileText,
  Calendar,
  Sparkles,
  Shield,
  X,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Send,
  Search,
  Clock,
  Link2,
  Presentation,
  BookOpen,
  Mic,
  MicOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import { NewGoogleMeetIcon } from './WhatsAppIcons';
import {
  createGoogleMeetSpace,
  createGoogleCalendarEvent,
  buildGoogleCalendarTemplateUrl,
  sanitizeMeetUrl,
  fetchGoogleContacts,
  exportPresentationToGoogleSlides,
  exportMomToGoogleDocs,
  exportTrackerToGoogleSheets,
  downloadSpreadsheetCsvFallback,
} from '../lib/googleApis';
import { requestAI } from '../lib/aiClient';
import { computeScheduleRange, getNextUpcomingSlot } from '../utils/dateFormatters';
import { downloadCaldavIcs } from '../utils/mapsAndCaldav';

const MEET_LIST_STORAGE_KEY = 'nexo_meet_list_v1';

function toLocalDateStr(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, offset) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + offset);
  return toLocalDateStr(dt);
}

function formatDayHeading(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatDayPill(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    dayNum: dt.getDate(),
  };
}

function MeetingsEmptyIllustration() {
  return (
    <svg
      viewBox="0 0 260 150"
      className="w-56 h-32 mx-auto select-none"
      fill="none"
      aria-hidden="true"
    >
      {/* Background circular glow */}
      <circle cx="130" cy="76" r="58" fill="#E8F0FE" />
      {/* Video call frame */}
      <rect x="64" y="34" width="132" height="84" rx="14" fill="#FFFFFF" stroke="#A8C7FA" strokeWidth="2.5" />
      {/* Top window bar dots */}
      <circle cx="80" cy="46" r="3" fill="#EA4335" />
      <circle cx="91" cy="46" r="3" fill="#FBBC04" />
      <circle cx="102" cy="46" r="3" fill="#34A853" />
      {/* Left participant silhouette */}
      <rect x="78" y="58" width="46" height="44" rx="8" fill="#D3E3FD" />
      <circle cx="101" cy="74" r="9" fill="#4285F4" />
      <path d="M86 98c0-7.5 6.7-12 15-12s15 4.5 15 12" fill="#4285F4" />
      {/* Right participant silhouette */}
      <rect x="134" y="58" width="48" height="44" rx="8" fill="#E6F4EA" />
      <circle cx="158" cy="74" r="9" fill="#34A853" />
      <path d="M143 98c0-7.5 6.7-12 15-12s15 4.5 15 12" fill="#34A853" />
      {/* Floating green camera pill */}
      <rect x="164" y="20" width="44" height="28" rx="9" fill="#C4EED0" stroke="#1E8E3E" strokeWidth="2" />
      <path d="M177 29h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zm13 3.5l6-3.5v10l-6-3.5v-3z" fill="#1E8E3E" />
      {/* Sparkle stars */}
      <path d="M46 42l2.5 5.5L54 50l-5.5 2.5L46 58l-2.5-5.5L38 50l5.5-2.5L46 42z" fill="#FBBC04" />
      <circle cx="212" cy="108" r="5" fill="#A8C7FA" />
    </svg>
  );
}

function CallsIllustration() {
  return (
    <svg
      viewBox="0 0 280 155"
      className="w-60 h-36 mx-auto select-none"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="140" cy="78" r="60" fill="#EEF3FC" />
      {/* Connection arc */}
      <path
        d="M84 64 C112 32, 168 32, 196 64"
        stroke="#0B57D0"
        strokeWidth="2.5"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      {/* Left contact card */}
      <rect x="46" y="54" width="68" height="72" rx="14" fill="#FFFFFF" stroke="#C2E7FF" strokeWidth="2.5" />
      <circle cx="80" cy="78" r="13" fill="#C2E7FF" />
      <circle cx="80" cy="74" r="5.5" fill="#0B57D0" />
      <path d="M68 90c0-5 5.4-8 12-8s12 3 12 8" fill="#0B57D0" />
      <rect x="62" y="102" width="36" height="6" rx="3" fill="#D3E3FD" />
      <rect x="68" y="112" width="24" height="4" rx="2" fill="#E8EAED" />
      {/* Right contact card */}
      <rect x="166" y="54" width="68" height="72" rx="14" fill="#FFFFFF" stroke="#C4EED0" strokeWidth="2.5" />
      <circle cx="200" cy="78" r="13" fill="#C4EED0" />
      <circle cx="200" cy="74" r="5.5" fill="#1E8E3E" />
      <path d="M188 90c0-5 5.4-8 12-8s12 3 12 8" fill="#1E8E3E" />
      <rect x="182" y="102" width="36" height="6" rx="3" fill="#C4EED0" />
      <rect x="188" y="112" width="24" height="4" rx="2" fill="#E8EAED" />
      {/* Center badge */}
      <circle cx="140" cy="48" r="14" fill="#0B57D0" />
      <path
        d="M135.5 43.8c.4-.4 1-.4 1.4 0l1.6 1.6c.4.4.4 1 0 1.4l-.8.8a6.8 6.8 0 0 0 3.7 3.7l.8-.8c.4-.4 1-.4 1.4 0l1.6 1.6c.4.4.4 1 0 1.4l-1 .9c-.7.7-1.7.9-2.6.5-2.8-1.2-5.1-3.5-6.3-6.3-.4-.9-.2-1.9.5-2.6l.7-.2z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export default function GoogleMeetWorkspace({
  chats = [],
  currentUser,
  googleAuth,
  registeredUsers = [],
  momSettings = {},
  callHistory = [],
  onAddCallHistory,
  onPostMessageToChat,
  onAddNote,
  onStartCall,
  onShowToast,
}) {
  const [railTab, setRailTab] = useState('meetings'); // 'meetings' | 'calls'
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const newMenuRef = useRef(null);

  const todayStr = useMemo(() => toLocalDateStr(new Date()), []);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [dayStripOffset, setDayStripOffset] = useState(1); // start strip from tomorrow by default like Meet

  const [meetings, setMeetings] = useState(() => {
    try {
      const saved = localStorage.getItem(MEET_LIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modals & Interactive States
  const [laterLinkModal, setLaterLinkModal] = useState(null); // { meetUrl, code, title }
  const [copiedId, setCopiedId] = useState(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState(() => {
    const slot = getNextUpcomingSlot();
    return {
      title: '',
      date: slot.date || todayStr,
      time: slot.time || '10:00',
      durationMins: 45,
      description: '',
      attendees: '',
    };
  });
  const [isCreatingMeet, setIsCreatingMeet] = useState(false);
  const [shareChatMenuForId, setShareChatMenuForId] = useState(null);
  const [calendarSyncingId, setCalendarSyncingId] = useState(null);
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);

  // In-person notes & Gemini AI MoM Studio Modal
  const [momModalOpen, setMomModalOpen] = useState(false);
  const [momTitle, setMomTitle] = useState('Weekly Project Sync — Minutes of Meeting');
  const [momNotesInput, setMomNotesInput] = useState('');
  const [momOutput, setMomOutput] = useState('');
  const [momGenerating, setMomGenerating] = useState(false);
  const [momExportingDocs, setMomExportingDocs] = useState(false);
  const [momExportingSlides, setMomExportingSlides] = useState(false);
  const [momExportingSheets, setMomExportingSheets] = useState(false);
  const [momExportUrls, setMomExportUrls] = useState({ docsUrl: '', slidesUrl: '', sheetsUrl: '' });
  const [momChatTargetId, setMomChatTargetId] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef(null);

  // Calls Tab state
  const [callsQuery, setCallsQuery] = useState('');
  const [callsDropdownOpen, setCallsDropdownOpen] = useState(false);
  const [googleContacts, setGoogleContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [selectedContact, setSelectedContact] = useState(null);
  const callsSearchBoxRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(MEET_LIST_STORAGE_KEY, JSON.stringify(meetings));
    } catch {
      // ignore storage quota errors
    }
  }, [meetings]);

  useEffect(() => {
    if (!newMenuOpen) return;
    const handleOutside = (e) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target)) {
        setNewMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [newMenuOpen]);

  useEffect(() => {
    if (!callsDropdownOpen) return;
    const handleOutside = (e) => {
      if (callsSearchBoxRef.current && !callsSearchBoxRef.current.contains(e.target)) {
        setCallsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [callsDropdownOpen]);

  // Load Google Contacts automatically when switching to Calls tab if Google Auth is connected
  useEffect(() => {
    if (railTab !== 'calls') return;
    if (!googleAuth?.isConnected || !googleAuth?.accessToken) return;
    if (googleContacts.length > 0 || loadingContacts) return;
    setLoadingContacts(true);
    fetchGoogleContacts(googleAuth.accessToken)
      .then((list) => {
        if (Array.isArray(list)) setGoogleContacts(list);
      })
      .catch(() => {})
      .finally(() => setLoadingContacts(false));
  }, [railTab, googleAuth?.isConnected, googleAuth?.accessToken]);

  const notify = (msg, type = 'success') => {
    if (typeof onShowToast === 'function') {
      onShowToast(msg, type);
    }
  };

  const handleCopyText = async (text, badgeId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(badgeId);
      setTimeout(() => setCopiedId(null), 2000);
      notify('Link copied to clipboard');
    } catch {
      notify('Could not copy link', 'error');
    }
  };

  const recordMeetActivity = (title, meetUrl, mode = 'meet') => {
    if (typeof onAddCallHistory === 'function') {
      onAddCallHistory({
        id: `call-${Date.now()}`,
        title,
        meetUrl,
        mode,
        timestamp: new Date().toISOString(),
      });
    }
  };

  // Join by code or URL
  const handleJoinByCode = (e) => {
    e?.preventDefault();
    const raw = joinCodeInput.trim();
    if (!raw) return;

    let targetUrl = '';
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      targetUrl = sanitizeMeetUrl(raw) || raw;
    } else if (raw.includes('meet.google.com/')) {
      targetUrl = sanitizeMeetUrl(`https://${raw}`) || `https://${raw}`;
    } else {
      const cleaned = raw.replace(/[^a-zA-Z0-9-]/g, '');
      targetUrl = `https://meet.google.com/${cleaned}`;
    }

    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    recordMeetActivity(`Joined ${raw}`, targetUrl, 'join');
    setJoinCodeInput('');
  };

  // Menu Item 1: Create a meeting for later
  const handleCreateForLater = async () => {
    setNewMenuOpen(false);
    if (!googleAuth?.isConnected || !googleAuth?.accessToken) {
      setLaterLinkModal({
        meetUrl: 'https://meet.google.com/',
        code: '',
        title: 'Google Meet Room',
        needsGoogleAuth: true,
      });
      notify('Connect Google in top-right to mint a unique Meet code', 'info');
      return;
    }
    setIsCreatingMeet(true);
    try {
      const space = await createGoogleMeetSpace({
        accessToken: googleAuth.accessToken,
      });
      const meetUrl = sanitizeMeetUrl(space.meetUrl || space.meetingUri || 'https://meet.google.com/');
      const code = space.meetingCode || meetUrl.replace('https://meet.google.com/', '');
      const newEntry = {
        id: `meet-${Date.now()}`,
        title: code ? `Google Meet (${code})` : 'Google Meet Room',
        date: selectedDateStr,
        time: new Date().toTimeString().slice(0, 5),
        durationMins: 45,
        meetUrl,
        meetingCode: code,
        description: 'Created for later via Nexo Google Meet',
        source: 'meet_v2',
        createdAt: new Date().toISOString(),
      };
      setMeetings((prev) => [newEntry, ...prev]);
      setLaterLinkModal({ meetUrl, code, title: newEntry.title, needsGoogleAuth: false });
      recordMeetActivity(newEntry.title, meetUrl, 'scheduled');
    } catch (err) {
      setLaterLinkModal({
        meetUrl: 'https://meet.google.com/',
        code: '',
        title: 'Google Meet Room',
        needsGoogleAuth: true,
      });
      notify(err?.message || 'Sign in with Google to create a new Meet code', 'error');
    } finally {
      setIsCreatingMeet(false);
    }
  };

  // Menu Item 2: Start an instant meeting
  const handleStartInstantMeeting = async () => {
    setNewMenuOpen(false);
    if (!googleAuth?.isConnected || !googleAuth?.accessToken) {
      window.open('https://meet.google.com/', '_blank', 'noopener,noreferrer');
      notify('Opened Google Meet — connect Google account for instant API rooms', 'info');
      recordMeetActivity('Instant Meet', 'https://meet.google.com/', 'instant');
      return;
    }
    setIsCreatingMeet(true);
    try {
      const space = await createGoogleMeetSpace({
        accessToken: googleAuth.accessToken,
      });
      const meetUrl = sanitizeMeetUrl(space.meetUrl || space.meetingUri || 'https://meet.google.com/');
      const code = space.meetingCode || meetUrl.replace('https://meet.google.com/', '');
      window.open(meetUrl, '_blank', 'noopener,noreferrer');
      recordMeetActivity(code ? `Instant Meet (${code})` : 'Instant Meet', meetUrl, 'instant');
      notify('Instant Google Meet launched');
    } catch {
      window.open('https://meet.google.com/', '_blank', 'noopener,noreferrer');
      notify('Opened Google Meet lobby');
    } finally {
      setIsCreatingMeet(false);
    }
  };

  // Menu Item 3: Schedule in Google Calendar submit
  const handleSubmitSchedule = async (e) => {
    e.preventDefault();
    const title = scheduleForm.title.trim() || 'Nexo Google Meet Sync';
    const date = scheduleForm.date || selectedDateStr;
    const time = scheduleForm.time || '10:00';
    const durationMins = Number(scheduleForm.durationMins) || 45;

    setIsCreatingMeet(true);
    try {
      let meetUrl = 'https://meet.google.com/';
      let meetingCode = '';
      if (googleAuth?.isConnected && googleAuth?.accessToken) {
        try {
          const space = await createGoogleMeetSpace({
            accessToken: googleAuth.accessToken,
          });
          meetUrl = sanitizeMeetUrl(space.meetUrl || space.meetingUri || meetUrl);
          meetingCode = space.meetingCode || meetUrl.replace('https://meet.google.com/', '');
        } catch {
          // keep safe lobby fallback if Meet API fails
        }
      }
      const { startIso, endIso } = computeScheduleRange(date, time, durationMins);

      let calendarHtmlLink = '';
      if (googleAuth?.isConnected && googleAuth?.accessToken) {
        try {
          const calRes = await createGoogleCalendarEvent({
            accessToken: googleAuth.accessToken,
            summary: title,
            description: `${scheduleForm.description || 'Scheduled from Nexo Workspace'}\n\nGoogle Meet Link: ${meetUrl}`,
            location: meetUrl,
            startDateTime: startIso,
            endDateTime: endIso,
          });
          calendarHtmlLink = calRes?.htmlLink || '';
        } catch {
          calendarHtmlLink = buildGoogleCalendarTemplateUrl({
            title,
            details: `${scheduleForm.description || ''}\nJoin Google Meet: ${meetUrl}`,
            location: meetUrl,
            startDateTime: startIso,
            endDateTime: endIso,
          });
        }
      } else {
        calendarHtmlLink = buildGoogleCalendarTemplateUrl({
          title,
          details: `${scheduleForm.description || ''}\nJoin Google Meet: ${meetUrl}`,
          location: meetUrl,
          startDateTime: startIso,
          endDateTime: endIso,
        });
      }

      const newMeeting = {
        id: `meet-${Date.now()}`,
        title,
        date,
        time,
        durationMins,
        meetUrl,
        meetingCode,
        description: scheduleForm.description.trim(),
        attendees: scheduleForm.attendees.trim(),
        calendarHtmlLink,
        calendarSynced: Boolean(googleAuth?.isConnected && calendarHtmlLink),
        createdAt: new Date().toISOString(),
      };

      setMeetings((prev) => [newMeeting, ...prev]);
      setSelectedDateStr(date);
      setScheduleModalOpen(false);
      setScheduleForm((prev) => ({ ...prev, title: '', description: '', attendees: '' }));
      recordMeetActivity(title, meetUrl, 'calendar');
      notify(
        googleAuth?.isConnected
          ? 'Meeting & Google Calendar event created!'
          : 'Meeting scheduled! Add it to Google Calendar or export .ics.'
      );
    } finally {
      setIsCreatingMeet(false);
    }
  };

  const handleSyncSingleCalendar = async (meeting) => {
    setCalendarSyncingId(meeting.id);
    try {
      const { startIso, endIso } = computeScheduleRange(
        meeting.date || todayStr,
        meeting.time || '10:00',
        meeting.durationMins || 45
      );

      if (googleAuth?.isConnected && googleAuth?.accessToken) {
        const res = await createGoogleCalendarEvent({
          accessToken: googleAuth.accessToken,
          summary: meeting.title,
          description: `${meeting.description || ''}\nGoogle Meet: ${meeting.meetUrl}`,
          location: meeting.meetUrl,
          startDateTime: startIso,
          endDateTime: endIso,
        });
        const htmlLink = res?.htmlLink;
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === meeting.id ? { ...m, calendarHtmlLink: htmlLink, calendarSynced: true } : m
          )
        );
        if (htmlLink) window.open(htmlLink, '_blank', 'noopener,noreferrer');
        notify('Synced to Google Calendar');
      } else {
        const tmpl = buildGoogleCalendarTemplateUrl({
          title: meeting.title,
          details: `${meeting.description || ''}\nJoin Google Meet: ${meeting.meetUrl}`,
          location: meeting.meetUrl,
          startDateTime: startIso,
          endDateTime: endIso,
        });
        window.open(tmpl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      notify('Opened Google Calendar fallback', 'info');
    } finally {
      setCalendarSyncingId(null);
    }
  };

  const handleDeleteMeeting = (id) => {
    setMeetings((prev) => prev.filter((m) => m.id !== id));
    notify('Meeting removed');
  };

  const handleShareMeetingInChat = (meeting, chatId) => {
    if (!chatId || typeof onPostMessageToChat !== 'function') return;
    const text = `📹 **Google Meet Invite: ${meeting.title}**\n🗓 ${meeting.date} at ${meeting.time}\n🔗 Join: ${meeting.meetUrl}`;
    onPostMessageToChat(chatId, text);
    setShareChatMenuForId(null);
    notify('Meeting invite sent to chat');
  };

  // In-person Notes Dictation & Gemini MoM Studio
  const toggleLiveDictation = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify('Live speech dictation requires Chrome or Edge', 'error');
      return;
    }

    if (isDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsDictating(false);
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) {
          chunk += `${event.results[i][0].transcript.trim()} `;
        }
      }
      if (chunk) {
        setMomNotesInput((prev) => (prev ? `${prev.trimEnd()}\n${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);
    recognitionRef.current = rec;
    rec.start();
    setIsDictating(true);
  };

  const handleGenerateMom = async () => {
    const input = momNotesInput.trim();
    if (!input) {
      notify('Enter or dictate meeting notes first', 'error');
      return;
    }
    setMomGenerating(true);
    try {
      const prompt = `Meeting Title: ${momTitle || 'Team Meeting'}\n\nTranscript / In-person notes:\n${input}`;
      const res = await requestAI({ mode: 'mom', text: prompt });
      const formatted = typeof res === 'string' ? res : res?.text || res?.summary || '';
      if (!formatted) throw new Error('Empty MoM response');
      setMomOutput(formatted);
      notify('Minutes of Meeting generated with Gemini');
    } catch (err) {
      notify(err?.message || 'Failed to generate AI MoM', 'error');
    } finally {
      setMomGenerating(false);
    }
  };

  const handleExportToDocs = async () => {
    const body = (momOutput || momNotesInput).trim();
    if (!body) {
      notify('Generate or write notes before exporting', 'error');
      return;
    }
    if (!googleAuth?.isConnected || !googleAuth?.accessToken) {
      notify('Connect your Google account in the top-right to export to Google Docs', 'error');
      return;
    }
    setMomExportingDocs(true);
    try {
      const { url } = await exportMomToGoogleDocs({
        accessToken: googleAuth.accessToken,
        title: momTitle || 'Meeting Notes & MoM',
        bodyText: body,
      });
      setMomExportUrls((prev) => ({ ...prev, docsUrl: url }));
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      notify('Exported to Google Docs!');
    } catch (err) {
      notify(err?.message || 'Google Docs export failed', 'error');
    } finally {
      setMomExportingDocs(false);
    }
  };

  const handleExportToSlides = async () => {
    const body = (momOutput || momNotesInput).trim();
    if (!body) {
      notify('Generate or write notes before exporting', 'error');
      return;
    }
    if (!googleAuth?.isConnected || !googleAuth?.accessToken) {
      notify('Connect your Google account in the top-right to export to Google Slides', 'error');
      return;
    }
    setMomExportingSlides(true);
    try {
      const { url } = await exportPresentationToGoogleSlides({
        accessToken: googleAuth.accessToken,
        title: momTitle || 'Meeting Summary Deck',
        bodyText: body,
      });
      setMomExportUrls((prev) => ({ ...prev, slidesUrl: url }));
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      notify('Exported to Google Slides!');
    } catch (err) {
      notify(err?.message || 'Google Slides export failed', 'error');
    } finally {
      setMomExportingSlides(false);
    }
  };

  const handleExportMomToSheets = async () => {
    const body = (momOutput || momNotesInput).trim();
    if (!body) {
      notify('Generate or write meeting notes before exporting action items', 'error');
      return;
    }
    const topic = momTitle || 'Team Meeting Action Items';
    const rawLines = body
      .split('\n')
      .map((l) => l.replace(/^[-*•\d.)\s]+/, '').replace(/\*\*/g, '').trim())
      .filter((l) => l.length > 4 && !l.startsWith('###'));

    const actionLines = rawLines.length > 0 ? rawLines.slice(0, 25) : [body];
    const rows = [
      ['Action Item', 'Owner', 'Deadline', 'Meeting Topic', 'Status'],
      ...actionLines.map((line) => {
        const ownerMatch = line.match(/@[a-zA-Z0-9_]+|Piyush|Placement Coordinator|Study Squad/i);
        const deadlineMatch = line.match(/(?:by|before|on)\s+([A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?|Friday[^,.\n]*|Saturday[^,.\n]*|Monday[^,.\n]*|Today|Tomorrow)/i);
        return [
          line,
          ownerMatch ? ownerMatch[0] : currentUser?.name || 'Team',
          deadlineMatch ? deadlineMatch[1] : 'Upcoming Sprint',
          topic,
          'Pending',
        ];
      }),
    ];
    const sheetTitle = 'Nexo Meeting Action Items & MoM';

    let activeToken = googleAuth?.isConnected ? googleAuth.accessToken : '';
    if (!activeToken && typeof googleAuth?.connect === 'function') {
      const res = await googleAuth.connect();
      if (res?.ok && res?.token) activeToken = res.token;
    }

    if (!activeToken) {
      const fileName = downloadSpreadsheetCsvFallback({ title: sheetTitle, rows });
      notify(`Downloaded CSV (${fileName}) — sign in with Google to sync directly to Google Sheets`);
      return;
    }

    setMomExportingSheets(true);
    try {
      const { url } = await exportTrackerToGoogleSheets({
        accessToken: activeToken,
        title: sheetTitle,
        rows,
      });
      setMomExportUrls((prev) => ({ ...prev, sheetsUrl: url }));
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      notify('Exported Meeting Action Items to Google Sheets!');
    } catch (err) {
      const fileName = downloadSpreadsheetCsvFallback({ title: sheetTitle, rows });
      notify(`${err?.message || 'Google Sheets sync skipped'} — Downloaded CSV fallback (${fileName})`);
    } finally {
      setMomExportingSheets(false);
    }
  };

  const handleSendMomToChat = () => {
    const body = (momOutput || momNotesInput).trim();
    const targetId = momChatTargetId || chats.find((c) => !c.isSelf)?.id;
    if (!body || !targetId || typeof onPostMessageToChat !== 'function') {
      notify('Select a chat to share notes', 'error');
      return;
    }
    onPostMessageToChat(targetId, `📝 **${momTitle || 'Minutes of Meeting'}**\n\n${body}`);
    notify('Minutes of Meeting posted to Nexo Chat');
  };

  const handleSaveMomToNotes = () => {
    const body = (momOutput || momNotesInput).trim();
    if (!body) return;
    if (typeof onAddNote === 'function') {
      onAddNote({ title: momTitle || 'Meeting MoM', content: body, tag: '#Important' });
      notify('Saved to Nexo Notes');
    } else {
      handleCopyText(body, 'mom-copy');
    }
  };

  // Filtered meetings for active date
  const dayStripDates = useMemo(() => {
    return Array.from({ length: 4 }, (_, i) => addDays(todayStr, dayStripOffset + i));
  }, [todayStr, dayStripOffset]);

  const meetingsForSelectedDate = useMemo(() => {
    return meetings.filter((m) => (m.date || todayStr) === selectedDateStr);
  }, [meetings, selectedDateStr, todayStr]);

  // Calls Tab: merge Google Contacts, registered Nexo users, and 1:1 chats
  const mergedContacts = useMemo(() => {
    const map = new Map();
    const addEntry = (item) => {
      const key = (
        item.email ||
        item.username ||
        item.id ||
        item.name ||
        ''
      )
        .toString()
        .toLowerCase()
        .trim();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, item);
      } else {
        const existing = map.get(key);
        map.set(key, {
          ...existing,
          ...item,
          photo: existing.photo || item.photo,
          chatId: existing.chatId || item.chatId,
          source: existing.source.includes(item.source)
            ? existing.source
            : `${existing.source} · ${item.source}`,
        });
      }
    };

    (chats || [])
      .filter((c) => !c.isGroup && !c.isSelf)
      .forEach((c) => {
        addEntry({
          id: c.id,
          chatId: c.id,
          name: c.name || 'Nexo Contact',
          username: c.username || '',
          email: c.email || '',
          photo: c.avatar || '',
          source: 'Nexo Chat',
        });
      });

    (registeredUsers || [])
      .filter((u) => u.id !== currentUser?.id)
      .forEach((u) => {
        addEntry({
          id: u.id,
          userId: u.id,
          name: u.full_name || u.username || 'Nexo User',
          username: u.username || '',
          email: u.email || '',
          photo: u.avatar_url || '',
          source: 'Nexo User',
        });
      });

    (googleContacts || []).forEach((gc) => {
      addEntry({
        id: gc.id,
        name: gc.full_name || gc.email || 'Google Contact',
        username: gc.username || '',
        email: gc.email || '',
        photo: gc.photo || '',
        source: 'Google Contacts',
      });
    });

    return Array.from(map.values());
  }, [chats, registeredUsers, googleContacts, currentUser?.id]);

  const filteredContacts = useMemo(() => {
    const q = callsQuery.trim().toLowerCase();
    if (!q) return mergedContacts.slice(0, 8);
    return mergedContacts
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.username || '').toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [mergedContacts, callsQuery]);

  const startCallWithContact = async (contact, mode = 'video') => {
    setCallsDropdownOpen(false);
    if (!contact) return;

    if (contact.chatId && typeof onStartCall === 'function' && mode !== 'meet') {
      onStartCall({
        peerId: contact.userId || contact.chatId,
        peerName: contact.name,
        peerAvatar: contact.photo,
        callType: mode,
      });
      recordMeetActivity(`${mode === 'video' ? 'Video' : 'Audio'} call with ${contact.name}`, '', mode);
      return;
    }

    // Fallback or explicit 1:1 Google Meet
    try {
      let meetUrl = 'https://meet.google.com/';
      if (googleAuth?.isConnected && googleAuth?.accessToken) {
        const space = await createGoogleMeetSpace({
          accessToken: googleAuth.accessToken,
        });
        meetUrl = sanitizeMeetUrl(space.meetUrl || space.meetingUri || meetUrl);
      }
      window.open(meetUrl, '_blank', 'noopener,noreferrer');
      if (contact.chatId && typeof onPostMessageToChat === 'function') {
        onPostMessageToChat(
          contact.chatId,
          `📞 **1:1 Google Meet Call**\nJoin ${currentUser?.full_name || 'me'}: ${meetUrl}`
        );
      }
      recordMeetActivity(`1:1 Meet with ${contact.name}`, meetUrl, '1on1');
      notify(`Started 1:1 Google Meet with ${contact.name}`);
    } catch {
      window.open('https://meet.google.com/', '_blank', 'noopener,noreferrer');
    }
  };

  const handleCallsContinue = () => {
    if (selectedContact) {
      startCallWithContact(selectedContact, 'video');
      return;
    }
    const q = callsQuery.trim();
    if (!q) {
      setCallsDropdownOpen(true);
      return;
    }
    if (q.includes('meet.google.com') || /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(q)) {
      const url = q.startsWith('http') ? q : `https://meet.google.com/${q}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      recordMeetActivity(`Joined ${q}`, url, 'join');
      return;
    }
    if (filteredContacts.length > 0) {
      startCallWithContact(filteredContacts[0], 'video');
    } else {
      startCallWithContact({ name: q, email: q.includes('@') ? q : '' }, 'meet');
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden bg-[#FFFFFF] dark:bg-[#0b141a]">
      {/* Left Material 3 Meet Navigation Rail */}
      <aside className="w-full md:w-[210px] flex-shrink-0 border-b md:border-b-0 md:border-r border-[#E0E0E7] dark:border-[#222e35] bg-[#F8FAFD] dark:bg-[#111b21] px-3 py-2.5 md:py-4 flex md:flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setRailTab('meetings')}
          className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-[14px] transition-colors ${
            railTab === 'meetings'
              ? 'bg-[#C2E7FF] text-[#001D35] dark:bg-[#004A77] dark:text-[#C2E7FF] font-medium'
              : 'text-[#444746] dark:text-[#c4c7c5] hover:bg-[#E8EAED] dark:hover:bg-[#202c33]'
          }`}
        >
          <Calendar className="w-4 h-4 flex-shrink-0" />
          <span>Meetings</span>
        </button>

        <button
          type="button"
          onClick={() => setRailTab('calls')}
          className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-[14px] transition-colors ${
            railTab === 'calls'
              ? 'bg-[#C2E7FF] text-[#001D35] dark:bg-[#004A77] dark:text-[#C2E7FF] font-medium'
              : 'text-[#444746] dark:text-[#c4c7c5] hover:bg-[#E8EAED] dark:hover:bg-[#202c33]'
          }`}
        >
          <Phone className="w-4 h-4 flex-shrink-0" />
          <span>Calls</span>
        </button>

        {momSettings?.autoNotes && (
          <div className="hidden md:flex mt-auto items-center gap-2 px-3 py-2 rounded-xl bg-[#E8F0FE] dark:bg-[#004A77]/40 text-[#0B57D0] dark:text-[#A8C7FA] text-[11px]">
            <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Gemini Auto-Notes on</span>
          </div>
        )}
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
        {railTab === 'meetings' ? (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Hero Action & Code Bar */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3">
              <form
                onSubmit={handleJoinByCode}
                className="flex items-center gap-2 flex-1 min-w-[230px] max-w-[360px]"
              >
                <div className="flex items-center gap-2.5 flex-1 h-12 px-4 rounded-full border border-[#747775] dark:border-[#3b4a54] bg-white dark:bg-[#1f2c33] focus-within:border-[#0B57D0] focus-within:ring-2 focus-within:ring-[#0B57D0]/20 transition-all">
                  <Keyboard className="w-4 h-4 text-[#444746] dark:text-[#c4c7c5] flex-shrink-0" />
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Enter a code or link"
                    className="w-full bg-transparent text-[14px] text-[#1F1F1F] dark:text-white placeholder:text-[#444746]/80 dark:placeholder:text-[#8696a0] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!joinCodeInput.trim()}
                  className={`h-11 px-5 rounded-full text-[14px] font-medium transition-colors ${
                    joinCodeInput.trim()
                      ? 'bg-[#0B57D0] hover:bg-[#0842A0] text-white shadow-sm cursor-pointer'
                      : 'text-[#1F1F1F]/38 dark:text-white/30 cursor-not-allowed'
                  }`}
                >
                  Join
                </button>
              </form>

              {/* Green Material 3 "New" Dropdown */}
              <div className="relative" ref={newMenuRef}>
                <button
                  type="button"
                  disabled={isCreatingMeet}
                  onClick={() => setNewMenuOpen((prev) => !prev)}
                  className="h-12 px-5 rounded-full bg-[#C4EED0] hover:bg-[#B3E5C2] text-[#072711] text-[14px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors disabled:opacity-70"
                >
                  {isCreatingMeet ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>New</span>
                  <ChevronDown className="w-4 h-4" />
                </button>

                {newMenuOpen && (
                  <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-64 rounded-2xl bg-white dark:bg-[#202c33] border border-[#E0E0E7] dark:border-[#2a3942] shadow-xl py-2 z-30">
                    <button
                      type="button"
                      onClick={handleCreateForLater}
                      className="w-full px-4 py-3 text-left text-[14px] text-[#1F1F1F] dark:text-white hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center gap-3"
                    >
                      <Link2 className="w-4 h-4 text-[#444746] dark:text-[#c4c7c5]" />
                      <span>Create a meeting for later</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleStartInstantMeeting}
                      className="w-full px-4 py-3 text-left text-[14px] text-[#1F1F1F] dark:text-white hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center gap-3"
                    >
                      <Plus className="w-4 h-4 text-[#444746] dark:text-[#c4c7c5]" />
                      <span>Start an instant meeting</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewMenuOpen(false);
                        setScheduleModalOpen(true);
                      }}
                      className="w-full px-4 py-3 text-left text-[14px] text-[#1F1F1F] dark:text-white hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center gap-3"
                    >
                      <Calendar className="w-4 h-4 text-[#444746] dark:text-[#c4c7c5]" />
                      <span>Schedule in Google Calendar</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Light-blue Material 3 "In-person notes" Pill */}
              <button
                type="button"
                onClick={() => setMomModalOpen(true)}
                className="h-12 px-5 rounded-full bg-[#C2E7FF] hover:bg-[#A8D8FA] text-[#001D35] text-[14px] font-medium inline-flex items-center gap-2 transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>In-person notes</span>
              </button>
            </div>

            {/* Interactive Date Heading & Day Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5">
                <h2 className="text-[20px] font-normal text-[#1F1F1F] dark:text-white">
                  {formatDayHeading(selectedDateStr)}
                </h2>
                {selectedDateStr !== todayStr && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDateStr(todayStr);
                      setDayStripOffset(1);
                    }}
                    className="text-[12px] px-2.5 py-0.5 rounded-full bg-[#E8F0FE] text-[#0B57D0] hover:bg-[#D3E3FD] font-medium"
                  >
                    Today
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedDateStr(todayStr)}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-medium transition-colors ${
                    selectedDateStr === todayStr
                      ? 'bg-[#C2E7FF] text-[#001D35]'
                      : 'text-[#444746] dark:text-[#c4c7c5] hover:bg-[#F1F3F4] dark:hover:bg-[#202c33]'
                  }`}
                >
                  TODAY
                </button>
                {dayStripDates.map((dStr) => {
                  const { weekday, dayNum } = formatDayPill(dStr);
                  const isActive = selectedDateStr === dStr;
                  const hasMeetings = meetings.some((m) => m.date === dStr);
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => setSelectedDateStr(dStr)}
                      className={`relative px-3 py-1.5 rounded-xl text-[12px] font-medium transition-colors flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#C2E7FF] text-[#001D35]'
                          : 'text-[#444746] dark:text-[#c4c7c5] hover:bg-[#F1F3F4] dark:hover:bg-[#202c33]'
                      }`}
                    >
                      <span>{weekday}</span>
                      <span className="font-semibold">{dayNum}</span>
                      {hasMeetings && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0B57D0]" />
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setDayStripOffset((prev) => Math.max(1, prev - 4))}
                  title="Previous days"
                  className="p-1.5 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#202c33] text-[#444746] dark:text-[#c4c7c5]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDayStripOffset((prev) => prev + 4)}
                  title="Next days"
                  className="p-1.5 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#202c33] text-[#444746] dark:text-[#c4c7c5]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Security Banner */}
            <div className="rounded-2xl bg-[#D3E3FD] dark:bg-[#0842A0]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white/75 dark:bg-[#004A77] flex items-center justify-center text-[#0B57D0] dark:text-[#C2E7FF] flex-shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[14px] font-medium text-[#041E49] dark:text-white">
                    Your meeting is safe
                  </p>
                  <p className="text-[12.5px] text-[#041E49]/80 dark:text-[#C2E7FF]/80">
                    No one can join a meeting unless invited or admitted by the host
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLearnMoreOpen(true)}
                className="text-[13px] font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline px-2 py-1"
              >
                Learn more
              </button>
            </div>

            {/* Scheduled Meetings List or Empty State */}
            {meetingsForSelectedDate.length === 0 ? (
              <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
                <MeetingsEmptyIllustration />
                <h3 className="mt-4 text-[20px] font-normal text-[#1F1F1F] dark:text-white">
                  {selectedDateStr === todayStr
                    ? 'No meetings scheduled for today'
                    : `No meetings scheduled for ${formatDayHeading(selectedDateStr)}`}
                </h3>
                <p className="mt-1.5 text-[14px] text-[#444746] dark:text-[#8696a0]">
                  Schedule a meeting or enjoy the free time
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScheduleModalOpen(true)}
                    className="h-10 px-5 rounded-full bg-[#C4EED0] hover:bg-[#B3E5C2] text-[#072711] text-[14px] font-medium inline-flex items-center gap-2 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New</span>
                  </button>
                  {meetings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDateStr(meetings[0].date || todayStr)}
                      className="h-10 px-4 rounded-full border border-[#C4C7C5] text-[#0B57D0] dark:text-[#A8C7FA] text-[13px] font-medium hover:bg-[#F1F3F4] dark:hover:bg-[#202c33]"
                    >
                      View next scheduled meeting
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {meetingsForSelectedDate.map((meeting) => (
                  <div
                    key={meeting.id}
                    className="rounded-2xl bg-white dark:bg-[#1f2c33] border border-[#E0E0E7] dark:border-[#2a3942] p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-0.5 rounded-full bg-[#E8F0FE] text-[#0B57D0]">
                            <Clock className="w-3 h-3" />
                            {meeting.time || 'Anytime'} · {meeting.durationMins || 45}m
                          </span>
                          {meeting.calendarSynced && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333]">
                              <CheckCircle2 className="w-3 h-3" />
                              Google Calendar
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 text-[16px] font-medium text-[#1F1F1F] dark:text-white truncate">
                          {meeting.title}
                        </h4>
                        {meeting.description && (
                          <p className="mt-1 text-[13px] text-[#444746] dark:text-[#8696a0] line-clamp-2">
                            {meeting.description}
                          </p>
                        )}
                        <p className="mt-1.5 text-[12.5px] text-[#0B57D0] dark:text-[#A8C7FA] truncate">
                          {meeting.meetUrl}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={meeting.meetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-4 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
                        >
                          <NewGoogleMeetIcon className="w-4 h-4" />
                          <span>Join Google Meet</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleSyncSingleCalendar(meeting)}
                          disabled={calendarSyncingId === meeting.id}
                          className="h-9 px-3.5 rounded-full border border-[#C4C7C5] dark:border-[#3b4a54] text-[#1F1F1F] dark:text-white text-[13px] font-medium hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] inline-flex items-center gap-1.5"
                        >
                          {calendarSyncingId === meeting.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Calendar className="w-3.5 h-3.5 text-[#0B57D0]" />
                          )}
                          <span>{meeting.calendarSynced ? 'Open Calendar' : 'Add to Calendar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMomTitle(`${meeting.title} — Minutes of Meeting`);
                            setMomModalOpen(true);
                          }}
                          className="h-9 px-3.5 rounded-full bg-[#C2E7FF] hover:bg-[#A8D8FA] text-[#001D35] text-[13px] font-medium inline-flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI MoM</span>
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setShareChatMenuForId((prev) =>
                                prev === meeting.id ? null : meeting.id
                              )
                            }
                            className="h-9 px-3 rounded-full border border-[#C4C7C5] dark:border-[#3b4a54] text-[#444746] dark:text-[#c4c7c5] hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] text-[13px] inline-flex items-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>

                          {shareChatMenuForId === meeting.id && (
                            <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-[#202c33] border border-[#E0E0E7] dark:border-[#2a3942] shadow-lg py-1.5 z-20 max-h-52 overflow-y-auto">
                              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#444746] dark:text-[#8696a0]">
                                Send invite to chat
                              </p>
                              {(chats || []).filter((c) => !c.isSelf).map((chat) => (
                                <button
                                  key={chat.id}
                                  type="button"
                                  onClick={() => handleShareMeetingInChat(meeting, chat.id)}
                                  className="w-full px-3 py-2 text-left text-[13px] text-[#1F1F1F] dark:text-white hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] truncate"
                                >
                                  {chat.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyText(meeting.meetUrl, meeting.id)}
                          title="Copy Meet Link"
                          className="w-9 h-9 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] text-[#444746] dark:text-[#c4c7c5] flex items-center justify-center"
                        >
                          {copiedId === meeting.id ? (
                            <Check className="w-4 h-4 text-[#1E8E3E]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteMeeting(meeting.id)}
                          title="Remove meeting"
                          className="w-9 h-9 rounded-full hover:bg-[#FCE8E6] text-[#C5221F] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Google Meet "Calls" Main Stage */
          <div className="max-w-2xl mx-auto pt-4 sm:pt-8 pb-12 flex flex-col items-center text-center">
            {/* Elevated Rounded-Full Contact Search Bar */}
            <div className="relative w-full max-w-xl" ref={callsSearchBoxRef}>
              <div className="h-14 w-full rounded-full bg-white dark:bg-[#1f2c33] border border-[#E0E0E7] dark:border-[#2a3942] shadow-md focus-within:shadow-lg focus-within:border-[#0B57D0] px-4 sm:px-5 flex items-center gap-3 transition-all">
                <Search className="w-5 h-5 text-[#444746] dark:text-[#c4c7c5] flex-shrink-0" />
                <input
                  type="text"
                  value={callsQuery}
                  onFocus={() => setCallsDropdownOpen(true)}
                  onChange={(e) => {
                    setCallsQuery(e.target.value);
                    setSelectedContact(null);
                    setCallsDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCallsContinue();
                  }}
                  placeholder="Search contacts or dial"
                  className="flex-1 bg-transparent text-[15px] text-[#1F1F1F] dark:text-white placeholder:text-[#444746]/80 dark:placeholder:text-[#8696a0] focus:outline-none"
                />
                {loadingContacts && <Loader2 className="w-4 h-4 animate-spin text-[#0B57D0]" />}
                <button
                  type="button"
                  onClick={handleCallsContinue}
                  className="h-9 px-4 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[13.5px] font-medium inline-flex items-center gap-1 flex-shrink-0"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Contacts Picker Dropdown */}
              {callsDropdownOpen && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#202c33] border border-[#E0E0E7] dark:border-[#2a3942] shadow-xl py-2 z-30 text-left max-h-80 overflow-y-auto">
                  <div className="px-4 py-1.5 flex items-center justify-between border-b border-[#E0E0E7]/60 dark:border-[#2a3942]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#444746] dark:text-[#8696a0]">
                      Google Contacts & Nexo People ({filteredContacts.length})
                    </span>
                    {googleAuth?.isConnected && (
                      <button
                        type="button"
                        onClick={() => {
                          setLoadingContacts(true);
                          fetchGoogleContacts(googleAuth.accessToken)
                            .then((list) => Array.isArray(list) && setGoogleContacts(list))
                            .finally(() => setLoadingContacts(false));
                        }}
                        className="text-[11px] text-[#0B57D0] dark:text-[#A8C7FA] inline-flex items-center gap-1 hover:underline"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>

                  {filteredContacts.length === 0 ? (
                    <div className="px-4 py-5 text-center text-[13px] text-[#444746] dark:text-[#8696a0]">
                      No matching contacts found. Type a Meet code or email and click Continue.
                    </div>
                  ) : (
                    filteredContacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="px-4 py-2.5 hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedContact(contact);
                            setCallsQuery(contact.name);
                            setCallsDropdownOpen(false);
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          {contact.photo ? (
                            <img
                              src={contact.photo}
                              alt={contact.name}
                              className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#C2E7FF] text-[#001D35] font-semibold text-sm flex items-center justify-center flex-shrink-0">
                              {(contact.name || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-[#1F1F1F] dark:text-white truncate">
                              {contact.name}
                            </p>
                            <p className="text-[12px] text-[#444746] dark:text-[#8696a0] truncate">
                              {contact.email ||
                                (contact.username
                                  ? contact.username.startsWith('@')
                                    ? contact.username
                                    : `@${contact.username}`
                                  : contact.source)}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {contact.chatId && typeof onStartCall === 'function' && (
                            <>
                              <button
                                type="button"
                                onClick={() => startCallWithContact(contact, 'audio')}
                                title="Nexo Voice Call"
                                className="w-8 h-8 rounded-full hover:bg-[#D3E3FD] text-[#0B57D0] flex items-center justify-center"
                              >
                                <Phone className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startCallWithContact(contact, 'video')}
                                title="Nexo Video Call"
                                className="w-8 h-8 rounded-full hover:bg-[#C4EED0] text-[#137333] flex items-center justify-center"
                              >
                                <Video className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => startCallWithContact(contact, 'meet')}
                            className="h-8 px-3 rounded-full bg-[#E8F0FE] hover:bg-[#D3E3FD] text-[#0B57D0] text-[12px] font-medium"
                          >
                            1:1 Meet
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Calls Illustration & Helper Copy */}
            <div className="mt-10">
              <CallsIllustration />
              <h3 className="mt-4 text-[22px] font-normal text-[#1F1F1F] dark:text-white">
                Connect with someone you know
              </h3>
              <p className="mt-2 text-[14px] text-[#444746] dark:text-[#8696a0] max-w-md mx-auto">
                Start a 1:1 Google Meet video call or Nexo WebRTC voice/video call with your synced Google Contacts or teammates.
              </p>
              {!googleAuth?.isConnected && typeof googleAuth?.connect === 'function' && (
                <button
                  type="button"
                  onClick={() => googleAuth.connect()}
                  className="mt-5 h-10 px-5 rounded-full bg-[#E8F0FE] hover:bg-[#D3E3FD] text-[#0B57D0] text-[13.5px] font-medium"
                >
                  Sync Google Contacts
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modal 1: "Here's the link to your meeting" (Create for later) */}
      {laterLinkModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#202c33] shadow-2xl border border-[#E0E0E7] dark:border-[#2a3942] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-normal text-[#1F1F1F] dark:text-white">
                Here&apos;s the link to your meeting
              </h3>
              <button
                type="button"
                onClick={() => setLaterLinkModal(null)}
                className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center justify-center text-[#444746]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-[13px] text-[#444746] dark:text-[#8696a0]">
              {laterLinkModal.needsGoogleAuth
                ? 'Sign in with Google to generate a unique shareable Meet code via Google Meet API v2, or open the Meet lobby directly.'
                : 'Copy this link and send it to people that you want to meet with.'}
            </p>
            {laterLinkModal.needsGoogleAuth && typeof googleAuth?.connect === 'function' && (
              <button
                type="button"
                onClick={() => {
                  setLaterLinkModal(null);
                  googleAuth.connect();
                }}
                className="mt-3 w-full h-9 px-4 rounded-full bg-[#E8F0FE] hover:bg-[#D3E3FD] text-[#0B57D0] text-[13px] font-medium"
              >
                Connect Google Account
              </button>
            )}
            <div className="mt-4 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F1F3F4] dark:bg-[#111b21]">
              <span className="text-[13px] font-medium text-[#1F1F1F] dark:text-white truncate">
                {laterLinkModal.meetUrl}
              </span>
              <button
                type="button"
                onClick={() => handleCopyText(laterLinkModal.meetUrl, 'later-link')}
                className="p-1.5 rounded-lg hover:bg-black/5 text-[#0B57D0]"
              >
                {copiedId === 'later-link' ? (
                  <Check className="w-4 h-4 text-[#1E8E3E]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLaterLinkModal(null)}
                className="h-9 px-4 rounded-full text-[13px] font-medium text-[#444746] hover:bg-[#F1F3F4]"
              >
                Close
              </button>
              <a
                href={laterLinkModal.meetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-4 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <span>Open Meet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Schedule in Google Calendar */}
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitSchedule}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#202c33] shadow-2xl border border-[#E0E0E7] dark:border-[#2a3942] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E0E0E7] dark:border-[#2a3942] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-[#0B57D0]" />
                <h3 className="text-[18px] font-normal text-[#1F1F1F] dark:text-white">
                  Schedule in Google Calendar
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center justify-center"
              >
                <X className="w-4 h-4 text-[#444746]" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                  Meeting Title
                </label>
                <input
                  type="text"
                  required
                  value={scheduleForm.title}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Capstone Sprint Review"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[14px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduleForm.date}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={scheduleForm.time}
                    onChange={(e) => setScheduleForm((p) => ({ ...p, time: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                    Duration
                  </label>
                  <select
                    value={scheduleForm.durationMins}
                    onChange={(e) =>
                      setScheduleForm((p) => ({ ...p, durationMins: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-white dark:bg-[#202c33] text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                  >
                    <option value={30}>30 mins</option>
                    <option value={45}>45 mins</option>
                    <option value={60}>1 hour</option>
                    <option value={90}>1.5 hours</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                  Agenda / Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={scheduleForm.description}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Topics to discuss..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadCaldavIcs({
                      title: scheduleForm.title || 'Nexo Google Meet',
                      date: scheduleForm.date,
                      time: scheduleForm.time,
                      durationMins: scheduleForm.durationMins,
                      location: 'Google Meet',
                      description: scheduleForm.description,
                    })
                  }
                  className="text-[12.5px] text-[#0B57D0] dark:text-[#A8C7FA] hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .ics (CalDAV)</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleModalOpen(false)}
                    className="h-9 px-4 rounded-full text-[13px] font-medium text-[#444746] hover:bg-[#F1F3F4]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingMeet}
                    className="h-9 px-5 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isCreatingMeet && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save & Create Meet</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: "In-person notes" Gemini MoM & Export Studio */}
      {momModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#202c33] shadow-2xl border border-[#E0E0E7] dark:border-[#2a3942] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E0E0E7] dark:border-[#2a3942] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#C2E7FF] text-[#001D35] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[17px] font-medium text-[#1F1F1F] dark:text-white">
                    In-person notes &amp; Gemini Minutes of Meeting
                  </h3>
                  <p className="text-[12px] text-[#444746] dark:text-[#8696a0]">
                    Capture discussion notes or dictate live, summarize with Gemini, and export to Docs, Slides, or Chat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMomModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942] flex items-center justify-center"
              >
                <X className="w-4 h-4 text-[#444746]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={momTitle}
                  onChange={(e) => setMomTitle(e.target.value)}
                  placeholder="Meeting title"
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[14px] font-medium text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={toggleLiveDictation}
                  className={`h-9 px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                    isDictating
                      ? 'bg-[#FCE8E6] text-[#C5221F] animate-pulse'
                      : 'bg-[#F1F3F4] hover:bg-[#E8EAED] text-[#1F1F1F] dark:bg-[#2a3942] dark:text-white'
                  }`}
                >
                  {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{isDictating ? 'Stop Dictation' : 'Live Voice Dictation'}</span>
                </button>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#444746] dark:text-[#8696a0] mb-1">
                  Raw In-Person Notes / Transcript
                </label>
                <textarea
                  rows={5}
                  value={momNotesInput}
                  onChange={(e) => setMomNotesInput(e.target.value)}
                  placeholder="Paste meeting notes, bullet points, or click Live Voice Dictation..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#C4C7C5] dark:border-[#3b4a54] bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleGenerateMom}
                  disabled={momGenerating || !momNotesInput.trim()}
                  className="h-10 px-5 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-[13.5px] font-medium inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {momGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Generate AI Minutes (Gemini)</span>
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  {momExportUrls.docsUrl && (
                    <a
                      href={momExportUrls.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12.5px] text-[#0B57D0] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Google Doc</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {momExportUrls.sheetsUrl && (
                    <a
                      href={momExportUrls.sheetsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12.5px] text-[#137333] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Google Sheet</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {momOutput && (
                <div>
                  <label className="block text-[12px] font-medium text-[#137333] mb-1">
                    Generated Minutes of Meeting (Editable)
                  </label>
                  <textarea
                    rows={7}
                    value={momOutput}
                    onChange={(e) => setMomOutput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#A8C7FA] bg-[#F8FAFD] dark:bg-[#111b21] text-[13.5px] text-[#1F1F1F] dark:text-white focus:border-[#0B57D0] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Export Footer */}
            <div className="px-6 py-3.5 bg-[#F8FAFD] dark:bg-[#111b21] border-t border-[#E0E0E7] dark:border-[#2a3942] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportToDocs}
                  disabled={momExportingDocs}
                  className="h-9 px-4 rounded-full bg-[#E8F0FE] hover:bg-[#D3E3FD] text-[#0B57D0] text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  {momExportingDocs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5" />
                  )}
                  <span>Export to Google Docs</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportMomToSheets}
                  disabled={momExportingSheets}
                  className="h-9 px-4 rounded-full bg-[#E6F4EA] hover:bg-[#CEEAD6] text-[#137333] text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  {momExportingSheets ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  )}
                  <span>Export to Google Sheets</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportToSlides}
                  disabled={momExportingSlides}
                  className="h-9 px-4 rounded-full bg-[#FEF7E0] hover:bg-[#FEEFC3] text-[#B06000] text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  {momExportingSlides ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Presentation className="w-3.5 h-3.5" />
                  )}
                  <span>Export to Google Slides</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveMomToNotes}
                  className="h-9 px-3.5 rounded-full border border-[#C4C7C5] text-[#444746] dark:text-white text-[13px] hover:bg-[#F1F3F4] dark:hover:bg-[#2a3942]"
                >
                  Save Note
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={momChatTargetId}
                  onChange={(e) => setMomChatTargetId(e.target.value)}
                  className="h-9 px-3 rounded-full border border-[#C4C7C5] bg-white dark:bg-[#202c33] text-[12.5px] text-[#1F1F1F] dark:text-white max-w-[160px]"
                >
                  <option value="">Select chat...</option>
                  {(chats || []).filter((c) => !c.isSelf).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleSendMomToChat}
                  className="h-9 px-4 rounded-full bg-[#C4EED0] hover:bg-[#B3E5C2] text-[#072711] text-[13px] font-medium inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post to Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Safety "Learn more" */}
      {learnMoreOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#202c33] shadow-2xl border border-[#E0E0E7] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-[#0B57D0]" />
                <h3 className="text-[17px] font-medium text-[#1F1F1F] dark:text-white">
                  Google Meet Safety &amp; Admission
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLearnMoreOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] flex items-center justify-center"
              >
                <X className="w-4 h-4 text-[#444746]" />
              </button>
            </div>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#444746] dark:text-[#c4c7c5]">
              <li>• Meetings created in Nexo generate unique 10-character Google Meet codes.</li>
              <li>• Uninvited participants must knock and be admitted by the host.</li>
              <li>• WebRTC calls inside Nexo use peer-to-peer DTLS/SRTP encryption.</li>
            </ul>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setLearnMoreOpen(false)}
                className="h-9 px-5 rounded-full bg-[#0B57D0] text-white text-[13px] font-medium"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
