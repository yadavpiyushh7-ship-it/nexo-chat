import React, { useRef, useEffect, useState } from 'react';
import { 
  Sparkles, 
  Phone, 
  Video, 
  Search, 
  MoreVertical, 
  Check, 
  CheckCheck, 
  CornerUpLeft, 
  ChevronDown, 
  Info, 
  SquarePen, 
  MessageSquareDashed, 
  Star, 
  Trash2, 
  Ban, 
  ArrowLeft,
  FileText,
  Download,
  Play,
  BarChart2,
  Calendar as CalendarIcon,
  MapPin,
  Clock,
  Pencil,
  X,
  Wand2,
  ShieldAlert,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  Youtube as YoutubeIcon,
  Languages,
  Loader2,
  Copy,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Navigation,
  Sparkles as IntentIcon
} from 'lucide-react';
import Composer from './Composer';
import AvatarIcon from './AvatarIcon';
import { NexoAiAvatar } from './WhatsAppIcons';
import InteractiveMapView from './InteractiveMapView';
import CodeBlock, { parseMessageSegments, formatChatContent } from './CodeBlock';
import AiToneModal from './AiToneModal';
import { analyzeMessageForScam, isTrustedOrSystemChat } from '../lib/scamShield';
import { getWallpaperClass } from '../lib/themeUtils';
import { useLanguage } from '../contexts/LanguageContext';
import { useGoogleAuth, launchInstantGoogleMeet, createGoogleCalendarEvent, buildGoogleCalendarTemplateUrl } from '../lib/googleApis';
import { getMessageDividerInfo, formatMessageTime } from '../utils/dateFormatters';
import {
  downloadCaldavIcs,
  getGoogleMapsDirectionsUrl,
  getOpenInGoogleMapsUrl,
} from '../utils/mapsAndCaldav';

