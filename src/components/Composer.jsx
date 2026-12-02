import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Smile, 
  Wand2, 
  Clock, 
  Image as ImageIcon, 
  X, 
  Mic, 
  Paperclip,
  FileText,
  Camera,
  Headphones,
  User,
  BarChart2,
  Calendar,
  Trash2,
  Code2,
  Check,
  Loader2,
  Crop,
  SlidersHorizontal,
  Type,
  Download,
  Plus,
  MapPin,
  Navigation
} from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import AiToneModal from './AiToneModal';
import ScheduleModal from './ScheduleModal';
import CameraCaptureModal from './CameraCaptureModal';
import CreatePollModal from './CreatePollModal';
import CreateEventModal from './CreateEventModal';
import ShareContactModal from './ShareContactModal';
import InteractiveMapView from './InteractiveMapView';
import { useLanguage } from '../contexts/LanguageContext';
import { BUILTIN_GIFS, BUILTIN_STICKERS, SEARCHABLE_EMOJIS } from '../data/animatedMedia';
import { VSCODE_LANGUAGES, getGhostSuggestion } from '../utils/codeAutocomplete';
import { CAMPUS_DEFAULT_COORDS, snapToNearestRoad } from '../utils/mapsAndCaldav';

function formatExactFileSize(bytes) {
  if (bytes === undefined || bytes === null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64DataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function decodeBase64DataUrlText(dataUrl) {
  try {
    const idx = String(dataUrl || '').indexOf(',');
    if (idx === -1) return '';
    const base64 = dataUrl.slice(idx + 1);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 120000));
  } catch {
    return '';
  }
}

const TEXT_CODE_EXTS = new Set([
  'TXT', 'MD', 'CSV', 'JSON', 'CPP', 'C', 'H', 'HPP', 'PY', 'JS', 'JSX',
  'TS', 'TSX', 'HTML', 'CSS', 'SQL', 'JAVA', 'XML', 'YAML', 'YML', 'SH', 'LOG',
]);

function classifyPreviewKind(file) {
  const mime = String(file?.type || '').toLowerCase();
  const ext = getFileExtension(file?.name || '');
  if (mime.startsWith('image/') || ['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF'].includes(ext)) return 'image';
  if (mime.startsWith('video/') || ['MP4', 'WEBM', 'MOV', 'MKV'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['MP3', 'WAV', 'OGG', 'M4A'].includes(ext)) return 'audio';
  if (mime === 'application/pdf' || ext === 'PDF') return 'pdf';
  if (mime.startsWith('text/') || mime === 'application/json' || TEXT_CODE_EXTS.has(ext)) return 'text';
  return 'document';
}

function getFileExtension(name) {
  if (!name || !name.includes('.')) return 'FILE';
  return name.split('.').pop().toUpperCase().slice(0, 6);
}

function processImageWithCanvas(srcUrl, isHd, options = {}) {
  return new Promise((resolve) => {
    const hasEdits =
      Boolean(options.croppedSquare) ||
      (options.filterMode && options.filterMode !== 'none') ||
      Boolean(options.overlayText && options.overlayText.trim());

    const img = new Image();
    img.onload = () => {
      const sWidthOrig = img.width || 1920;
      const sHeightOrig = img.height || 1080;

      // Preserve crisp original PNG/JPEG Data URL verbatim in HD Mode when <= 2.5 MB, <= 3840px, and unedited
      if (
        isHd &&
        !hasEdits &&
        typeof srcUrl === 'string' &&
        srcUrl.startsWith('data:image/') &&
        srcUrl.length <= 3_400_000 &&
        sWidthOrig <= 3840 &&
        sHeightOrig <= 3840
      ) {
        return resolve({
          dataUrl: srcUrl,
          width: sWidthOrig,
          height: sHeightOrig,
          approxSize: formatExactFileSize(Math.round((srcUrl.length * 3) / 4)),
        });
      }

      const maxDim = isHd ? 3840 : 1920;
      const quality = isHd ? 0.94 : 0.88;
      let sx = 0;
      let sy = 0;
      let sWidth = sWidthOrig;
      let sHeight = sHeightOrig;

      if (options.croppedSquare) {
        const minSide = Math.min(sWidth, sHeight);
        sx = Math.round((sWidth - minSide) / 2);
        sy = Math.round((sHeight - minSide) / 2);
        sWidth = minSide;
        sHeight = minSide;
      }

      let width = sWidth;
      let height = sHeight;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (options.filterMode === 'vivid') ctx.filter = 'contrast(1.12) saturate(1.22)';
      else if (options.filterMode === 'bw') ctx.filter = 'grayscale(1) contrast(1.08)';
      else if (options.filterMode === 'warm') ctx.filter = 'sepia(0.22) saturate(1.12)';
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, width, height);

      if (options.overlayText && options.overlayText.trim()) {
        ctx.filter = 'none';
        const fontSize = Math.max(20, Math.round(height * 0.045));
        ctx.font = `600 ${fontSize}px "Segoe UI Variable Display", "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, height - fontSize * 2.2, width, fontSize * 2.2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(options.overlayText.trim(), width / 2, height - fontSize * 0.75);
      }

      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve({
        dataUrl,
        width,
        height,
        approxSize: formatExactFileSize(Math.round((dataUrl.length * 3) / 4)),
      });
    };
    img.onerror = () => resolve({ dataUrl: srcUrl, width: 0, height: 0, approxSize: '' });
    img.src = srcUrl;
  });
}

export default function Composer({
  onSendMessage,
  replyingTo,
  onCancelReply,
  chat,
  focusMode,
  onScheduleMessage,
  allChats = [],
  currentUser = null
}) {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageMeta, setImageMeta] = useState(null);
  const [pendingAttachment, setPendingAttachment] = useState(null);

  // Universal Pre-Send Media & File Preview Modal State
  const [hdPreviewModal, setHdPreviewModal] = useState(null);
  const [showOverlayTextBar, setShowOverlayTextBar] = useState(false);
  const [processingHdImage, setProcessingHdImage] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(false);

  // Built-in VS Code-Style Code Snippet Composer
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeLang, setCodeLang] = useState('cpp');
  const [codeContent, setCodeContent] = useState('');
  const [codeCursorPos, setCodeCursorPos] = useState(0);
  const [pendingCodeBlock, setPendingCodeBlock] = useState(null);
  const codeTextareaRef = useRef(null);

  const textInputRef = useRef(null);

  // Modals & Popovers
  const [showToneModal, setShowToneModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [activeEmojiTab, setActiveEmojiTab] = useState('emojis');
  const [pickerSearch, setPickerSearch] = useState('');

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('nexo-draft-change', { detail: { chatId: chat?.id, text } }));
  }, [text, chat?.id]);

  useEffect(() => {
    const handleResumeDraft = (ev) => {
      const d = ev?.detail;
      if (d && (!d.chatId || d.chatId === chat?.id) && typeof d.text === 'string' && d.text.trim()) {
        setText(d.text);
      }
    };
    window.addEventListener('nexo-apply-draft', handleResumeDraft);
    return () => window.removeEventListener('nexo-apply-draft', handleResumeDraft);
  }, [chat?.id]);

  // Sub-modals for attachments
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locSharingState, setLocSharingState] = useState({
    loading: false,
    lat: CAMPUS_DEFAULT_COORDS.lat,
    lng: CAMPUS_DEFAULT_COORDS.lng,
    snapped: false,
    snappedAddress: CAMPUS_DEFAULT_COORDS.label,
    label: 'Live Location',
    note: '',
  });

  // Real Microphone Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const audioStreamRef = useRef(null);

  const photoInputRef = useRef(null);
  const addMorePhotoRef = useRef(null);
  const docInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const attachMenuRef = useRef(null);
  const emojiTrayRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target)) {
        setShowAttachMenu(false);
      }
      if (emojiTrayRef.current && !emojiTrayRef.current.contains(e.target)) {
        if (!e.target.closest('#emoji-toggle-btn')) {
          setShowEmojiTray(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const formatRecordingTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      let mimeType = 'audio/webm';
      if (!MediaRecorder.isTypeSupported('audio/webm')) {
        if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
        else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg';
        else mimeType = '';
      }

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.warn('Microphone access error:', err);
    }
  };

  const stopAndSendRecording = () => {
    if (!mediaRecorderRef.current || !isRecording) return;
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }

    const currentDuration = recordingSeconds;
    mediaRecorderRef.current.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, {
        type: mediaRecorderRef.current.mimeType || 'audio/webm'
      });

      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const dur = currentDuration || 1;
        onSendMessage({
          text: '',
          audio_url: reader.result,
          audio_duration: dur,
          mediaType: 'audio',
          mediaUrl: reader.result,
          duration: dur,
          fileName: `Voice_${Date.now().toString().slice(-4)}.webm`,
          fileSize: formatExactFileSize(audioBlob.size),
        });
      };
      reader.readAsDataURL(audioBlob);

      setIsRecording(false);
      setRecordingSeconds(0);
    };

    mediaRecorderRef.current.stop();
  };

  const cancelRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.onstop = null;
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    audioChunksRef.current = [];
  };

  const handleSend = () => {
    if (!text.trim() && !imagePreview && !pendingAttachment && !pendingCodeBlock) return;

    const finalText = pendingCodeBlock
      ? `${text.trim() ? text.trim() + '\n' : ''}\`\`\`${pendingCodeBlock.language}\n${pendingCodeBlock.code}\n\`\`\``
      : text.trim();

    const payload = {
      text: finalText,
      image: imagePreview,
      quote: replyingTo ? { sender: replyingTo.sender, text: replyingTo.text } : null,
      attachment: pendingAttachment?.fileUrl || null,
      fileUrl: pendingAttachment?.fileUrl || null,
      url: pendingAttachment?.fileUrl || null,
      rawFile: pendingAttachment?.rawFile || null,
      mediaType: pendingAttachment?.type || (imagePreview ? 'image' : null),
      mimeType: pendingAttachment?.mimeType || (imagePreview ? 'image/jpeg' : null),
      fileName: pendingAttachment?.fileName || imageMeta?.fileName || null,
      fileSize: pendingAttachment?.fileSize || imageMeta?.fileSize || null,
      fileExt: pendingAttachment?.fileExt || imageMeta?.fileExt || null,
      isUncompressed: Boolean(pendingAttachment || imageMeta),
    };

    onSendMessage(payload);
    setText('');
    setImagePreview(null);
    setImageMeta(null);
    setPendingAttachment(null);
    setPendingCodeBlock(null);
    if (onCancelReply) onCancelReply();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Universal Pre-Send File/Media Preview Builder (Images HD default ON, Video, Audio, PDF, Text/Code, Docs)
  const loadFilesIntoPreviewModal = async (files, append = false) => {
    const fileList = Array.from(files || []).filter(Boolean);
    if (fileList.length === 0) return;

    const loaded = await Promise.all(
      fileList.map(async (file) => {
        const dataUrl = await readFileAsBase64DataUrl(file);
        const fallbackBlobUrl =
          !dataUrl && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(file)
            : null;
        const resolvedUrl = dataUrl || fallbackBlobUrl;
        if (!resolvedUrl) return null;
        const kind = classifyPreviewKind(file);
        const ext = getFileExtension(file.name);
        return {
          kind,
          rawFile: file,
          rawSrc: resolvedUrl,
          fileUrl: resolvedUrl,
          fileName: file.name || `File_${Date.now()}`,
          fileSize: formatExactFileSize(file.size),
          fileExt: ext,
          mimeType: file.type || 'application/octet-stream',
          isHd: kind === 'image',
          caption: text || '',
          filterMode: 'none',
          croppedSquare: false,
          overlayText: '',
          previewText:
            kind === 'text' && dataUrl
              ? decodeBase64DataUrlText(dataUrl)
              : kind === 'text' && typeof file.text === 'function'
              ? (await file.text().catch(() => '')).slice(0, 120000)
              : '',
        };
      })
    );

    const valid = loaded.filter(Boolean);
    if (valid.length === 0) return;
    setShowOverlayTextBar(false);
    setPreviewZoom(false);
    setHdPreviewModal((prev) => {
      if (append && prev?.items?.length) {
        const nextItems = [...prev.items, ...valid];
        return { items: nextItems, activeIndex: nextItems.length - valid.length };
      }
      return { items: valid, activeIndex: 0 };
    });
  };

  const handlePhotoVideoChange = async (e) => {
    const files = e.target.files;
    if (files?.length) {
      await loadFilesIntoPreviewModal(files, false);
      setShowAttachMenu(false);
    }
    e.target.value = '';
  };

  useEffect(() => {
    const handleDroppedFiles = async (ev) => {
      const files = Array.from(ev?.detail?.files || []);
      if (files.length === 0) return;
      await loadFilesIntoPreviewModal(files, false);
    };
    window.addEventListener('nexo-drop-files', handleDroppedFiles);
    return () => window.removeEventListener('nexo-drop-files', handleDroppedFiles);
  }, []);

  const handleConfirmSendHdImage = async (e) => {
    e?.preventDefault();
    const items = hdPreviewModal?.items || [];
    if (items.length === 0 || processingHdImage) return;
    setProcessingHdImage(true);
    try {
      for (const item of items) {
        if (item.kind === 'image') {
          const processed = await processImageWithCanvas(item.rawSrc, item.isHd, {
            filterMode: item.filterMode,
            croppedSquare: item.croppedSquare,
            overlayText: item.overlayText,
          });
          await onSendMessage({
            text: (item.caption || '').trim(),
            image: processed.dataUrl,
            mediaUrl: processed.dataUrl,
            mediaType: 'image',
            mimeType: processed.dataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
            is_hd: Boolean(item.isHd),
            fileName: item.fileName,
            fileSize: processed.approxSize || item.fileSize || undefined,
            fileExt: item.fileExt || 'JPG',
            rawFile: item.rawFile || null,
          });
        } else {
          const mediaKind =
            item.kind === 'video' ? 'video' : item.kind === 'audio' ? 'audio' : 'document';
          const srcUrl = item.fileUrl || item.rawSrc || null;
          await onSendMessage({
            text: (item.caption || '').trim(),
            attachment: srcUrl,
            fileUrl: srcUrl,
            url: srcUrl,
            mediaUrl: srcUrl,
            mediaType: mediaKind,
            mimeType: item.mimeType || 'application/octet-stream',
            fileName: item.fileName,
            fileSize: item.fileSize,
            fileExt: item.fileExt,
            rawFile: item.rawFile || null,
            isUncompressed: true,
          });
        }
      }
      setHdPreviewModal(null);
      setShowOverlayTextBar(false);
      setPreviewZoom(false);
      setText('');
      if (onCancelReply) onCancelReply();
    } finally {
      setProcessingHdImage(false);
    }
  };

  const applyRichFormat = (marker) => {
    const el = textInputRef.current;
    if (!el) {
      setText((prev) => `${prev}${marker}${marker}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const selected = text.slice(start, end);
    const wrapped = selected ? `${marker}${selected}${marker}` : `${marker}text${marker}`;
    const nextVal = text.slice(0, start) + wrapped + text.slice(end);
    setText(nextVal);
    setTimeout(() => {
      el.focus();
      if (selected) {
        const pos = start + wrapped.length;
        el.setSelectionRange(pos, pos);
      } else {
        el.setSelectionRange(start + marker.length, start + marker.length + 4);
      }
    }, 10);
  };

  // Open Universal Pre-Send Preview Window for Documents, Archives, Code & Audio
  const handleDocumentChange = async (e) => {
    const files = e.target.files;
    if (files?.length) {
      await loadFilesIntoPreviewModal(files, false);
      setShowAttachMenu(false);
    }
    e.target.value = '';
  };

  const handleAudioChange = async (e) => {
    const files = e.target.files;
    if (files?.length) {
      await loadFilesIntoPreviewModal(files, false);
      setShowAttachMenu(false);
    }
    e.target.value = '';
  };

  const handleAttachCodeSnippet = (e) => {
    e.preventDefault();
    if (!codeContent.trim()) return;
    setPendingCodeBlock({
      language: codeLang,
      code: codeContent.replace(/\n$/, ''),
    });
    setCodeContent('');
    setShowCodeModal(false);
  };

  const hasContent = Boolean(text.trim() || imagePreview || pendingAttachment || pendingCodeBlock);

  return (
    <div className="p-2 sm:p-2.5 bg-white dark:bg-[#111b21] border-t border-[#e9edef] dark:border-[#222e35] z-20 transition-colors duration-150 relative">
      
      {/* 1. Reply Banner */}
      {replyingTo && (
        <div className="mb-2 mx-2 p-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border-l-4 border-[#00a884] flex items-center justify-between text-[13px] animate-fadeIn">
          <div className="truncate mr-2 select-text cursor-text">
            <span className="font-semibold text-[#00a884] mr-1.5">
              Replying to {replyingTo.sender}:
            </span>
            <span className="text-[#54656f] dark:text-[#aebac1] truncate">
              {replyingTo.text}
            </span>
          </div>
          <button
            onClick={onCancelReply}
            className="p-1 text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Preview Chips (High-Res Image, Uncompressed File, Code Block) */}
      <div className="flex flex-wrap items-center gap-2">
        {imagePreview && (
          <div className="relative inline-flex items-center gap-2 mb-2 ml-2 p-1.5 pr-7 rounded-xl bg-white dark:bg-[#111b21] border border-slate-200 dark:border-white/10 shadow-xs animate-fadeIn">
            <img
              src={imagePreview}
              alt="Full-Res Preview"
              className="w-12 h-12 rounded-lg object-cover ring-1 ring-[#00a884]"
            />
            {imageMeta && (
              <div className="text-left text-[11.5px] max-w-[140px]">
                <span className="font-semibold text-[#111b21] dark:text-white block truncate">{imageMeta.fileName}</span>
                <span className="text-[#00a884] font-semibold">
                  {imageMeta.fileExt} • {imageMeta.fileSize} (Full-Res)
                </span>
              </div>
            )}
            <button
              onClick={() => { setImagePreview(null); setImageMeta(null); }}
              className="absolute top-1 right-1 p-0.5 bg-rose-500 text-white rounded-full shadow cursor-pointer hover:bg-rose-600"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {pendingAttachment && (
          <div className="relative inline-flex items-center gap-2 mb-2 ml-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#111b21] border border-slate-200 dark:border-white/10 shadow-xs animate-fadeIn">
            <div className="px-2 py-1 rounded-lg bg-[#0055ff]/15 text-[#0055ff] dark:text-sky-400 text-[10.5px] font-bold">
              {pendingAttachment.fileExt || 'FILE'}
            </div>
            <div className="text-left text-[12px] max-w-[180px] truncate">
              <span className="font-semibold text-[#111b21] dark:text-white block truncate">
                {pendingAttachment.fileName}
              </span>
              <span className="text-[10.5px] text-[#667781] dark:text-[#8696a0]">
                {pendingAttachment.fileSize} • Uncompressed
              </span>
            </div>
            <button
              onClick={() => setPendingAttachment(null)}
              className="p-1 text-[#8696a0] hover:text-rose-500 cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {pendingCodeBlock && (
          <div className="relative inline-flex items-center gap-2 mb-2 ml-2 px-3 py-1.5 rounded-xl bg-[#0d1117] text-white border border-slate-700 shadow-xs animate-fadeIn">
            <Code2 className="w-4 h-4 text-sky-400" />
            <div className="text-left text-[12px] max-w-[200px] truncate">
              <span className="font-bold text-sky-300 uppercase mr-1.5">{pendingCodeBlock.language}</span>
              <span className="text-slate-300 font-mono truncate">{pendingCodeBlock.code.split('\n')[0]}</span>
            </div>
            <button
              onClick={() => setPendingCodeBlock(null)}
              className="p-0.5 text-slate-400 hover:text-rose-400 cursor-pointer ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Hidden File Inputs (Universal Pre-Send Preview Supported Across All Types) */}
      <input type="file" accept="image/*,video/*" multiple ref={photoInputRef} onChange={handlePhotoVideoChange} className="hidden" />
      <input
        type="file"
        accept="*/*"
        multiple
        ref={addMorePhotoRef}
        onChange={async (e) => {
          if (e.target.files?.length) await loadFilesIntoPreviewModal(e.target.files, true);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        accept="*/*"
        multiple
        ref={docInputRef}
        onChange={handleDocumentChange}
        className="hidden"
      />
      <input type="file" accept="audio/*" multiple ref={audioInputRef} onChange={handleAudioChange} className="hidden" />

      {/* 3. COMPACT ATTACHMENT POPUP */}
      {showAttachMenu && (
        <div
          ref={attachMenuRef}
          className="absolute bottom-14 left-2 sm:left-4 z-50 bg-white dark:bg-[#202c33] rounded-2xl shadow-xl border border-slate-200/80 dark:border-white/10 p-2 w-56 animate-slideUp"
        >
          <div className="grid grid-cols-1 gap-1">
            {[
              {
                id: 'doc',
                label: 'Documents & Files (PDF, DOCX, ZIP, All)',
                color: 'bg-[#7f66ff]',
                icon: FileText,
                action: () => docInputRef.current?.click(),
              },
              {
                id: 'photos',
                label: 'Full-Res Photos & Video',
                color: 'bg-[#007bfc]',
                icon: ImageIcon,
                action: () => photoInputRef.current?.click(),
              },
              {
                id: 'code',
                label: 'Formatted Code Block',
                color: 'bg-[#0ea5e9]',
                icon: Code2,
                action: () => {
                  setShowAttachMenu(false);
                  setShowCodeModal(true);
                },
              },
              {
                id: 'camera',
                label: 'Camera',
                color: 'bg-[#d33b74]',
                icon: Camera,
                action: () => {
                  setShowAttachMenu(false);
                  setShowCameraModal(true);
                },
              },
              {
                id: 'audio',
                label: 'Audio File',
                color: 'bg-[#ff8000]',
                icon: Headphones,
                action: () => audioInputRef.current?.click(),
              },
              {
                id: 'contact',
                label: 'Share @username Card',
                color: 'bg-[#029eb4]',
                icon: User,
                action: () => {
                  setShowAttachMenu(false);
                  setShowContactModal(true);
                },
              },
              {
                id: 'poll',
                label: 'Study / Batch Poll',
                color: 'bg-[#ffb600]',
                icon: BarChart2,
                action: () => {
                  setShowAttachMenu(false);
                  setShowPollModal(true);
                },
              },
              {
                id: 'event',
                label: 'OA / Mock Interview Event',
                color: 'bg-[#a855f7]',
                icon: Calendar,
                action: () => {
                  setShowAttachMenu(false);
                  setShowEventModal(true);
                },
              },
              {
                id: 'location',
                label: 'Location',
                color: 'bg-[#10b981]',
                icon: MapPin,
                action: () => {
                  setShowAttachMenu(false);
                  setShowLocationModal(true);
                  setLocSharingState((prev) => ({ ...prev, loading: true, note: 'Detecting GPS & snapping via Google Roads API...' }));
                  if (typeof navigator !== 'undefined' && navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                      async (pos) => {
                        const res = await snapToNearestRoad(pos.coords.latitude, pos.coords.longitude);
                        setLocSharingState({
                          loading: false,
                          lat: res.lat,
                          lng: res.lng,
                          snapped: res.snapped,
                          snappedAddress: res.snappedAddress,
                          label: res.snapped ? 'Road-Snapped Live Location' : 'Current GPS Location',
                          note: res.snapped
                            ? 'Snapped to nearest road with Google Roads API.'
                            : 'Using GPS coordinates (fallback mode).',
                        });
                      },
                      () => {
                        setLocSharingState({
                          loading: false,
                          lat: CAMPUS_DEFAULT_COORDS.lat,
                          lng: CAMPUS_DEFAULT_COORDS.lng,
                          snapped: false,
                          snappedAddress: CAMPUS_DEFAULT_COORDS.label,
                          label: CAMPUS_DEFAULT_COORDS.label,
                          note: 'GPS permission declined — pinned campus location.',
                        });
                      },
                      { enableHighAccuracy: true, timeout: 6000 }
                    );
                  } else {
                    setLocSharingState({
                      loading: false,
                      lat: CAMPUS_DEFAULT_COORDS.lat,
                      lng: CAMPUS_DEFAULT_COORDS.lng,
                      snapped: false,
                      snappedAddress: CAMPUS_DEFAULT_COORDS.label,
                      label: CAMPUS_DEFAULT_COORDS.label,
                      note: 'Geolocation unavailable — pinned campus location.',
                    });
                  }
                },
              },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={opt.action}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-left transition-colors"
                >
                  <div className={`w-7 h-7 rounded-full ${opt.color} text-white flex items-center justify-center flex-shrink-0 shadow-xs`}>
                    <Icon className="w-3.5 h-3.5 stroke-[2.2]" />
                  </div>
                  <span className="text-[12.5px] font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. UNIFIED SEARCHABLE EMOJI / ANIMATED GIFS / STICKERS TRAY */}
      {showEmojiTray && (() => {
        const q = pickerSearch.trim().toLowerCase();
        const filteredEmojis = q
          ? SEARCHABLE_EMOJIS.filter((e) => e.keywords.includes(q) || e.emoji.includes(q))
          : [];
        const filteredGifs = BUILTIN_GIFS.filter(
          (g) => !q || g.title.toLowerCase().includes(q) || g.tags.toLowerCase().includes(q)
        );
        const filteredStickers = BUILTIN_STICKERS.filter(
          (s) => !q || s.label.toLowerCase().includes(q) || s.emoji.includes(q)
        );

        return (
          <div
            ref={emojiTrayRef}
            className="absolute bottom-14 left-2 sm:left-12 z-50 bg-white dark:bg-[#202c33] rounded-2xl shadow-2xl border border-slate-200/80 dark:border-white/10 w-[95vw] sm:w-[360px] max-h-[420px] flex flex-col overflow-hidden animate-slideUp"
          >
            {/* Unified Search Bar */}
            <div className="p-2 border-b border-slate-200 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#182229]">
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search emojis, GIFs, or stickers..."
                className="w-full px-3 py-1.5 rounded-full bg-white dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-[#e9edef] placeholder-[#8696a0] border border-black/5 dark:border-white/10 focus:outline-none focus:border-[#00a884]"
              />
            </div>

            <div className="flex items-center border-b border-slate-200 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#182229] px-2 py-1 flex-shrink-0">
              {[
                { id: 'emojis', label: 'Emojis' },
                { id: 'gifs', label: 'GIFs' },
                { id: 'stickers', label: 'Stickers' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveEmojiTab(tab.id)}
                  className={`flex-1 py-1 text-[12.5px] font-semibold rounded-lg transition-colors cursor-pointer text-center ${
                    activeEmojiTab === tab.id
                      ? 'bg-white dark:bg-[#202c33] text-[#00a884] dark:text-[#25d366] shadow-xs'
                      : 'text-[#667781] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeEmojiTab === 'emojis' && (
              q ? (
                <div className="p-3 overflow-y-auto max-h-[300px]">
                  {filteredEmojis.length === 0 ? (
                    <p className="text-[12px] text-[#8696a0] text-center py-6">No emojis matching "{pickerSearch}"</p>
                  ) : (
                    <div className="grid grid-cols-6 gap-2">
                      {filteredEmojis.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setText((prev) => prev + item.emoji)}
                          title={item.keywords}
                          className="text-2xl p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer flex items-center justify-center"
                        >
                          {item.emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 overflow-hidden">
                  <EmojiPicker
                    onEmojiClick={(emojiData) => setText((prev) => prev + emojiData.emoji)}
                    autoFocusSearch={false}
                    width="100%"
                    height={300}
                    theme="auto"
                  />
                </div>
              )
            )}

            {activeEmojiTab === 'gifs' && (
              <div className="p-2.5 overflow-y-auto max-h-[300px] space-y-2">
                {filteredGifs.length === 0 ? (
                  <p className="text-[12px] text-[#8696a0] text-center py-6">No GIFs matching "{pickerSearch}"</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredGifs.map((gif) => (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => {
                          onSendMessage({ text: '', image: gif.url, mediaType: 'image/gif', mimeType: 'image/gif' });
                          setShowEmojiTray(false);
                        }}
                        title={gif.title}
                        className="group relative rounded-xl overflow-hidden aspect-video bg-[#111b21] hover:ring-2 hover:ring-[#00a884] cursor-pointer transition-all"
                      >
                        <img src={gif.url} alt={gif.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeEmojiTab === 'stickers' && (
              <div className="p-2.5 overflow-y-auto max-h-[300px] space-y-2">
                {filteredStickers.length === 0 ? (
                  <p className="text-[12px] text-[#8696a0] text-center py-6">No stickers matching "{pickerSearch}"</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {filteredStickers.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        onClick={() => {
                          onSendMessage({ text: '', stickerUrl: stk.url, isSticker: true });
                          setShowEmojiTray(false);
                        }}
                        title={stk.label}
                        className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 border border-slate-200/60 dark:border-white/5 flex flex-col items-center justify-center group cursor-pointer transition-all aspect-square"
                      >
                        <img src={stk.url} alt={stk.label} className="w-12 h-12 object-cover rounded-lg group-hover:scale-110 transition-transform" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* 5. MAIN COMPOSER BAR */}
      {isRecording ? (
        <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#202c33] rounded-full px-4 py-2 border border-rose-500/30 shadow-md animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
            <span className="font-numeric text-[14px] font-bold text-rose-600 dark:text-rose-400">
              {formatRecordingTime(recordingSeconds)}
            </span>
            <span className="text-[12.5px] text-[#8696a0] hidden sm:inline">
              Recording live microphone audio...
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelRecording}
              className="p-2 rounded-full text-[#8696a0] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
              title="Cancel recording"
            >
              <Trash2 className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={stopAndSendRecording}
              className="px-4 py-1.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[13px] font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-transform active:scale-95"
              title="Stop and send audio message"
            >
              <Send className="w-4 h-4 ml-0.5" />
              <span>Send</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          {/* Quick Rich Text Formatting Toolbar (*bold*, _italic_, ~strike~, `code`) */}
          <div className="flex items-center gap-1 px-2">
            <button
              type="button"
              onClick={() => applyRichFormat('*')}
              title="Bold (*text*)"
              className="px-2 py-0.5 rounded-md text-[11px] font-bold text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 dark:hover:bg-[#202c33] cursor-pointer"
            >
              B
            </button>
            <button
              type="button"
              onClick={() => applyRichFormat('_')}
              title="Italic (_text_)"
              className="px-2 py-0.5 rounded-md text-[11px] italic font-semibold text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 dark:hover:bg-[#202c33] cursor-pointer"
            >
              I
            </button>
            <button
              type="button"
              onClick={() => applyRichFormat('~')}
              title="Strikethrough (~text~)"
              className="px-2 py-0.5 rounded-md text-[11px] line-through font-semibold text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 dark:hover:bg-[#202c33] cursor-pointer"
            >
              S
            </button>
            <button
              type="button"
              onClick={() => applyRichFormat('`')}
              title="Inline code (`code`)"
              className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 dark:hover:bg-[#202c33] cursor-pointer"
            >
              {'</>'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 px-1 sm:px-1.5 py-0.5">
            {/* Unified Floating Pill Input Bar */}
            <div className="flex-1 flex items-center bg-[#f0f2f5] dark:bg-[#202c33] rounded-full px-2 sm:px-3 py-1 border border-[#e9edef] dark:border-[#222e35] min-w-0">
              {/* Emoji Toggle */}
              <button
                id="emoji-toggle-btn"
                type="button"
                onClick={() => {
                  setShowEmojiTray(!showEmojiTray);
                  setShowAttachMenu(false);
                }}
                title="Emojis, GIFs & Stickers"
                className={`p-1.5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                  showEmojiTray
                    ? 'text-[#00a884] dark:text-[#25d366]'
                    : 'text-[#54656f] dark:text-[#8696a0] hover:text-[#00a884]'
                }`}
              >
                <Smile className="w-5 h-5" />
              </button>

              {/* Text Input */}
              <input
                ref={textInputRef}
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  chat?.isSelfChat
                    ? t('vaultPlaceholder')
                    : t('messagePlaceholder')
                }
                className="flex-1 px-2 py-1.5 bg-transparent text-[#111b21] dark:text-[#e9edef] placeholder-[#667781] dark:placeholder-[#8696a0] text-[14px] focus:outline-none min-w-0"
              />

            {/* Paperclip Button inside pill */}
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(!showAttachMenu);
                setShowEmojiTray(false);
              }}
              title="Attach files, full-res images, polls..."
              className={`p-1.5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                showAttachMenu
                  ? 'bg-[#0055ff] text-white shadow-xs'
                  : 'text-[#54656f] dark:text-[#8696a0] hover:text-[#0055ff]'
              }`}
            >
              <Paperclip className="w-[18px] h-[18px]" />
            </button>

            {/* Camera Trigger inside pill */}
            <button
              type="button"
              onClick={() => setShowCameraModal(true)}
              title="Camera Photo"
              className="p-1.5 text-[#54656f] dark:text-[#8696a0] hover:text-[#00a884] transition-colors rounded-full cursor-pointer flex-shrink-0"
            >
              <Camera className="w-[18px] h-[18px]" />
            </button>

            {/* Code Snippet Composer Trigger */}
            <button
              type="button"
              onClick={() => setShowCodeModal(true)}
              title="Insert Formatted Code Snippet (C++, Python, JS, SQL)"
              className="hidden sm:inline-flex p-1.5 text-[#54656f] dark:text-[#8696a0] hover:text-[#0055ff] dark:hover:text-sky-400 transition-colors rounded-full cursor-pointer flex-shrink-0"
            >
              <Code2 className="w-[18px] h-[18px]" />
            </button>

            {/* AI Placement Assistant Magic Wand */}
            <button
              type="button"
              onClick={() => setShowToneModal(true)}
              title="AI Placement Assistant (Explain Code, Interview Answer, Rewrite)"
              className="p-1.5 text-[#0055ff] dark:text-sky-400 hover:scale-110 transition-transform relative cursor-pointer flex-shrink-0"
            >
              <Wand2 className="w-[18px] h-[18px]" />
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#7b2cbf] animate-pulse" />
            </button>
          </div>

          {/* Schedule Message Clock Icon */}
          <button
            type="button"
            onClick={() => setShowScheduleModal(true)}
            title="Schedule Message (Date & Time Picker)"
            className="hidden sm:flex w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#202c33] hover:bg-[#0055ff]/10 text-[#54656f] dark:text-[#aebac1] hover:text-[#0055ff] dark:hover:text-sky-400 items-center justify-center shadow-md border border-black/5 dark:border-white/10 transition-all cursor-pointer flex-shrink-0"
          >
            <Clock className="w-4 h-4" />
          </button>

          {/* Send Button or Real Mic Recording Trigger */}
          {hasContent ? (
            <button
              type="button"
              onClick={handleSend}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-md shadow-[#00a884]/25 transition-all transform active:scale-95 cursor-pointer flex-shrink-0"
              title={t('send')}
            >
              <Send className="w-5 h-5 ml-0.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-md shadow-[#00a884]/25 transition-all transform active:scale-95 cursor-pointer flex-shrink-0"
              title="Record voice note"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
          </div>
        </div>
      )}

      {/* VS Code-Style Code Block Editor Modal (Dark+ Theme, Line Numbers, Language Dropdown & Tab Ghost Autocomplete) */}
      {showCodeModal && (() => {
        const activeLangMeta = VSCODE_LANGUAGES.find((l) => l.id === codeLang) || VSCODE_LANGUAGES[0];
        const ghostSuggestion = getGhostSuggestion(codeContent, codeCursorPos, codeLang);
        const lineCount = Math.max(8, (codeContent || '').split('\n').length);

        const handleCodeKeyDown = (e) => {
          if (e.key === 'Tab') {
            e.preventDefault();
            const pos = e.currentTarget.selectionStart ?? codeContent.length;
            const insertion = ghostSuggestion || '    ';
            const nextVal = codeContent.slice(0, pos) + insertion + codeContent.slice(pos);
            const nextPos = pos + insertion.length;
            setCodeContent(nextVal);
            setCodeCursorPos(nextPos);
            requestAnimationFrame(() => {
              if (codeTextareaRef.current) {
                codeTextareaRef.current.selectionStart = nextPos;
                codeTextareaRef.current.selectionEnd = nextPos;
              }
            });
          }
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
            <div className="w-full max-w-2xl bg-[#1E1E1E] text-[#D4D4D4] rounded-2xl shadow-2xl border border-[#3C3C3C] overflow-hidden">
              {/* VS Code Titlebar + Language Dropdown */}
              <div className="px-4 py-3 bg-[#252526] border-b border-[#3C3C3C] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5 mr-1">
                    <span className="w-3 h-3 rounded-full bg-[#FF5F56]" />
                    <span className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                    <span className="w-3 h-3 rounded-full bg-[#27C93F]" />
                  </div>
                  <Code2 className="w-4 h-4 text-[#3794FF]" />
                  <span className="text-[13px] font-semibold text-white">{activeLangMeta.ext}</span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    aria-label="Select programming language"
                    className="px-3 py-1 rounded-lg bg-[#3C3C3C] text-[#E5E7EB] text-[12px] font-semibold border border-[#525252] focus:outline-none focus:border-[#007ACC] cursor-pointer"
                  >
                    {VSCODE_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label} ({l.ext})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowCodeModal(false)}
                    className="p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleAttachCodeSnippet} className="p-4 space-y-3">
                {/* Quick Language Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {VSCODE_LANGUAGES.slice(0, 7).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setCodeLang(lang.id)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        codeLang === lang.id
                          ? 'bg-[#007ACC] text-white'
                          : 'bg-[#2D2D30] text-[#CCCCCC] hover:bg-[#3E3E42]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                {/* VS Code Dark+ Editor with Line Numbers + Tab Ghost Autocomplete Overlay */}
                <div className="relative flex rounded-xl bg-[#1E1E1E] border border-[#3C3C3C] overflow-hidden font-mono text-[13px] leading-[1.55]">
                  {/* Gutter Line Numbers */}
                  <div className="py-3 px-2.5 bg-[#1E1E1E] border-r border-[#2D2D30] text-right text-[#858585] select-none font-numeric min-w-[38px]">
                    {Array.from({ length: lineCount }, (_, idx) => (
                      <div key={idx}>{idx + 1}</div>
                    ))}
                  </div>

                  {/* Mirror Layer (Typed Text Invisible + Muted Gray Ghost Text) + Editable Textarea */}
                  <div className="relative flex-1 min-h-[210px]">
                    <pre
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 m-0 p-3 whitespace-pre-wrap break-words font-mono text-[13px] leading-[1.55] overflow-hidden"
                    >
                      <span className="text-transparent">{codeContent.slice(0, codeCursorPos)}</span>
                      {ghostSuggestion && (
                        <span className="text-[#6A737D]">{ghostSuggestion}</span>
                      )}
                      <span className="text-transparent">{codeContent.slice(codeCursorPos)}</span>
                    </pre>

                    <textarea
                      ref={codeTextareaRef}
                      rows={9}
                      autoFocus
                      required
                      spellCheck={false}
                      value={codeContent}
                      onChange={(e) => {
                        setCodeContent(e.target.value);
                        setCodeCursorPos(e.target.selectionStart ?? e.target.value.length);
                      }}
                      onClick={(e) => setCodeCursorPos(e.currentTarget.selectionStart ?? 0)}
                      onKeyUp={(e) => setCodeCursorPos(e.currentTarget.selectionStart ?? 0)}
                      onKeyDown={handleCodeKeyDown}
                      placeholder={`Type ${activeLangMeta.label} code (try "#include", "int main", "for", "def ", "SELECT") and press Tab...`}
                      className="relative z-10 w-full h-full min-h-[210px] p-3 bg-transparent text-[#D4D4D4] caret-white font-mono text-[13px] leading-[1.55] focus:outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Status Bar & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11.5px] text-[#9CA3AF]">
                    {ghostSuggestion ? (
                      <>
                        Press <kbd className="px-1.5 py-0.5 rounded bg-[#3C3C3C] text-white font-mono text-[11px]">Tab</kbd> to autocomplete suggestion
                      </>
                    ) : (
                      `VS Code Dark+ • ${activeLangMeta.label} • Tab inserts completion or 4 spaces`
                    )}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCodeModal(false)}
                      className="px-4 py-1.5 rounded-lg text-[13px] text-[#CCCCCC] hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!codeContent.trim()}
                      className="px-4 py-1.5 rounded-lg bg-[#007ACC] hover:bg-[#0062A3] disabled:opacity-40 text-white text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Attach Code Block</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Sub-modals */}
      {showToneModal && (
        <AiToneModal
          initialText={text || pendingCodeBlock?.code || ''}
          initialMode={pendingCodeBlock ? 'explain_code' : 'rewrite'}
          onApply={(rewritten) => setText(rewritten)}
          onClose={() => setShowToneModal(false)}
        />
      )}

      {showScheduleModal && (
        <ScheduleModal
          chat={chat}
          pendingText={text}
          pendingImage={imagePreview}
          pendingAttachment={pendingAttachment}
          pendingCodeBlock={pendingCodeBlock}
          onSchedule={(data) => {
            if (onScheduleMessage) onScheduleMessage(data);
            setText('');
            setImagePreview(null);
            setImageMeta(null);
            setPendingAttachment(null);
            setPendingCodeBlock(null);
          }}
          onClose={() => setShowScheduleModal(false)}
        />
      )}

      {showCameraModal && (
        <CameraCaptureModal
          isOpen={showCameraModal}
          onClose={() => setShowCameraModal(false)}
          onCapture={(capturedUrl) => {
            setHdPreviewModal({
              items: [
                {
                  kind: 'image',
                  rawSrc: capturedUrl,
                  fileName: `Camera_${Date.now()}.jpg`,
                  fileSize: '',
                  fileExt: 'JPG',
                  mimeType: 'image/jpeg',
                  isHd: true,
                  caption: text || '',
                  filterMode: 'none',
                  croppedSquare: false,
                  overlayText: '',
                  previewText: '',
                },
              ],
              activeIndex: 0,
            });
            setShowCameraModal(false);
          }}
        />
      )}

      {/* Universal Pre-Send Media & File Preview Modal (Images HD/SD, Video, Audio, PDF, Text/Code, Docs/Archives) */}
      {hdPreviewModal && hdPreviewModal.items?.length > 0 && (() => {
        const items = hdPreviewModal.items;
        const activeIdx = Math.min(hdPreviewModal.activeIndex || 0, items.length - 1);
        const activeItem = items[activeIdx];
        const isImgItem = activeItem.kind === 'image' || !activeItem.kind;
        const updateActiveItem = (patch) => {
          setHdPreviewModal((prev) => ({
            ...prev,
            items: prev.items.map((it, idx) => (idx === activeIdx ? { ...it, ...patch } : it)),
          }));
        };
        const filterCss =
          activeItem.filterMode === 'vivid'
            ? 'contrast(1.12) saturate(1.22)'
            : activeItem.filterMode === 'bw'
            ? 'grayscale(1) contrast(1.08)'
            : activeItem.filterMode === 'warm'
            ? 'sepia(0.22) saturate(1.12)'
            : 'none';
        const filterOrder = ['none', 'vivid', 'bw', 'warm'];

        return (
          <div className="fixed inset-0 z-50 flex flex-col bg-[#0b141a] text-[#e9edef] animate-fadeIn">
            {/* Top Preview Toolbar */}
            <div className="px-4 py-3 bg-[#111b21] border-b border-[#222e35] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setHdPreviewModal(null);
                    setShowOverlayTextBar(false);
                    setPreviewZoom(false);
                  }}
                  className="p-2 rounded-full hover:bg-[#202c33] text-[#aebac1] hover:text-white cursor-pointer"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <span className="text-[14px] font-semibold block truncate">
                    {activeItem.fileName}
                  </span>
                  <span className="font-numeric text-[11px] text-[#8696a0]">
                    {isImgItem
                      ? activeItem.isHd
                        ? 'HD Quality ON • Up to 3840px (4K) @ 94%'
                        : 'Standard Quality • Max 1920px @ 88%'
                      : `${activeItem.fileExt || 'FILE'}${activeItem.fileSize ? ` • ${activeItem.fileSize}` : ''}`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                {isImgItem && (
                  <>
                    {/* HD vs SD Toggle Pill */}
                    <button
                      type="button"
                      onClick={() => updateActiveItem({ isHd: !activeItem.isHd })}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                        activeItem.isHd
                          ? 'bg-[#00a884] border-[#00a884] text-white shadow-sm'
                          : 'bg-[#202c33] border-[#222e35] text-[#aebac1] hover:text-white'
                      }`}
                      title="Toggle HD (4K) vs SD Quality"
                    >
                      <span className="font-numeric">{activeItem.isHd ? 'HD' : 'SD'}</span>
                    </button>

                    {/* Crop 1:1 / Original Toggle */}
                    <button
                      type="button"
                      onClick={() => updateActiveItem({ croppedSquare: !activeItem.croppedSquare })}
                      className={`p-2 rounded-full border cursor-pointer ${
                        activeItem.croppedSquare
                          ? 'bg-[#005c4b] border-[#00a884] text-white'
                          : 'bg-[#202c33] border-[#222e35] text-[#aebac1] hover:text-white'
                      }`}
                      title="Crop (Square / Original)"
                    >
                      <Crop className="w-4 h-4" />
                    </button>

                    {/* Filter Cycle */}
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (filterOrder.indexOf(activeItem.filterMode || 'none') + 1) % filterOrder.length;
                        updateActiveItem({ filterMode: filterOrder[nextIdx] });
                      }}
                      className={`p-2 rounded-full border cursor-pointer ${
                        activeItem.filterMode && activeItem.filterMode !== 'none'
                          ? 'bg-[#005c4b] border-[#00a884] text-white'
                          : 'bg-[#202c33] border-[#222e35] text-[#aebac1] hover:text-white'
                      }`}
                      title={`Filter (${activeItem.filterMode || 'none'})`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>

                    {/* Text Overlay Toggle */}
                    <button
                      type="button"
                      onClick={() => setShowOverlayTextBar((v) => !v)}
                      className={`p-2 rounded-full border cursor-pointer ${
                        showOverlayTextBar || activeItem.overlayText
                          ? 'bg-[#005c4b] border-[#00a884] text-white'
                          : 'bg-[#202c33] border-[#222e35] text-[#aebac1] hover:text-white'
                      }`}
                      title="Add Image Label Text"
                    >
                      <Type className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {isImgItem && showOverlayTextBar && (
              <div className="px-4 py-2 bg-[#111b21] border-b border-[#222e35] flex items-center justify-center">
                <input
                  type="text"
                  value={activeItem.overlayText || ''}
                  onChange={(e) => updateActiveItem({ overlayText: e.target.value })}
                  placeholder="Type label text onto image..."
                  className="w-full max-w-md px-3.5 py-1.5 rounded-full bg-[#202c33] border border-[#222e35] text-[13px] text-white placeholder-[#8696a0] focus:outline-none focus:border-[#00a884]"
                />
              </div>
            )}

            {/* Center Live Preview Area (Supports All File Types) */}
            <div className="flex-1 flex items-center justify-center p-4 overflow-auto relative">
              {isImgItem && (
                <div className="relative max-h-full max-w-full flex items-center justify-center">
                  <img
                    src={activeItem.rawSrc}
                    alt="Media preview"
                    onClick={() => setPreviewZoom((z) => !z)}
                    style={{
                      filter: filterCss,
                      transform: previewZoom ? 'scale(1.6)' : 'scale(1)',
                    }}
                    className={`rounded-xl border border-[#222e35] transition-all duration-200 ${
                      previewZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
                    } ${
                      activeItem.croppedSquare
                        ? 'w-[min(70vh,86vw)] h-[min(70vh,86vw)] object-cover'
                        : 'max-h-[66vh] max-w-[92vw] object-contain'
                    }`}
                  />
                  {activeItem.overlayText && (
                    <div className="absolute bottom-3 left-3 right-3 bg-black/60 text-white text-center py-1.5 px-3 rounded-lg text-[13.5px] font-semibold">
                      {activeItem.overlayText}
                    </div>
                  )}
                </div>
              )}

              {activeItem.kind === 'video' && (
                <div className="w-full max-w-2xl rounded-2xl overflow-hidden bg-black border border-[#222e35] shadow-2xl">
                  <video
                    controls
                    playsInline
                    src={activeItem.rawSrc}
                    className="w-full max-h-[66vh] object-contain"
                  />
                </div>
              )}

              {activeItem.kind === 'audio' && (
                <div className="w-full max-w-md p-6 rounded-2xl bg-[#111b21] border border-[#222e35] shadow-2xl space-y-4 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-[#ff8000]/20 text-[#ff8000] flex items-center justify-center mx-auto">
                    <Headphones className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-[15.5px] font-bold text-white truncate">{activeItem.fileName}</h4>
                    <p className="text-[12px] text-[#8696a0] font-numeric mt-0.5">
                      {activeItem.fileExt} • {activeItem.fileSize}
                    </p>
                  </div>
                  <audio controls src={activeItem.rawSrc} className="w-full" />
                </div>
              )}

              {activeItem.kind === 'pdf' && (
                <div className="w-full max-w-3xl h-[66vh] rounded-2xl overflow-hidden bg-white border border-[#222e35] shadow-2xl">
                  <iframe
                    src={activeItem.rawSrc}
                    title={activeItem.fileName}
                    className="w-full h-full border-0"
                  />
                </div>
              )}

              {activeItem.kind === 'text' && (
                <div className="w-full max-w-3xl max-h-[66vh] rounded-2xl bg-[#0d1117] border border-white/10 shadow-2xl flex flex-col overflow-hidden">
                  <div className="px-4 py-2 bg-[#161b22] border-b border-white/10 flex items-center justify-between text-[12px] text-slate-300">
                    <span className="font-semibold truncate">{activeItem.fileName}</span>
                    <span className="font-numeric text-slate-400">{activeItem.fileExt} • {activeItem.fileSize}</span>
                  </div>
                  <pre className="p-4 text-[12.5px] font-mono text-slate-200 overflow-auto whitespace-pre-wrap break-words leading-relaxed select-text">
                    {activeItem.previewText || 'Preview ready'}
                  </pre>
                </div>
              )}

              {activeItem.kind === 'document' && (
                <div className="w-full max-w-md p-6 rounded-2xl bg-[#111b21] border border-[#222e35] shadow-2xl text-center space-y-4">
                  <div className="w-20 h-20 rounded-2xl bg-[#7f66ff] text-white font-extrabold text-[18px] tracking-wider flex items-center justify-center mx-auto shadow-lg">
                    {activeItem.fileExt || 'FILE'}
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-[16px] font-bold text-white break-words">
                      {activeItem.fileName}
                    </h4>
                    <p className="text-[13px] text-[#8696a0] font-numeric">
                      {activeItem.fileExt} • {activeItem.fileSize || 'Document'}
                    </p>
                  </div>
                  <p className="text-[12px] text-[#667781]">
                    Ready to send securely across devices.
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Multi-File Thumbnail Strip + Caption + Emerald Send Button */}
            <form
              onSubmit={handleConfirmSendHdImage}
              className="p-3 sm:p-4 bg-[#111b21] border-t border-[#222e35] space-y-3"
            >
              <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {items.map((item, idx) => (
                  <div key={idx} className="relative flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewZoom(false);
                        setHdPreviewModal((prev) => ({ ...prev, activeIndex: idx }));
                      }}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 cursor-pointer flex items-center justify-center bg-[#202c33] ${
                        idx === activeIdx ? 'border-[#00a884]' : 'border-[#222e35] opacity-65 hover:opacity-100'
                      }`}
                    >
                      {item.kind === 'image' ? (
                        <img src={item.rawSrc} alt={item.fileName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold text-white px-1 truncate">
                          {item.fileExt || 'FILE'}
                        </span>
                      )}
                    </button>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextItems = items.filter((_, i) => i !== idx);
                          setHdPreviewModal({
                            items: nextItems,
                            activeIndex: Math.min(activeIdx, nextItems.length - 1),
                          });
                        }}
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => addMorePhotoRef.current?.click()}
                  className="w-12 h-12 rounded-lg bg-[#202c33] hover:bg-[#2a3942] border border-[#222e35] text-[#aebac1] hover:text-white flex items-center justify-center flex-shrink-0 cursor-pointer"
                  title="Add more files"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 max-w-2xl w-full mx-auto">
                <input
                  type="text"
                  value={activeItem.caption || ''}
                  onChange={(e) => updateActiveItem({ caption: e.target.value })}
                  placeholder="Add a caption..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-[#202c33] text-[14px] text-[#e9edef] placeholder-[#8696a0] border border-[#222e35] focus:outline-none focus:border-[#00a884]"
                />
                <button
                  type="submit"
                  disabled={processingHdImage}
                  className="w-12 h-12 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-60 text-white flex items-center justify-center cursor-pointer flex-shrink-0"
                  title="Send"
                >
                  {processingHdImage ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5 ml-0.5" />
                  )}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {showPollModal && (
        <CreatePollModal
          isOpen={showPollModal}
          onClose={() => setShowPollModal(false)}
          onCreatePoll={(pollData) => {
            onSendMessage({ text: '', poll: pollData });
            setShowPollModal(false);
          }}
        />
      )}

      {showEventModal && (
        <CreateEventModal
          isOpen={showEventModal}
          onClose={() => setShowEventModal(false)}
          onSubmit={(eventData) => {
            onSendMessage({ text: '', event: eventData });
            setShowEventModal(false);
          }}
        />
      )}

      {showLocationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
          <div className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <Navigation className="w-4.5 h-4.5" />
                <h3 className="text-[15.5px] font-bold text-[#111b21] dark:text-white">
                  Share Location (Maps + Roads API)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="p-1 text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {locSharingState.note && (
                <p className="text-[11.5px] font-medium text-[#00a884] dark:text-emerald-400">
                  {locSharingState.note}
                </p>
              )}
              <InteractiveMapView
                interactive
                lat={locSharingState.lat}
                lng={locSharingState.lng}
                label={locSharingState.label || locSharingState.snappedAddress}
                heightClass="h-48"
                onPickCoordinates={async (newLat, newLng) => {
                  const snapped = await snapToNearestRoad(newLat, newLng);
                  setLocSharingState((prev) => ({
                    ...prev,
                    lat: snapped.lat,
                    lng: snapped.lng,
                    snapped: snapped.snapped,
                    snappedAddress: snapped.snappedAddress,
                  }));
                }}
              />
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] mb-1">
                  Location Label
                </label>
                <input
                  type="text"
                  value={locSharingState.label}
                  onChange={(e) =>
                    setLocSharingState((prev) => ({ ...prev, label: e.target.value }))
                  }
                  placeholder="e.g. Placement Cell Block A, Main Gate..."
                  className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00a884]"
                />
                <p className="text-[11px] text-[#667781] dark:text-[#8696a0] mt-1 font-numeric">
                  {locSharingState.snappedAddress}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/5 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowLocationModal(false)}
                  className="px-4 py-2 rounded-xl text-[13px] text-[#667781] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={locSharingState.loading}
                  onClick={() => {
                    const locPayload = {
                      lat: locSharingState.lat,
                      lng: locSharingState.lng,
                      snappedAddress: locSharingState.snappedAddress,
                      label: locSharingState.label || 'Shared Location',
                    };
                    onSendMessage({
                      text: `__NEXO_LOC__:${JSON.stringify(locPayload)}`,
                      locationData: locPayload,
                    });
                    setShowLocationModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Location</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showContactModal && (
        <ShareContactModal
          isOpen={showContactModal}
          allChats={allChats}
          currentUser={currentUser}
          onClose={() => setShowContactModal(false)}
          onSubmit={(contactCard) => {
            onSendMessage({ text: '', contactCard });
            setShowContactModal(false);
          }}
        />
      )}
    </div>
  );
}