function AudioPlayerBubble({ src, duration }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);
  const audioRef = useRef(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && audio.duration !== Infinity) {
        setTotalDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newTime = pos * totalDuration;
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const fmt = (s) => {
    if (!s || isNaN(s) || s === Infinity) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <div className="mb-2 p-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-3 min-w-[210px] max-w-sm">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        className="w-9 h-9 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-xs flex-shrink-0 cursor-pointer transition-transform active:scale-95"
      >
        {isPlaying ? (
          <span className="text-[12px] font-bold">❚❚</span>
        ) : (
          <Play className="w-4 h-4 ml-0.5 fill-current" />
        )}
      </button>

      <div className="flex-1 space-y-1.5 min-w-0">
        <div
          onClick={handleSeek}
          className="w-full h-1.5 bg-black/10 dark:bg-white/10 rounded-full cursor-pointer relative overflow-hidden"
        >
          <div
            className="h-full bg-[#00a884] rounded-full transition-all"
            style={{ width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-[10.5px] text-[#667781] dark:text-[#8696a0] font-numeric">
          <span>{fmt(currentTime)}</span>
          <span>{fmt(totalDuration)}</span>
        </div>
      </div>
    </div>
  );
}

function decodeTextFromDataUrl(dataUrl) {
  try {
    const idx = String(dataUrl || '').indexOf(',');
    if (idx === -1) return '';
    const binary = atob(dataUrl.slice(idx + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 120000));
  } catch {
    return '';
  }
}

function getExtBadgeColor(ext) {
  const e = (ext || '').toUpperCase();
  if (e === 'PDF') return 'bg-rose-600';
  if (e === 'DOC' || e === 'DOCX') return 'bg-blue-600';
  if (e === 'XLS' || e === 'XLSX' || e === 'CSV') return 'bg-emerald-600';
  if (e === 'PPT' || e === 'PPTX') return 'bg-orange-500';
  if (e === 'TXT' || e === 'MD' || e === 'JSON') return 'bg-slate-600';
  if (e === 'ZIP' || e === 'RAR' || e === '7Z') return 'bg-amber-600';
  if (e === 'CPP' || e === 'C' || e === 'H') return 'bg-sky-600';
  if (e === 'PY') return 'bg-amber-500';
  if (e === 'JS' || e === 'TS') return 'bg-yellow-500';
  if (e === 'SQL') return 'bg-indigo-600';
  if (e === 'MP4' || e === 'WEBM' || e === 'MOV') return 'bg-purple-600';
  if (e === 'MP3' || e === 'WAV' || e === 'OGG') return 'bg-orange-500';
  return 'bg-[#7f66ff]';
}

function resolveStrictMediaCategory(rawMsg) {
  const ext = String(
    rawMsg?.fileExt ||
      (rawMsg?.fileName && rawMsg.fileName.includes('.')
        ? rawMsg.fileName.split('.').pop()
        : '')
  ).toUpperCase();
  const mime = String(rawMsg?.mimeType || '').toLowerCase();
  const url = String(rawMsg?.attachment || rawMsg?.mediaUrl || rawMsg?.image || '');

  if (mime === 'application/pdf' || ext === 'PDF' || url.startsWith('data:application/pdf')) {
    return 'document';
  }
  if (
    rawMsg?.mediaType === 'video' ||
    mime.startsWith('video/') ||
    url.startsWith('data:video/') ||
    ['MP4', 'WEBM', 'MOV', 'MKV'].includes(ext)
  ) {
    return 'video';
  }
  if (
    rawMsg?.mediaType === 'audio' ||
    Boolean(rawMsg?.audio_url) ||
    mime.startsWith('audio/') ||
    url.startsWith('data:audio/') ||
    ['MP3', 'WAV', 'OGG', 'M4A'].includes(ext) ||
    (rawMsg?.text && rawMsg.text.startsWith('🎙️'))
  ) {
    return 'audio';
  }
  if (
    rawMsg?.image &&
    !['DOC', 'DOCX', 'XLS', 'XLSX', 'PPT', 'PPTX', 'TXT', 'ZIP', 'RAR', 'PDF', 'CSV'].includes(ext) &&
    (!mime || mime.startsWith('image/')) &&
    (String(rawMsg.image).startsWith('data:image/') || /^https?:\/\//i.test(String(rawMsg.image)))
  ) {
    return 'image';
  }
  if (rawMsg?.attachment || rawMsg?.mediaUrl || rawMsg?.mediaType === 'document' || rawMsg?.fileName) {
    return 'document';
  }
  return 'none';
}

function triggerFileDownload(src, fileName = 'download') {
  if (!src || src === '#') return;
  try {
    if (src.startsWith('data:')) {
      const [header, base64] = src.split(',');
      const mimeMatch = header.match(/data:([^;]+);/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      const binary = atob(base64 || '');
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      return;
    }
    const a = document.createElement('a');
    a.href = src;
    a.download = fileName;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {}
}

export default function ChatWindow({
  chat,
  onSendMessage,
  onEditMessage,
  onOpenSummarize,
  replyingTo,
  setReplyingTo,
  focusMode,
  onStartCall,
  onShowContactDetails,
  onNewChat,
  onScheduleMessage,
  onBackToList,
  onPromptDeleteMessage,
  onToggleStarMessage,
  chatWallpaper = 'default',
  myPublicJwk = null,
  onOpenMeetAndMoM,
  onClearBotMemory,
  trustedSenderIds = [],
  blockedSenderIds = [],
  onTrustSender,
  onBlockSender,
  onReportScam,
  onAddYoutubeComment,
  onRsvpEvent,
  onQuickActionNavigate,
  allChats = [],
  currentUser = null
}) {
  const {
    t,
    language,
    currentLanguageObj,
    localizeChat,
    localizeMessageText,
    translateMessageText
  } = useLanguage();
  const [callDropdownOpen, setCallDropdownOpen] = useState(false);
  const { token: googleToken } = useGoogleAuth();
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [pollVotes, setPollVotes] = useState({});
  const [playingChatVideo, setPlayingChatVideo] = useState(null);
  const [ytCommentDraft, setYtCommentDraft] = useState('');
  const [translatedMap, setTranslatedMap] = useState({});
  const [translatingMsgId, setTranslatingMsgId] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [expandedScamTooltipId, setExpandedScamTooltipId] = useState(null);
  const [pendingExternalUrl, setPendingExternalUrl] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [previewFileViewer, setPreviewFileViewer] = useState(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 });
  const [isLightboxDragging, setIsLightboxDragging] = useState(false);
  const lightboxDragStartRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
        setPreviewFileViewer(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    setTranslatedMap({});
  }, [language]);

  const handleToggleTranslate = async (msg) => {
    const rawText = localizeMessageText(msg);
    if (!rawText) return;

    const existing = translatedMap[msg.id];
    if (existing && existing.lang === language) {
      setTranslatedMap((prev) => ({
        ...prev,
        [msg.id]: { ...existing, showTranslated: !existing.showTranslated },
      }));
      return;
    }

    setTranslatingMsgId(msg.id);
    try {
      const translated = await translateMessageText(rawText);
      setTranslatedMap((prev) => ({
        ...prev,
        [msg.id]: { lang: language, translatedText: translated, showTranslated: true },
      }));
    } finally {
      setTranslatingMsgId(null);
    }
  };

  // Edit Sent Message Anytime (Real-Time Sync Without History Popups)
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editDraft, setEditDraft] = useState('');

  // AI Placement Assistant triggered from a specific message/code block
  const [aiMessageContext, setAiMessageContext] = useState(null); // { text, mode }

  // Star Category Picker Popover
  const [tagPickerMsgId, setTagPickerMsgId] = useState(null);

  const callMenuRef = useRef(null);
  const headerMenuRef = useRef(null);
  const messagesEndRef = useRef(null);

  const handleVotePoll = (msgId, optId, allowMultiple) => {
    setPollVotes((prev) => {
      const current = prev[msgId] || [];
      if (allowMultiple) {
        const next = current.includes(optId) ? current.filter((id) => id !== optId) : [...current, optId];
        return { ...prev, [msgId]: next };
      } else {
        return { ...prev, [msgId]: [optId] };
      }
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages?.length]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (callMenuRef.current && !callMenuRef.current.contains(e.target)) {
        setCallDropdownOpen(false);
      }
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target)) {
        setHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSaveEdit = (msg) => {
    const trimmed = editDraft.trim();
    if (!trimmed || trimmed === msg.text) {
      setEditingMsgId(null);
      setEditDraft('');
      return;
    }
    onEditMessage?.(chat.id, msg.id, trimmed);
    setEditingMsgId(null);
    setEditDraft('');
  };

  const wallpaperBgClass = getWallpaperClass(chatWallpaper);
  const displayChat = localizeChat(chat);
  const isTrustedSender = isTrustedOrSystemChat(chat, trustedSenderIds);
  const isUnknownSender = Boolean(chat && !isTrustedSender);
  const isBlockedSender = Boolean(
    chat &&
      (blockedSenderIds.includes(chat.id) ||
        (chat.recipientId && blockedSenderIds.includes(chat.recipientId)))
  );

  if (!displayChat) {
    return (
      <div className="hidden md:flex flex-1 h-full flex-col items-center justify-center p-8 bg-white dark:bg-[#0b141a] text-center select-none font-sans">
        <div className="w-16 h-16 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] text-[#00a884] flex items-center justify-center mb-4 border border-[#e9edef] dark:border-[#222e35]">
          <MessageSquareDashed className="w-8 h-8" />
        </div>
        <h2 className="text-[20px] font-semibold text-[#111b21] dark:text-[#e9edef]">
          Nexo Workspace & Messaging
        </h2>
        <p className="text-[13.5px] text-[#667781] dark:text-[#8696a0] max-w-sm mt-1.5 leading-relaxed">
          Select a conversation to send end-to-end encrypted messages, code blocks, HD photos, and voice notes.
        </p>
        <button
          onClick={onNewChat}
          className="mt-5 px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[13.5px] font-medium flex items-center gap-2 cursor-pointer active:scale-95"
        >
          <SquarePen className="w-4 h-4" />
          <span>Message peer by @username</span>
        </button>
      </div>
    );
  }

  return (
    <main
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer?.files?.length) {
          window.dispatchEvent(
            new CustomEvent('nexo-drop-files', { detail: { files: Array.from(e.dataTransfer.files) } })
          );
        }
      }}
      className={`flex-1 w-full max-w-full h-full flex flex-col relative transition-colors overflow-hidden overflow-x-hidden ${wallpaperBgClass}`}
    >
      {/* 1. Header */}
      <header className="h-[60px] px-3 sm:px-4 bg-white dark:bg-[#111b21] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between z-10 flex-shrink-0 select-none">
        <div className="flex items-center gap-2 min-w-0">
          {onBackToList && (
            <button
              onClick={onBackToList}
              className="md:hidden p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
              title="Back to Chats"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div
            onClick={() => onShowContactDetails(chat)}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          >
            <div className="relative flex-shrink-0">
              {(() => {
                const isNexoAiHeader = Boolean(
                  chat.id === 'bot_nexo_ai' ||
                  chat.isNexoAi ||
                  String(chat.username || chat.handle || '').trim().toLowerCase().replace(/^@/, '') === 'nexo_ai' ||
                  String(chat.name || '').includes('Nexo AI')
                );
                return isNexoAiHeader ? (
                  <div className="relative flex-shrink-0 inline-flex">
                    <NexoAiAvatar className="w-11 h-11" />
                    <span className="absolute bottom-0 right-0 rounded-full ring-2 ring-white dark:ring-[#202c33] bg-emerald-500 w-2.5 h-2.5" />
                  </div>
                ) : (
                  <AvatarIcon
                    size="md"
                    isGroup={chat.isGroup}
                    isNexoAi={isNexoAiHeader}
                    chatId={chat.id}
                    username={chat.username || chat.handle}
                    name={chat.name}
                    avatar={chat.avatar}
                    showOnline={!isUnknownSender && chat.online}
                    online={!isUnknownSender && chat.online}
                  />
                );
              })()}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15.5px] sm:text-[16px] font-semibold text-[#111b21] dark:text-[#e9edef] truncate leading-tight group-hover:text-[#0055ff] transition-colors">
                  {displayChat.name}
                </h2>
                {displayChat.isSelfChat && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#0055ff]/15 text-[#0055ff] dark:text-sky-400">
                    YOU
                  </span>
                )}
                {displayChat.isPlacementAlert && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <ShieldAlert className="w-3 h-3" />
                    PRIORITY
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] sm:text-[12px] truncate">
                <span className="text-[#0055ff] dark:text-sky-400 font-medium">
                  {displayChat.handle || '@contact'}
                </span>
                <span className="text-[#667781] dark:text-[#8696a0]">•</span>
                <span className="text-[#667781] dark:text-[#8696a0] truncate">
                  {chat.isGroup
                    ? `${(chat.members?.length || 0) + 1} members`
                    : isUnknownSender
                    ? 'Unknown sender • Status & email hidden'
                    : displayChat.id === 'bot_nexo_ai'
                    ? (chat.typing ? 'Nexo AI is typing...' : 'Personal Gemini AI • Online')
                    : displayChat.isSelfChat
                    ? t('notesAndStudyVault')
                    : focusMode && !displayChat.isPlacementAlert
                    ? t('mutedInStudyMode')
                    : displayChat.online
                    ? (displayChat.id === 'chat_placement_bot' ? t('alwaysOnline') : t('activeNow'))
                    : displayChat.lastSeen || t('offline')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Header Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
          {/* Summarize Lecture / Thread AI Button */}
          <button
            onClick={onOpenSummarize}
            className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] border border-[#e9edef] dark:border-[#222e35] text-[#00a884] text-[11.5px] sm:text-[12px] font-medium flex items-center gap-1.5 active:scale-95 cursor-pointer"
            title="Summarize Lecture / Thread with Gemini AI"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {chat.isSelfChat ? 'Summarize Notes' : t('summarizeThread')}
            </span>
          </button>

          {/* Unified Video, Google Meet & Voice Call Toggle */}
          {!chat.isSelfChat && (
            <div className="relative" ref={callMenuRef}>
              <button
                type="button"
                onClick={() => setCallDropdownOpen(!callDropdownOpen)}
                className="px-2 py-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] hover:text-[#0055ff] flex items-center gap-0.5 transition-colors cursor-pointer"
                title="Voice Call, Video Call or Google Meet"
              >
                <Video className="w-5 h-5" />
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {callDropdownOpen && (
                <div className="absolute right-0 top-11 z-50 w-64 bg-white dark:bg-[#202c33] rounded-2xl shadow-dropdown border border-[#d1d7db]/80 dark:border-white/10 py-1.5 text-[13.5px] animate-fadeIn">
                  <button
                    onClick={() => {
                      onStartCall({ contact: chat, type: 'voice' });
                      setCallDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#111b21] text-left cursor-pointer transition-colors"
                  >
                    <div className="p-1.5 rounded-lg bg-[#0055ff]/15 text-[#0055ff]">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold block">Voice Call</span>
                      <span className="text-[11px] text-[#8696a0]">HD encrypted audio</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onStartCall({ contact: chat, type: 'video' });
                      setCallDropdownOpen(false);
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#111b21] text-left cursor-pointer transition-colors"
                  >
                    <div className="p-1.5 rounded-lg bg-[#7b2cbf]/15 text-[#7b2cbf]">
                      <Video className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold block">Nexo Direct Video Call</span>
                      <span className="text-[11px] text-[#8696a0]">Mock interview stream</span>
                    </div>
                  </button>

                  <div className="border-t border-[#d1d7db]/40 dark:border-white/10 my-1" />

                  <button
                    onClick={async () => {
                      setCallDropdownOpen(false);
                      const res = await launchInstantGoogleMeet({
                        accessToken: googleToken,
                        onErrorToast: () => {
                          onOpenMeetAndMoM?.();
                        },
                      });
                      if (res?.createdViaMeetApi && res.meetingUri) {
                        onSendMessage?.(`📹 **Google Meet Started!**\n🔗 Join Meet: ${res.meetingUri}\n📝 Open Workspace → Google Meet to auto-generate Minutes of Meeting.`);
                      }
                      onOpenMeetAndMoM?.();
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#111b21] text-left cursor-pointer transition-colors"
                  >
                    <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <CalendarIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold block">Start Google Meet + Auto MoM</span>
                      <span className="text-[11px] text-[#00a884]">Launch Meet & generate MoM</span>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Group / Contact Info Button */}
          <button
            type="button"
            onClick={() => onShowContactDetails(chat)}
            title={chat.isGroup ? 'Group Info & Members' : 'Contact Info'}
            className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[#54656f] dark:text-[#aebac1] hover:text-[#00a884] transition-colors cursor-pointer"
          >
            <Info className="w-5 h-5" />
          </button>

          {/* More Menu */}
          <div className="relative" ref={headerMenuRef}>
            <button
              onClick={() => setHeaderMenuOpen(!headerMenuOpen)}
              title="More options"
              className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[#54656f] dark:text-[#aebac1] transition-colors cursor-pointer"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {headerMenuOpen && (
              <div className="absolute right-0 top-11 z-50 w-52 bg-white dark:bg-[#202c33] rounded-2xl shadow-dropdown border border-[#d1d7db]/80 dark:border-white/10 py-1.5 text-[13.5px] animate-fadeIn">
                <button
                  onClick={() => {
                    onShowContactDetails(chat);
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2.5 text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#111b21] text-left cursor-pointer"
                >
                  <Info className="w-4 h-4 text-[#0055ff]" />
                  <span>Chat Info & Theme</span>
                </button>
                <button
                  onClick={() => {
                    setAiMessageContext({
                      text: chat.messages.slice(-1)[0]?.text || '',
                      mode: 'interview_answer',
                    });
                    setHeaderMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2.5 text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#111b21] text-left cursor-pointer"
                >
                  <Wand2 className="w-4 h-4 text-[#7b2cbf]" />
                  <span>AI Placement Assistant</span>
                </button>
                {chat.id === 'bot_nexo_ai' && (
                  <>
                    <div className="border-t border-[#d1d7db]/40 dark:border-white/10 my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        onClearBotMemory?.(chat.id);
                        setHeaderMenuOpen(false);
                      }}
                      className="w-full px-4 py-2 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-left cursor-pointer font-medium"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Clear Bot Memory</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Nexo Scam Shield: Unknown Sender Safety Bar */}
      {isUnknownSender && (
        <div className="px-3 sm:px-4 py-2 bg-amber-50 dark:bg-[#1f1c14] border-b border-amber-200 dark:border-amber-500/25 flex flex-wrap items-center justify-between gap-2 z-10 flex-shrink-0 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span className="text-[12.5px] font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
              {isBlockedSender
                ? 'Blocked sender • Messages disabled'
                : 'Unknown sender • Not in your contacts'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {!isBlockedSender && (
              <button
                type="button"
                onClick={() => onBlockSender?.(chat)}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-[#111b21] border border-slate-200 dark:border-white/10 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                Block
              </button>
            )}
            <button
              type="button"
              onClick={() => onReportScam?.(chat)}
              className="px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-semibold cursor-pointer"
            >
              Report Scam
            </button>
            <button
              type="button"
              onClick={() => onTrustSender?.(chat)}
              className="px-2.5 py-1 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Trust Sender</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Message History Area */}
      <div className="flex-1 w-full max-w-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 md:px-8 py-4 space-y-2 pb-20 md:pb-4">

        {chat.messages.length === 0 ? (
          <div className="p-8 text-center text-[#8696a0] text-[13.5px]">
            {chat.isSelfChat
              ? 'Message yourself — save notes, links, or code snippets.'
              : `No messages yet. Say hello to ${displayChat.name}! 👋`}
          </div>
        ) : (
          chat.messages.map((msg, idx) => {
            const dividerInfo = getMessageDividerInfo(msg, t('today'));
            const prevDividerInfo = idx > 0 ? getMessageDividerInfo(chat.messages[idx - 1], t('today')) : null;
            const showDateDivider =
              Boolean(dividerInfo.label) &&
              (idx === 0 || dividerInfo.key !== prevDividerInfo?.key);
            const dividerNode = showDateDivider ? (
              <div className="flex justify-center my-3 select-none">
                <span className="px-3 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#182229] border border-[#e9edef] dark:border-[#222e35] text-[12px] font-medium text-[#54656f] dark:text-[#8696a0] shadow-xs">
                  {dividerInfo.label}
                </span>
              </div>
            ) : null;
            const displayTime = formatMessageTime(msg);

            if (msg.isCallLog) {
              return (
                <React.Fragment key={msg.id}>
                  {dividerNode}
                  <div className="flex justify-center my-2.5 select-none">
                    <div className="px-4 py-2 rounded-2xl bg-white/95 dark:bg-[#182229] border border-slate-200 dark:border-[#222e35] shadow-sm flex items-center gap-3 text-[12.5px] text-[#54656f] dark:text-[#e9edef]">
                      <div className="w-8 h-8 rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center flex-shrink-0">
                        {msg.callType === 'video' ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold flex items-center gap-1.5">
                          <span>{msg.callType === 'video' ? 'Video call' : 'Voice call'}</span>
                          <span className="text-[#8696a0]">•</span>
                          <span className="font-numeric text-[#00a884]">{msg.callDurationText || '00:00'}</span>
                        </div>
                        <div className="text-[11px] text-[#8696a0] font-numeric">{displayTime}</div>
                      </div>
                      {!chat.isSelfChat && (
                        <button
                          type="button"
                          onClick={() => onStartCall?.({ contact: chat, type: msg.callType || 'voice' })}
                          className="ml-1 px-2.5 py-1 rounded-full bg-[#00a884]/15 hover:bg-[#00a884] text-[#00a884] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Call again
                        </button>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            let rawMsg = msg;
            const rawEnvelope = typeof msg.text === 'string' && msg.text.startsWith('__NEXO_IMG__:')
              ? msg.text
              : typeof msg.content === 'string' && msg.content.startsWith('__NEXO_IMG__:')
              ? msg.content
              : null;
            if (rawEnvelope) {
              try {
                const parsedImg = JSON.parse(rawEnvelope.slice('__NEXO_IMG__:'.length));
                rawMsg = {
                  ...msg,
                  image: parsedImg.image_url || msg.image,
                  is_hd: Boolean(parsedImg.is_hd || msg.is_hd),
                  fileName: parsedImg.file_name || msg.fileName,
                  fileSize: parsedImg.file_size || msg.fileSize,
                  text: parsedImg.caption || '',
                  content: parsedImg.caption || '',
                };
              } catch {}
            }

            const isMe = rawMsg.isSender;
            const isDeletedForEveryone = rawMsg.deletedForEveryone;
            const isEditing = editingMsgId === rawMsg.id;
            const strictMediaKind = resolveStrictMediaCategory(rawMsg);
            const isStrictImage = strictMediaKind === 'image';
            let locationObj = rawMsg.locationData || null;
            const rawLocStr =
              !locationObj && typeof rawMsg.text === 'string' && rawMsg.text.startsWith('__NEXO_LOC__:')
                ? rawMsg.text
                : !locationObj && typeof rawMsg.content === 'string' && rawMsg.content.startsWith('__NEXO_LOC__:')
                ? rawMsg.content
                : null;
            if (rawLocStr) {
              try {
                locationObj = JSON.parse(rawLocStr.slice('__NEXO_LOC__:'.length));
              } catch {}
            }

            const localizedRawText = localizeMessageText(rawMsg) || rawMsg.content || '';
            const suppressedRawText =
              (rawMsg.youtubeVideo && /^🎬\s*\*?\*?Lecture Video:/i.test(localizedRawText.trim())) ||
              /^__NEXO_LOC__:/i.test(localizedRawText.trim())
                ? ''
                : localizedRawText;
            const transState = translatedMap[rawMsg.id];
            const activeDisplayText = transState?.showTranslated ? transState.translatedText : suppressedRawText;
            const segments = parseMessageSegments(activeDisplayText || '');
            const scamAnalysis = !isMe && !isDeletedForEveryone ? analyzeMessageForScam(activeDisplayText || '') : { isRisky: false, reasons: [] };
            const fileExt = rawMsg.fileExt || (rawMsg.fileName && rawMsg.fileName.includes('.') ? rawMsg.fileName.split('.').pop().toUpperCase() : null);
            const hasImageOnly = Boolean(isStrictImage && !activeDisplayText && !transState && !isEditing);

            return (
              <React.Fragment key={rawMsg.id}>
                {dividerNode}
                <div
                  className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'} my-1 relative`}
                >
                {/* Optional Quote Card */}
                {rawMsg.quote && !isDeletedForEveryone && (
                  <div className="text-[12px] px-2.5 py-1 mb-0.5 rounded-t-xl border-l-4 border-[#00a884] bg-[#f0f2f5] dark:bg-[#202c33] max-w-[80vw] sm:max-w-[78%] md:max-w-[62%] truncate text-[#54656f] dark:text-[#8696a0] select-text cursor-text">
                    <span className="font-semibold text-[#00a884] mr-1.5">
                      {rawMsg.quote.sender}:
                    </span>
                    {rawMsg.quote.text}
                  </div>
                )}

                {/* Compact Message Bubble (Thin p-[3px] frame for images like WhatsApp, 8px 12px for text) */}
                <div
                  className={`relative w-fit max-w-[80vw] sm:max-w-[78%] md:max-w-[62%] min-w-0 break-words select-text cursor-text transition-all duration-150 ${
                    isStrictImage && !isEditing && !isDeletedForEveryone
                      ? 'p-[3px]'
                      : 'px-[12px] py-[8px]'
                  } ${
                    isDeletedForEveryone
                      ? 'bg-[#f0f2f5] dark:bg-[#182229] text-[#8696a0] rounded-2xl border border-dashed border-[#e9edef] dark:border-[#222e35]'
                      : isMe
                      ? 'rounded-2xl rounded-tr-none shadow-xs'
                      : 'bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-2xl rounded-tl-none border border-[#e9edef] dark:border-[#222e35]'
                  }`}
                  style={isMe && !isDeletedForEveryone ? {
                    background: 'var(--outgoing-bubble-bg, #005c4b)',
                    color: 'var(--outgoing-bubble-text, #e9edef)'
                  } : undefined}
                >
                  {/* Sender Avatar + Name Badge inside Incoming / Group Bubbles */}
                  {(() => {
                    const isNexoAiSender = Boolean(
                      chat.id === 'bot_nexo_ai' ||
                      chat.isNexoAi ||
                      String(chat.username || chat.handle || '').trim().toLowerCase().replace(/^@/, '') === 'nexo_ai' ||
                      String(rawMsg.senderName || '').includes('Nexo AI') ||
                      String(displayChat.name || '').includes('Nexo AI')
                    );
                    if (
                      isMe ||
                      isDeletedForEveryone ||
                      !(isNexoAiSender || chat.isGroup || rawMsg.senderName || chat.avatar || rawMsg.senderAvatar)
                    ) {
                      return null;
                    }
                    return (
                      <div className={`flex items-center gap-1.5 mb-1 leading-tight ${isStrictImage ? 'px-2 pt-1.5' : ''}`}>
                        {isNexoAiSender ? (
                          <NexoAiAvatar className="w-7 h-7 flex-shrink-0" />
                        ) : (
                          <AvatarIcon
                            size="xs"
                            chatId={chat.id}
                            username={chat.username || chat.handle}
                            name={rawMsg.senderName || displayChat.name}
                            avatar={rawMsg.senderAvatar || (!chat.isGroup ? chat.avatar : null)}
                          />
                        )}
                        <span className="text-[11px] font-bold text-[#00a884] dark:text-[#00a884]">
                          {rawMsg.senderName || displayChat.name}
                        </span>
                      </div>
                    );
                  })()}

                  {isDeletedForEveryone ? (
                    <div className="flex items-center gap-1.5 italic text-[13.5px] text-[#8696a0]">
                      <Ban className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{t('deletedMessage')}</span>
                      <span className="inline-block text-[10.5px] not-italic ml-2 text-[#8696a0] self-end font-numeric">
                        {displayTime}
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* Thin WhatsApp-Style Image Card (Strict Image Check — NEVER renders PDFs/docs as img) */}
                      {isStrictImage && (
                        <div
                          onClick={() => {
                            setLightboxImage({
                              src: rawMsg.image,
                              fileName: rawMsg.fileName || 'Nexo_Image.jpg',
                              isHd: Boolean(rawMsg.is_hd),
                            });
                            setLightboxZoom(1);
                            setLightboxPan({ x: 0, y: 0 });
                          }}
                          className="relative group/img cursor-zoom-in overflow-hidden rounded-[13px]"
                        >
                          <img
                            src={rawMsg.image}
                            alt={activeDisplayText || 'Attachment'}
                            className="rounded-[13px] max-h-80 w-full object-cover transition-transform duration-200 group-hover/img:scale-[1.01]"
                          />
                          {rawMsg.is_hd && (
                            <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-[#00a884] border border-[#00a884]/60 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                              HD
                            </span>
                          )}
                          {hasImageOnly && (
                            <div className="absolute bottom-2 right-2 bg-black/45 backdrop-blur-xs text-white px-2 py-0.5 rounded-full text-[11px] flex items-center gap-1 select-none pointer-events-none">
                              {(rawMsg.isEdited || rawMsg.is_edited) && (
                                <span className="italic opacity-90">edited</span>
                              )}
                              <span className="font-numeric">{displayTime}</span>
                              {isMe && !chat.isSelfChat && (
                                <span>
                                  {rawMsg.read ? (
                                    <CheckCheck className="w-[14px] h-[14px] inline" style={{ color: 'var(--outgoing-tick-color, #53bdeb)' }} />
                                  ) : (
                                    <Check className="w-[14px] h-[14px] text-white/90 inline" />
                                  )}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Optional Sticker */}
                      {msg.stickerUrl && (
                        <div className="my-1">
                          <img
                            src={msg.stickerUrl}
                            alt="Sticker"
                            className="w-28 h-28 object-contain hover:scale-105 transition-transform"
                          />
                        </div>
                      )}

                      {/* Inline Playable Video Attachment (.mp4 / .webm / video/*) */}
                      {strictMediaKind === 'video' && (rawMsg.attachment || rawMsg.mediaUrl) && (
                        <div className="mb-1.5 overflow-hidden rounded-[13px] bg-black max-w-sm">
                          <video
                            controls
                            playsInline
                            src={rawMsg.attachment || rawMsg.mediaUrl}
                            className="max-h-72 w-full object-contain rounded-[13px]"
                          />
                          <div className="px-2.5 py-1.5 bg-black/70 text-white flex items-center justify-between gap-2 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewFileViewer({
                                  kind: 'video',
                                  src: rawMsg.attachment || rawMsg.mediaUrl,
                                  fileName: rawMsg.fileName || 'Video.mp4',
                                  fileExt: fileExt || 'MP4',
                                  fileSize: rawMsg.fileSize || '',
                                })
                              }
                              className="truncate font-medium hover:underline cursor-pointer text-left"
                            >
                              {rawMsg.fileName || 'Video Clip'}
                            </button>
                            <button
                              type="button"
                              onClick={() => triggerFileDownload(rawMsg.attachment || rawMsg.mediaUrl, rawMsg.fileName || 'video.mp4')}
                              className="inline-flex items-center gap-1 text-[#25d366] font-semibold cursor-pointer flex-shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Non-Image Document / PDF Card (Never rendered as <img>) */}
                      {strictMediaKind === 'document' && (
                        <div
                          onClick={() => {
                            const src = rawMsg.attachment || rawMsg.mediaUrl;
                            if (!src) return;
                            const extUpper = String(fileExt || '').toUpperCase();
                            const isPdf = rawMsg.mimeType === 'application/pdf' || extUpper === 'PDF' || String(src).startsWith('data:application/pdf');
                            const isText = ['TXT', 'MD', 'CSV', 'JSON', 'CPP', 'C', 'H', 'PY', 'JS', 'JSX', 'TS', 'TSX', 'HTML', 'CSS', 'SQL', 'JAVA'].includes(extUpper);
                            setPreviewFileViewer({
                              kind: isPdf ? 'pdf' : isText ? 'text' : 'document',
                              src,
                              fileName: rawMsg.fileName || 'Document',
                              fileExt: extUpper || 'FILE',
                              fileSize: rawMsg.fileSize || '',
                              previewText: isText ? decodeTextFromDataUrl(src) : '',
                            });
                          }}
                          className="mb-2 p-2.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/10 flex items-center justify-between gap-3 max-w-sm cursor-pointer hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`px-2 py-1.5 min-w-[38px] rounded-xl ${getExtBadgeColor(fileExt)} text-white flex items-center justify-center flex-shrink-0 shadow-xs text-[10.5px] font-bold tracking-wider`}>
                              {fileExt || <FileText className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0 text-left">
                              <span className="text-[13px] font-semibold block truncate">
                                {rawMsg.fileName || 'Attachment'}
                              </span>
                              <span className="text-[11px] opacity-75 font-numeric block">
                                {fileExt ? `${fileExt}${rawMsg.fileSize ? ` • ${rawMsg.fileSize}` : ''}` : (rawMsg.fileSize || 'Document')}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerFileDownload(rawMsg.attachment || rawMsg.mediaUrl, rawMsg.fileName || 'download');
                            }}
                            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 flex-shrink-0 cursor-pointer"
                            title="Download file"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Real Audio Player (.mp3 / .wav / Voice Notes) */}
                      {strictMediaKind === 'audio' && (
                        <AudioPlayerBubble
                          src={rawMsg.audio_url || rawMsg.mediaUrl || rawMsg.attachment}
                          duration={rawMsg.audio_duration || rawMsg.duration}
                        />
                      )}

                      {/* Clean Self-Contained 16:9 YouTube Study Video Card + Comments Pill */}
                      {msg.youtubeVideo && (
                        <div
                          onClick={() => setPlayingChatVideo({ ...msg.youtubeVideo, msgId: rawMsg.id })}
                          className="mb-1.5 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/5 dark:bg-[#111b21] max-w-xs cursor-pointer group hover:border-rose-500/50 transition-all text-left"
                        >
                          <div className="relative aspect-video bg-black">
                            <img
                              src={msg.youtubeVideo.thumbnail || `https://i.ytimg.com/vi/${msg.youtubeVideo.videoId}/hqdefault.jpg`}
                              alt={msg.youtubeVideo.title}
                              className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition-colors">
                              <div className="w-11 h-11 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </div>
                            </div>
                          </div>
                          <div className="p-2.5">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-rose-500 uppercase tracking-wider">
                                <YoutubeIcon className="w-3.5 h-3.5" />
                                <span>YouTube</span>
                              </div>
                              <span className="font-numeric px-2 py-0.5 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[10.5px] font-semibold text-[#54656f] dark:text-[#aebac1]">
                                Comments ({Array.isArray(rawMsg.ytComments) ? rawMsg.ytComments.length : 0})
                              </span>
                            </div>
                            <h5 className="text-[13px] font-bold leading-snug line-clamp-2">
                              {msg.youtubeVideo.title}
                            </h5>
                            {msg.youtubeVideo.channelTitle && (
                              <p className="text-[11px] opacity-70 mt-0.5 truncate">
                                {msg.youtubeVideo.channelTitle}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Contact Card (Privacy-first @username) */}
                      {msg.contactCard && (
                        <div className="mb-2 p-3 rounded-xl bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/10 flex items-center justify-between gap-3 w-full max-w-full sm:min-w-[220px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#029eb4] text-white flex items-center justify-center font-bold text-[15px] flex-shrink-0">
                              {msg.contactCard.name?.charAt(0) || 'U'}
                            </div>
                            <div className="min-w-0 text-left">
                              <span className="text-[14px] font-semibold block truncate">
                                {msg.contactCard.name}
                              </span>
                              <span className="text-[12px] text-[#029eb4] dark:text-sky-400 font-medium block truncate">
                                {msg.contactCard.phoneOrHandle}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNewChat && onNewChat()}
                            className="px-2.5 py-1 rounded-lg bg-[#029eb4]/20 hover:bg-[#029eb4]/30 text-[#029eb4] dark:text-sky-300 text-[11.5px] font-bold cursor-pointer transition-colors flex-shrink-0"
                          >
                            Message
                          </button>
                        </div>
                      )}

                      {/* Interactive Poll Card */}
                      {msg.poll && (
                        <div className="mb-2 p-3.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/10 space-y-2.5 w-full max-w-sm sm:min-w-[240px] text-left">
                          <div className="flex items-start gap-2">
                            <BarChart2 className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                            <div>
                              <h4 className="text-[14.5px] font-bold">{msg.poll.question}</h4>
                              <p className="text-[11px] opacity-75">
                                {msg.poll.allowMultiple ? 'Select one or more' : 'Select one'}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            {msg.poll.options?.map((opt) => {
                              const votedList = pollVotes[msg.id] || [];
                              const isVoted = votedList.includes(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleVotePoll(msg.id, opt.id, msg.poll.allowMultiple)}
                                  className={`w-full p-2.5 rounded-xl border text-left transition-all relative overflow-hidden cursor-pointer ${
                                    isVoted ? 'border-amber-500 bg-amber-500/15' : 'border-black/10 dark:border-white/10'
                                  }`}
                                >
                                  <div className="relative z-10 flex items-center justify-between text-[13px]">
                                    <span className="font-medium">{opt.text}</span>
                                    <span className="text-[11.5px] opacity-80">{isVoted ? '✓ 1 vote' : '0'}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Rich Event Card (Maps Mini-Preview + Directions + RSVP + Google Calendar/CalDAV .ics) */}
                      {msg.event && (() => {
                        const evt = msg.event;
                        const rsvp = evt.rsvp || { going: [], maybe: [], decline: [] };
                        const hasCoords = Number.isFinite(Number(evt.lat)) && Number.isFinite(Number(evt.lng));
                        const directionsUrl = getGoogleMapsDirectionsUrl({
                          lat: evt.lat,
                          lng: evt.lng,
                          location: evt.location,
                        });
                        const startDt = evt.date ? `${evt.date}T${evt.time || '18:00'}:00` : new Date().toISOString();
                        const endDtObj = new Date(startDt);
                        const endDtIso = !Number.isNaN(endDtObj.getTime())
                          ? new Date(endDtObj.getTime() + 60 * 60000).toISOString()
                          : new Date(Date.now() + 3600000).toISOString();

                        return (
                          <div className="mb-2 p-3.5 rounded-xl bg-black/5 dark:bg-white/10 border border-purple-500/30 space-y-2.5 w-full max-w-sm sm:min-w-[270px] text-left">
                            <div className="flex items-start gap-2.5">
                              <div className="p-2 rounded-xl bg-purple-600 text-white flex-shrink-0">
                                <CalendarIcon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-[14.5px] font-bold leading-snug">{evt.title}</h4>
                                <p className="text-[12px] text-purple-600 dark:text-purple-300 font-semibold font-numeric">
                                  📅 {evt.date} at {evt.time}
                                </p>
                              </div>
                            </div>

                            {evt.description && (
                              <p className="text-[12px] opacity-85 leading-relaxed select-text">
                                {evt.description}
                              </p>
                            )}

                            {evt.location && (
                              <div className="flex items-center justify-between gap-2 text-[12px] opacity-90">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <MapPin className="w-3.5 h-3.5 flex-shrink-0 text-emerald-500" />
                                  <span className="truncate">{evt.location}</span>
                                </div>
                                <a
                                  href={directionsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#111b21] text-[#0055ff] dark:text-sky-400 text-[11px] font-semibold flex items-center gap-1 flex-shrink-0 hover:underline"
                                >
                                  <Navigation className="w-3 h-3" />
                                  <span>Directions</span>
                                </a>
                              </div>
                            )}

                            {hasCoords && (
                              <InteractiveMapView
                                lat={evt.lat}
                                lng={evt.lng}
                                label={evt.location || evt.title}
                                heightClass="h-32"
                              />
                            )}

                            {/* RSVP Buttons */}
                            <div className="flex items-center gap-1.5 pt-0.5">
                              {[
                                { id: 'going', label: 'Going' },
                                { id: 'maybe', label: 'Maybe' },
                                { id: 'decline', label: 'Decline' },
                              ].map((choice) => {
                                const list = Array.isArray(rsvp[choice.id]) ? rsvp[choice.id] : [];
                                return (
                                  <button
                                    key={choice.id}
                                    type="button"
                                    onClick={() => onRsvpEvent?.(chat.id, rawMsg.id, choice.id)}
                                    className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                      list.length > 0
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-white/70 dark:bg-[#111b21]/70 border-black/10 dark:border-white/15 hover:border-purple-500'
                                    }`}
                                  >
                                    {choice.label}{list.length > 0 ? ` (${list.length})` : ''}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Google Calendar + CalDAV .ics Export */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (googleToken) {
                                    try {
                                      const cal = await createGoogleCalendarEvent({
                                        accessToken: googleToken,
                                        summary: evt.title,
                                        description: evt.description || 'Shared in Nexo Chat',
                                        location: evt.location || '',
                                        startDateTime: startDt,
                                        endDateTime: endDtIso,
                                      });
                                      if (cal?.htmlLink) {
                                        window.open(cal.htmlLink, '_blank', 'noopener,noreferrer');
                                        return;
                                      }
                                    } catch {}
                                  }
                                  const tplUrl = buildGoogleCalendarTemplateUrl({
                                    title: evt.title,
                                    startDateTime: startDt,
                                    endDateTime: endDtIso,
                                    details: evt.description || '',
                                    location: evt.location || '',
                                  });
                                  window.open(tplUrl, '_blank', 'noopener,noreferrer');
                                }}
                                className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0055ff] hover:bg-[#0044cc] text-white text-[11px] font-semibold text-center cursor-pointer"
                              >
                                Sync to Google Calendar / CalDAV
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadCaldavIcs(evt)}
                                className="py-1.5 px-2.5 rounded-lg bg-white/80 dark:bg-[#111b21] border border-black/10 dark:border-white/15 text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:text-[#00a884]"
                              >
                                <Download className="w-3 h-3" />
                                <span>Download .ics (CalDAV)</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Location Bubble (Maps JS + Roads API Nearest Road Snapped Pin) */}
                      {locationObj && (
                        <div className="mb-2 rounded-xl overflow-hidden bg-black/5 dark:bg-white/10 border border-emerald-500/30 w-full max-w-sm sm:min-w-[260px] text-left">
                          <InteractiveMapView
                            lat={locationObj.lat}
                            lng={locationObj.lng}
                            label={locationObj.label || locationObj.snappedAddress}
                            heightClass="h-36"
                          />
                          <div className="p-2.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-bold truncate">
                                  {locationObj.label || 'Shared Location'}
                                </p>
                                <p className="text-[11.5px] opacity-80 truncate">
                                  {locationObj.snappedAddress || `${Number(locationObj.lat).toFixed(5)}, ${Number(locationObj.lng).toFixed(5)}`}
                                </p>
                              </div>
                              <MapPin className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                            </div>
                            <a
                              href={getOpenInGoogleMapsUrl(locationObj)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full py-1.5 px-3 rounded-lg bg-[#00a884] hover:bg-[#008f6f] text-white text-[12px] font-bold flex items-center justify-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open in Google Maps</span>
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Scheduled Delivery Tag */}
                      {msg.isScheduledDelivery && (
                        <div className="flex items-center gap-1 text-[11px] font-semibold opacity-80 mb-1">
                          <Clock className="w-3 h-3" />
                          <span>Scheduled Delivery</span>
                        </div>
                      )}

                      {/* Inline Message Editor OR Rendered Text & Code Blocks */}
                      {isEditing ? (
                        <div className="min-w-[240px] sm:min-w-[320px] space-y-2 py-1">
                          <textarea
                            rows={3}
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSaveEdit(msg);
                              } else if (e.key === 'Escape') {
                                setEditingMsgId(null);
                              }
                            }}
                            className="w-full p-2.5 rounded-xl bg-white dark:bg-[#111b21] text-[#111b21] dark:text-white text-[13.5px] border border-[#0055ff] focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="px-2.5 py-1 rounded-lg bg-black/10 text-[12px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(msg)}
                              className="px-3 py-1 rounded-lg bg-[#00a884] text-white text-[12px] font-bold cursor-pointer"
                            >
                              Save Edit
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {scamAnalysis.isRisky && (
                            <div className="mb-1.5 rounded-lg bg-rose-500/12 dark:bg-rose-500/20 border border-rose-500/35 px-2.5 py-1.5 text-[11.5px] text-rose-700 dark:text-rose-300 select-none">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold flex items-center gap-1">
                                  <span>⚠️ Potential Scam / Phishing Alert</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedScamTooltipId(expandedScamTooltipId === rawMsg.id ? null : rawMsg.id);
                                  }}
                                  className="text-[10.5px] font-semibold underline cursor-pointer flex-shrink-0"
                                >
                                  {expandedScamTooltipId === rawMsg.id ? 'Hide' : 'Why?'}
                                </button>
                              </div>
                              {expandedScamTooltipId === rawMsg.id && (
                                <ul className="mt-1 list-disc list-inside text-[11px] space-y-0.5 text-rose-800 dark:text-rose-200">
                                  {scamAnalysis.reasons.map((r, rIdx) => (
                                    <li key={rIdx}>{r}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {rawMsg.dialogflowIntent && (
                            <div className="mb-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#0055ff]/12 dark:bg-sky-500/20 text-[#0055ff] dark:text-sky-300 text-[10.5px] font-bold">
                              <IntentIcon className="w-3 h-3" />
                              <span>
                                Intent: {rawMsg.dialogflowIntent.label} • {rawMsg.dialogflowIntent.confidencePct || 95}% confidence
                              </span>
                            </div>
                          )}

                          {activeDisplayText && (
                            <div className={`text-[14px] leading-[1.38] break-words space-y-1 select-text cursor-text ${rawMsg.image ? 'px-2 pt-1' : ''}`}>
                              {segments.map((seg, idx) =>
                                seg.type === 'code' ? (
                                  <CodeBlock
                                    key={idx}
                                    language={seg.language}
                                    code={seg.code}
                                    onExplainCode={(codeStr) =>
                                      setAiMessageContext({ text: codeStr, mode: 'explain_code' })
                                    }
                                  />
                                ) : (
                                  <div key={idx} className="space-y-0.5">
                                    {formatChatContent(
                                      seg.content,
                                      isUnknownSender && !isMe
                                        ? (clickedUrl) => setPendingExternalUrl(clickedUrl)
                                        : null
                                    )}
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          {Array.isArray(rawMsg.quickReplies) && rawMsg.quickReplies.length > 0 && (
                            <div className="mt-2 pt-1.5 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-1.5">
                              {rawMsg.quickReplies.map((chip) => (
                                <button
                                  key={chip.id || chip.label}
                                  type="button"
                                  onClick={() => {
                                    if (chip.action && onQuickActionNavigate) {
                                      onQuickActionNavigate(chip.action);
                                    }
                                    if (chip.prompt) {
                                      onSendMessage?.({ text: chip.prompt });
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-white/85 dark:bg-[#111b21] border border-[#0055ff]/30 text-[#0055ff] dark:text-sky-300 text-[11px] font-semibold hover:bg-[#0055ff] hover:text-white transition-colors cursor-pointer"
                                >
                                  {chip.label}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Translation Tag + Compact Bottom-Right Metadata (Hidden when pure image uses overlaid pill) */}
                          {!hasImageOnly && (
                          <div className={`flex items-center justify-end gap-1.5 text-[10.5px] opacity-85 select-none mt-1 flex-wrap ${rawMsg.image ? 'px-2 pb-1' : ''}`}>
                            {transState && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTranslate(msg);
                                }}
                                className="text-[10px] font-semibold text-[#0055ff] dark:text-sky-400 underline mr-auto cursor-pointer"
                              >
                                {transState.showTranslated
                                  ? `${t('translatedLabel')} (${currentLanguageObj?.native || language}) • ${t('showOriginal')}`
                                  : t('translate')}
                              </button>
                            )}

                            {localizedRawText && !transState && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTranslate(msg);
                                }}
                                disabled={translatingMsgId === msg.id}
                                title={`${t('translate')} → ${currentLanguageObj?.name || 'App Language'}`}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold opacity-70 hover:opacity-100 hover:text-[#0055ff] dark:hover:text-sky-400 cursor-pointer transition-opacity mr-1"
                              >
                                {translatingMsgId === msg.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Languages className="w-3 h-3" />
                                )}
                                <span className="hidden sm:inline">{t('translate')}</span>
                              </button>
                            )}

                            {chat.id === 'bot_nexo_ai' && !isMe && activeDisplayText && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  try {
                                    navigator.clipboard?.writeText(activeDisplayText);
                                    setCopiedMsgId(msg.id);
                                    setTimeout(() => setCopiedMsgId(null), 2000);
                                  } catch {}
                                }}
                                title="Copy Nexo AI reply"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 hover:bg-[#0055ff]/15 hover:text-[#0055ff] dark:hover:text-sky-400 cursor-pointer transition-colors mr-1"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-500" />
                                    <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            )}

                            {(rawMsg.isEdited || rawMsg.is_edited) && (
                              <span className="italic opacity-75 mr-0.5 select-none">
                                edited
                              </span>
                            )}
                            {msg.isStarred && (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-500">
                                <Star className="w-3 h-3 fill-amber-500 inline" />
                                {msg.bookmarkCategory && (
                                  <span className="text-[10px]">{msg.bookmarkCategory}</span>
                                )}
                              </span>
                            )}
                            <span className="font-numeric">{displayTime}</span>
                            {isMe && !chat.isSelfChat && (
                              <span>
                                {msg.read ? (
                                  <CheckCheck className="w-[14px] h-[14px] inline" style={{ color: 'var(--outgoing-tick-color, #53bdeb)' }} />
                                ) : (
                                  <Check className="w-[14px] h-[14px] opacity-75 inline" />
                                )}
                              </span>
                            )}
                          </div>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {/* Bubble Actions on Hover (Star + Tag, Edit Anytime, AI Explain/Interview, Reply, Delete) */}
                  {!isDeletedForEveryone && !isEditing && (
                    <div className="opacity-0 group-hover:opacity-100 absolute -top-3.5 right-2 flex items-center gap-0.5 p-0.5 rounded-full bg-white dark:bg-[#374248] shadow border border-slate-200 dark:border-white/10 text-[#54656f] dark:text-[#aebac1] transition-opacity z-10">
                      {/* Star / Bookmark with Category */}
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (msg.isStarred) {
                              onToggleStarMessage(chat.id, msg.id);
                            } else {
                              setTagPickerMsgId(tagPickerMsgId === msg.id ? null : msg.id);
                            }
                          }}
                          className={`p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${
                            msg.isStarred ? 'text-amber-500' : 'hover:text-amber-500'
                          }`}
                          title={msg.isStarred ? 'Remove bookmark' : 'Bookmark to Resource Vault'}
                        >
                          <Star className={`w-3.5 h-3.5 ${msg.isStarred ? 'fill-amber-500' : ''}`} />
                        </button>

                        {tagPickerMsgId === msg.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 bottom-7 z-50 bg-white dark:bg-[#202c33] rounded-xl shadow-xl border border-slate-200 dark:border-white/10 p-1.5 flex items-center gap-1 whitespace-nowrap animate-fadeIn"
                          >
                            {['#DSA', '#Placement', '#Notes', '#Important'].map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => {
                                  onToggleStarMessage(chat.id, msg.id, tag);
                                  setTagPickerMsgId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#0055ff] hover:text-white text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Edit Sent Message Anytime (No 15-min limit) */}
                      {isMe && msg.text && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingMsgId(msg.id);
                            setEditDraft(msg.text);
                          }}
                          className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#0055ff] cursor-pointer"
                          title="Edit message (no time limit)"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* AI Placement Assistant (Interview Answer / Explain Logic) */}
                      {msg.text && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const hasCode = msg.text.includes('```');
                            setAiMessageContext({
                              text: msg.text,
                              mode: hasCode ? 'explain_code' : 'interview_answer',
                            });
                          }}
                          className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#7b2cbf] cursor-pointer"
                          title="AI: Explain Logic / Convert to Interview Answer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* One-Click Translate Message */}
                      {localizedRawText && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleTranslate(msg);
                          }}
                          className={`p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#00a884] cursor-pointer ${
                            transState?.showTranslated ? 'text-[#00a884]' : ''
                          }`}
                          title={`${t('translate')} (${currentLanguageObj?.name || language})`}
                        >
                          {translatingMsgId === msg.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Languages className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      {/* Reply */}
                      <button
                        onClick={() => setReplyingTo({ id: msg.id, sender: isMe ? 'You' : (msg.senderName || chat.name), text: msg.text })}
                        className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#00a884] cursor-pointer"
                        title="Reply"
                      >
                        <CornerUpLeft className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => onPromptDeleteMessage(msg, chat.id)}
                        className="p-1 rounded-full hover:bg-rose-50 dark:hover:bg-rose-500/20 hover:text-rose-500 cursor-pointer"
                        title="Delete message"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        {chat.typing && (
          <div className="flex justify-start pt-1 animate-fadeIn">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl rounded-tl-xs bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] shadow-bubble border border-black/5 dark:border-white/5 text-[13px]">
              {chat.id === 'bot_nexo_ai' ? (
                <NexoAiAvatar className="w-5 h-5 flex-shrink-0 animate-pulse" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] animate-pulse flex-shrink-0" />
              )}
              <span className="font-medium text-[#54656f] dark:text-[#aebac1]">
                {chat.id === 'bot_nexo_ai' ? 'Nexo AI is typing...' : `${displayChat.name} is typing...`}
              </span>
              <span className="inline-flex items-center gap-0.5 ml-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#EC4899] animate-bounce [animation-delay:300ms]" />
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 3. Composer */}
      <Composer
        onSendMessage={onSendMessage}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        chat={chat}
        focusMode={focusMode}
        onScheduleMessage={onScheduleMessage}
        allChats={allChats}
        currentUser={currentUser}
      />

      {/* Contextual AI Placement Assistant Modal */}
      {aiMessageContext && (
        <AiToneModal
          initialText={aiMessageContext.text}
          initialMode={aiMessageContext.mode}
          onClose={() => setAiMessageContext(null)}
        />
      )}

      {/* Scam Shield External Link Confirmation Modal for Untrusted Senders */}
      {pendingExternalUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-2xl p-5 shadow-2xl border border-amber-500/35 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[16px] font-bold text-[#111b21] dark:text-white">
                  Verify External Link
                </h3>
                <p className="text-[13px] text-[#54656f] dark:text-[#aebac1] mt-1">
                  This message is from an unknown sender. Verify the domain carefully before opening:
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] font-mono text-rose-600 dark:text-rose-400 break-all select-text">
              {pendingExternalUrl}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingExternalUrl(null)}
                className="px-4 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] font-semibold text-[#111b21] dark:text-white hover:opacity-90 cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={pendingExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingExternalUrl(null)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Link Anyway</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen In-Chat File Preview Viewer (Video, PDF, Text/Code, Documents) */}
      {previewFileViewer && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col animate-fadeIn"
          onClick={() => setPreviewFileViewer(null)}
        >
          <div
            className="px-4 py-3 flex items-center justify-between bg-black/80 border-b border-white/10 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${getExtBadgeColor(previewFileViewer.fileExt)}`}>
                {previewFileViewer.fileExt}
              </span>
              <span className="text-[14px] font-semibold truncate">{previewFileViewer.fileName}</span>
              {previewFileViewer.fileSize && (
                <span className="text-[12px] text-slate-400 font-numeric flex-shrink-0">
                  {previewFileViewer.fileSize}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerFileDownload(previewFileViewer.src, previewFileViewer.fileName)}
                className="px-3 py-1.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewFileViewer(null)}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center p-4 overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {previewFileViewer.kind === 'video' ? (
              <video
                controls
                autoPlay
                playsInline
                src={previewFileViewer.src}
                className="max-h-[82vh] max-w-full rounded-xl bg-black"
              />
            ) : previewFileViewer.kind === 'pdf' ? (
              <iframe
                src={previewFileViewer.src}
                title={previewFileViewer.fileName}
                className="w-full max-w-4xl h-[82vh] rounded-xl bg-white border-0"
              />
            ) : previewFileViewer.kind === 'text' ? (
              <pre className="w-full max-w-4xl max-h-[82vh] p-5 rounded-xl bg-[#0d1117] text-slate-200 font-mono text-[13px] overflow-auto whitespace-pre-wrap break-words border border-white/10 select-text">
                {previewFileViewer.previewText || 'File ready to download.'}
              </pre>
            ) : (
              <div className="p-8 rounded-2xl bg-[#111b21] border border-white/10 text-center space-y-4 max-w-sm">
                <div className={`w-16 h-16 rounded-2xl ${getExtBadgeColor(previewFileViewer.fileExt)} text-white font-bold text-[16px] flex items-center justify-center mx-auto`}>
                  {previewFileViewer.fileExt}
                </div>
                <h4 className="text-[16px] font-bold text-white break-words">{previewFileViewer.fileName}</h4>
                <button
                  type="button"
                  onClick={() => triggerFileDownload(previewFileViewer.src, previewFileViewer.fileName)}
                  className="px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download File</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Zoomable Image Lightbox Overlay */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col animate-fadeIn select-none"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="px-4 py-3 flex items-center justify-between bg-black/70 border-b border-white/10 text-white z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[14px] font-semibold truncate">{lightboxImage.fileName}</span>
              {lightboxImage.isHd && (
                <span className="px-1.5 py-0.5 rounded bg-[#00a884]/25 text-[#00a884] text-[10px] font-bold border border-[#00a884]/50">
                  HD
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-[12px] font-numeric min-w-[44px] text-center">
                {Math.round(lightboxZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.min(4, +(z + 0.5).toFixed(2)))}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                }}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                title="Reset 100%"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <a
                href={lightboxImage.src}
                download={lightboxImage.fileName}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-full hover:bg-rose-500/30 text-white cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center overflow-hidden p-4"
            onMouseDown={(e) => {
              if (lightboxZoom <= 1) return;
              e.stopPropagation();
              setIsLightboxDragging(true);
              lightboxDragStartRef.current = { x: e.clientX - lightboxPan.x, y: e.clientY - lightboxPan.y };
            }}
            onMouseMove={(e) => {
              if (!isLightboxDragging) return;
              setLightboxPan({
                x: e.clientX - lightboxDragStartRef.current.x,
                y: e.clientY - lightboxDragStartRef.current.y,
              });
            }}
            onMouseUp={() => setIsLightboxDragging(false)}
            onMouseLeave={() => setIsLightboxDragging(false)}
          >
            <img
              src={lightboxImage.src}
              alt={lightboxImage.fileName}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (lightboxZoom > 1) {
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                } else {
                  setLightboxZoom(2.5);
                }
              }}
              draggable={false}
              style={{
                transform: `translate3d(${lightboxPan.x}px, ${lightboxPan.y}px, 0) scale(${lightboxZoom})`,
                cursor: lightboxZoom > 1 ? (isLightboxDragging ? 'grabbing' : 'grab') : 'zoom-in',
              }}
              className="max-h-[85vh] max-w-[92vw] object-contain rounded-lg transition-transform duration-150 select-none"
            />
          </div>
        </div>
      )}

      {/* Playable Shared YouTube Video & Live Synced Comments Modal */}
      {playingChatVideo && (() => {
        const liveMsg = (chat?.messages || []).find((m) => m.id === playingChatVideo.msgId);
        const commentsList = Array.isArray(liveMsg?.ytComments) ? liveMsg.ytComments : [];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div className="w-full max-w-3xl bg-[#111b21] rounded-3xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[92vh]">
              <div className="px-5 py-3.5 bg-[#202c33] flex items-center justify-between gap-3 flex-shrink-0">
                <div className="min-w-0">
                  <h4 className="text-[15px] font-bold text-white truncate">{playingChatVideo.title}</h4>
                  <p className="text-[12px] text-[#8696a0] truncate">{playingChatVideo.channelTitle || 'YouTube Study Video'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPlayingChatVideo(null);
                    setYtCommentDraft('');
                  }}
                  className="p-1.5 rounded-full hover:bg-white/10 text-[#aebac1] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="aspect-video bg-black flex-shrink-0">
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube.com/embed/${playingChatVideo.videoId}?autoplay=1`}
                  title={playingChatVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              {/* Live Comments Section */}
              <div className="flex-1 flex flex-col min-h-0 bg-[#111b21]">
                <div className="px-5 py-2.5 border-b border-[#222e35] flex items-center justify-between">
                  <span className="text-[13px] font-bold text-white">
                    Comments (<span className="font-numeric">{commentsList.length}</span>)
                  </span>
                  <span className="text-[11px] text-[#00a884] font-medium">Synced live across devices</span>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5 max-h-48">
                  {commentsList.length === 0 ? (
                    <p className="text-[12.5px] text-[#8696a0] text-center py-4">
                      No comments yet. Discuss timestamps or takeaways below!
                    </p>
                  ) : (
                    commentsList.map((cmt) => (
                      <div key={cmt.id} className="flex items-start gap-2.5">
                        <AvatarIcon size="xs" name={cmt.authorName || 'Peer'} avatar={cmt.authorAvatar} />
                        <div className="flex-1 min-w-0 bg-[#202c33] rounded-xl px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-bold text-[#00a884] truncate">
                              {cmt.authorName} ({cmt.authorUsername || '@peer'})
                            </span>
                            <span className="text-[10.5px] text-[#8696a0] font-numeric flex-shrink-0">
                              {cmt.time}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#e9edef] mt-0.5 select-text break-words">
                            {cmt.text}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = ytCommentDraft.trim();
                    if (!trimmed) return;
                    onAddYoutubeComment?.(chat.id, playingChatVideo.msgId, playingChatVideo.videoId, trimmed);
                    setYtCommentDraft('');
                  }}
                  className="p-3 bg-[#202c33] border-t border-[#222e35] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={ytCommentDraft}
                    onChange={(e) => setYtCommentDraft(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 px-3.5 py-2 rounded-full bg-[#111b21] text-[13px] text-white placeholder-[#8696a0] border border-[#2a3942] focus:outline-none focus:border-[#00a884]"
                  />
                  <button
                    type="submit"
                    disabled={!ytCommentDraft.trim()}
                    className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-45 text-white text-[12.5px] font-semibold cursor-pointer"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </div>
        );
      })()}
    </main>
  );
}
