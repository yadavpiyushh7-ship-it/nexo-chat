import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  ChevronDown,
  Paperclip,
  Link as LinkIcon,
  Smile,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  Loader2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignCenter,
  Clock,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { requestAI } from '../lib/aiClient';

const TEXT_COLORS = ['#1F1F1F', '#0B57D0', '#188038', '#C5221F', '#7B2CBF', '#5F6368'];
const QUICK_EMOJIS = ['👍', '✅', '🚀', '📅', '🙏', '✨', '💼', '📌', '💻', '😊'];

export default function GmailComposeWindow({
  isOpen,
  isSignedIn,
  googleUser,
  authLoading,
  onSignIn,
  initialTo = '',
  initialSubject = '',
  initialHtml = '',
  initialText = '',
  sending = false,
  error = '',
  onClose,
  onSend,
  onScheduleToast,
}) {
  const [to, setTo] = useState(initialTo);
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState(initialSubject);

  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showFormatToolbar, setShowFormatToolbar] = useState(true);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showScheduleMenu, setShowScheduleMenu] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [attachments, setAttachments] = useState([]);

  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const photoInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setTo(initialTo || '');
    setSubject(initialSubject || '');
    setCc('');
    setBcc('');
    setShowCc(false);
    setShowBcc(false);
    setIsMinimized(false);
    setAttachments([]);
    if (editorRef.current) {
      if (initialHtml) {
        editorRef.current.innerHTML = initialHtml;
      } else if (initialText) {
        editorRef.current.innerHTML = initialText
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');
      } else {
        editorRef.current.innerHTML = '';
      }
    }
  }, [isOpen, initialTo, initialSubject, initialHtml, initialText]);

  if (!isOpen) return null;

  const applyFormat = (cmd, value = null) => {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch {}
  };

  const handleInsertLink = () => {
    const url = typeof window !== 'undefined' ? window.prompt('Enter URL (https://...)') : '';
    if (!url || !url.trim()) return;
    const clean = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    applyFormat('createLink', clean);
  };

  const handleAttachFile = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAttachments((prev) => [
      ...prev,
      ...files.map((f) => ({
        id: `${f.name}_${Date.now()}`,
        name: f.name,
        sizeKb: Math.max(1, Math.round(f.size / 1024)),
      })),
    ]);
    e.target.value = '';
  };

  const handleInsertPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && editorRef.current) {
        editorRef.current.focus();
        applyFormat('insertImage', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAiComposeAssist = async () => {
    if (draftingAi) return;
    setDraftingAi(true);
    try {
      const seed = subject || editorRef.current?.innerText || 'Campus Placement Follow-Up';
      const draft = await requestAI({
        mode: 'rewrite',
        tone: 'Professional',
        text: `Draft a crisp professional email regarding: ${seed}. Keep greeting and sign-off ready for ${googleUser?.name || 'Piyush Yadav'}.`,
      });
      if (editorRef.current && draft) {
        editorRef.current.innerHTML = draft
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');
      }
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const htmlBody = editorRef.current?.innerHTML || '';
    const plainBody = editorRef.current?.innerText || '';
    const attachNote =
      attachments.length > 0
        ? `<p style="margin-top:12px;font-size:12px;color:#5F6368;">Attachments: ${attachments.map((a) => a.name).join(', ')}</p>`
        : '';

    onSend?.({
      to: to.trim(),
      cc: cc.trim(),
      bcc: bcc.trim(),
      subject: subject.trim() || '(no subject)',
      htmlBody: `${htmlBody}${attachNote}`,
      plainBody,
    });
  };

  const mailtoHref = `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(editorRef.current?.innerText || '')}`;

  const containerClass = isExpanded
    ? 'fixed inset-4 sm:inset-10 z-50 max-w-4xl mx-auto bg-white dark:bg-[#111b21] rounded-xl shadow-2xl border border-[#DADCE0] dark:border-white/15 flex flex-col overflow-hidden'
    : 'fixed bottom-0 right-3 sm:right-6 z-50 w-[520px] max-w-[95vw] bg-white dark:bg-[#111b21] rounded-t-xl shadow-2xl border border-[#DADCE0] dark:border-white/15 flex flex-col overflow-hidden';

  return (
    <div id="nexo-gmail-compose" className={containerClass}>
      {/* Gmail Compose Header (#F2F6FC) */}
      <div
        onClick={() => isMinimized && setIsMinimized(false)}
        className="px-4 py-2.5 bg-[#F2F6FC] dark:bg-[#202c33] border-b border-[#E0E0E0]/70 dark:border-white/10 flex items-center justify-between cursor-pointer select-none flex-shrink-0"
      >
        <span className="text-[13.5px] font-medium text-[#1F1F1F] dark:text-white truncate">
          {subject.trim() ? subject : 'New Message'}
        </span>
        <div className="flex items-center gap-1 text-[#444746] dark:text-[#aebac1]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized((v) => !v);
              setIsExpanded(false);
            }}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            title={isMinimized ? 'Restore' : 'Minimize'}
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized(false);
              setIsExpanded((v) => !v);
            }}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            title={isExpanded ? 'Exit full screen' : 'Full screen'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose?.();
            }}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            title="Save & close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#111b21]">
          {!isSignedIn && (
            <div className="px-4 py-2 bg-[#EAF1FB] dark:bg-[#1e2a35] border-b border-[#D3E3FD] dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-1.5 text-[#001D35] dark:text-sky-200">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 text-[#0B57D0]" />
                <span>Sign in with Google to send via Gmail API</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-[#111b21] border border-[#DADCE0] text-[11.5px] font-medium text-[#1F1F1F] dark:text-white cursor-pointer"
                >
                  {authLoading ? 'Connecting...' : 'Sign in'}
                </button>
                <a
                  href={mailtoHref}
                  className="text-[11.5px] font-semibold text-[#0B57D0] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Mail App</span>
                </a>
              </div>
            </div>
          )}

          {error && (
            <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/20 text-[12px] text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Clean Border-Bottom Recipient & Subject Fields */}
          <div className="px-4 divide-y divide-[#ECEFF1] dark:divide-[#222e35]">
            <div className="flex items-center gap-2 py-2">
              <span className="text-[13px] text-[#5F6368] dark:text-[#8696a0] w-8 flex-shrink-0">To</span>
              <input
                type="text"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="Recipients"
                className="flex-1 bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none"
              />
              <div className="flex items-center gap-2 text-[12.5px] text-[#5F6368] dark:text-[#8696a0] flex-shrink-0">
                {!showCc && (
                  <button
                    type="button"
                    onClick={() => setShowCc(true)}
                    className="hover:text-[#1F1F1F] dark:hover:text-white hover:underline cursor-pointer"
                  >
                    Cc
                  </button>
                )}
                {!showBcc && (
                  <button
                    type="button"
                    onClick={() => setShowBcc(true)}
                    className="hover:text-[#1F1F1F] dark:hover:text-white hover:underline cursor-pointer"
                  >
                    Bcc
                  </button>
                )}
              </div>
            </div>

            {showCc && (
              <div className="flex items-center gap-2 py-2 animate-fadeIn">
                <span className="text-[13px] text-[#5F6368] dark:text-[#8696a0] w-8 flex-shrink-0">Cc</span>
                <input
                  type="text"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="Cc recipients"
                  className="flex-1 bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none"
                />
              </div>
            )}

            {showBcc && (
              <div className="flex items-center gap-2 py-2 animate-fadeIn">
                <span className="text-[13px] text-[#5F6368] dark:text-[#8696a0] w-8 flex-shrink-0">Bcc</span>
                <input
                  type="text"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  placeholder="Bcc recipients"
                  className="flex-1 bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center gap-2 py-2">
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="w-full bg-transparent text-[13.5px] text-[#1F1F1F] dark:text-white placeholder-[#5F6368] dark:placeholder-[#8696a0] focus:outline-none"
              />
            </div>
          </div>

          {/* Rich-Text contentEditable Compose Area */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Compose email..."
              className={`w-full ${isExpanded ? 'min-h-[340px]' : 'min-h-[240px]'} text-[14px] leading-relaxed text-[#1F1F1F] dark:text-[#e9edef] focus:outline-none select-text cursor-text`}
            />

            {attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 pt-2 border-t border-[#ECEFF1] dark:border-white/10">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="px-2.5 py-1 rounded-lg bg-[#F0F4F9] dark:bg-[#202c33] text-[11.5px] font-medium text-[#1F1F1F] dark:text-white flex items-center gap-1.5"
                  >
                    <span>{att.name} ({att.sizeKb} KB)</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      className="text-[#5F6368] hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Floating Formatting Toolbar Pill (#F0F4F9) */}
          {showFormatToolbar && (
            <div className="mx-3 mb-2 px-3 py-1.5 rounded-full bg-[#F0F4F9] dark:bg-[#202c33] border border-[#E0E0E0]/70 dark:border-white/10 flex flex-wrap items-center gap-1 text-[#444746] dark:text-[#e9edef] relative shadow-xs">
              <select
                onChange={(e) => applyFormat('fontName', e.target.value)}
                defaultValue="Roboto"
                className="bg-transparent text-[11.5px] font-medium px-1.5 py-0.5 rounded hover:bg-black/5 cursor-pointer focus:outline-none"
                title="Font"
              >
                <option value="Roboto">Sans Serif</option>
                <option value="Georgia">Serif</option>
                <option value="monospace">Fixed Width</option>
              </select>

              <select
                onChange={(e) => applyFormat('fontSize', e.target.value)}
                defaultValue="3"
                className="bg-transparent text-[11.5px] font-bold px-1.5 py-0.5 rounded hover:bg-black/5 cursor-pointer focus:outline-none"
                title="Text Size (TT)"
              >
                <option value="2">TT Small</option>
                <option value="3">TT Normal</option>
                <option value="5">TT Large</option>
              </select>

              <span className="h-4 w-px bg-[#DADCE0] dark:bg-white/15 mx-0.5" />

              <button type="button" onClick={() => applyFormat('bold')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Bold">
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('italic')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Italic">
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('underline')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Underline">
                <Underline className="w-3.5 h-3.5" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowColorMenu((v) => !v)}
                  className="px-1.5 py-1 rounded hover:bg-black/5 text-[12px] font-bold flex items-center gap-0.5 cursor-pointer"
                  title="Text color"
                >
                  <span className="underline decoration-[#0B57D0] decoration-2">A</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showColorMenu && (
                  <div className="absolute bottom-8 left-0 z-50 p-1.5 rounded-xl bg-white dark:bg-[#111b21] shadow-lg border border-[#DADCE0] flex items-center gap-1">
                    {TEXT_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          applyFormat('foreColor', hex);
                          setShowColorMenu(false);
                        }}
                        className="w-5 h-5 rounded-full border border-black/15 cursor-pointer"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <span className="h-4 w-px bg-[#DADCE0] dark:bg-white/15 mx-0.5" />

              <button type="button" onClick={() => applyFormat('justifyLeft')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Align left">
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('justifyCenter')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Align center">
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('insertOrderedList')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Numbered list">
                <ListOrdered className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('insertUnorderedList')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Bulleted list">
                <List className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => applyFormat('formatBlock', 'blockquote')} className="p-1.5 rounded hover:bg-black/5 cursor-pointer" title="Quote">
                <Quote className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Hidden File & Photo Inputs */}
          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleAttachFile} />
          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handleInsertPhoto} />

          {/* Bottom Gmail Action Bar */}
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-[#ECEFF1]/60 dark:border-white/10 relative">
            <div className="flex items-center gap-1.5">
              {/* Split Blue #0B57D0 Send Button */}
              <div className="relative inline-flex items-center">
                <button
                  type="submit"
                  disabled={!isSignedIn || sending}
                  title={isSignedIn ? 'Send via Gmail API' : 'Sign in with Google first'}
                  className="h-9 pl-4 pr-3 rounded-l-full bg-[#0B57D0] hover:bg-[#0842a0] disabled:opacity-45 text-white text-[13px] font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {sending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
                <button
                  type="button"
                  disabled={!isSignedIn || sending}
                  onClick={() => setShowScheduleMenu((v) => !v)}
                  className="h-9 px-2 rounded-r-full bg-[#0B57D0] hover:bg-[#0842a0] disabled:opacity-45 border-l border-white/25 text-white flex items-center justify-center cursor-pointer"
                  title="More send options (Schedule send)"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {showScheduleMenu && (
                  <div className="absolute bottom-11 left-0 z-50 w-44 py-1 rounded-xl bg-white dark:bg-[#202c33] shadow-lg border border-[#DADCE0] dark:border-white/10 text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowScheduleMenu(false);
                        onScheduleToast?.(`Scheduled send queued for ${to || 'recipient'} (Tomorrow 8:00 AM)`);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F2F6FC] dark:hover:bg-white/10 flex items-center gap-2 text-[#1F1F1F] dark:text-white cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#0B57D0]" />
                      <span>Schedule send</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFormatToolbar((v) => !v)}
                className={`px-2 py-1.5 rounded-lg text-[13px] font-bold underline cursor-pointer ${
                  showFormatToolbar
                    ? 'bg-[#D3E3FD] text-[#001D35]'
                    : 'text-[#444746] dark:text-[#aebac1] hover:bg-black/5'
                }`}
                title="Formatting options (Aa)"
              >
                Aa
              </button>

              <button
                type="button"
                onClick={handleAiComposeAssist}
                disabled={draftingAi}
                className="p-1.5 rounded-full hover:bg-[#EAF1FB] text-[#0B57D0] dark:text-sky-400 cursor-pointer"
                title="AI Draft Assistant"
              >
                {draftingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
                title="Attach files"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleInsertLink}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
                title="Insert link"
              >
                <LinkIcon className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowEmojiMenu((v) => !v)}
                  className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
                  title="Insert emoji"
                >
                  <Smile className="w-4 h-4" />
                </button>
                {showEmojiMenu && (
                  <div className="absolute bottom-9 left-0 z-50 p-1.5 rounded-xl bg-white dark:bg-[#202c33] shadow-lg border border-[#DADCE0] flex items-center gap-1">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          applyFormat('insertText', em);
                          setShowEmojiMenu(false);
                        }}
                        className="p-1 text-base hover:bg-black/5 rounded cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
                title="Insert photo"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (editorRef.current) editorRef.current.innerHTML = '';
                onClose?.();
              }}
              className="p-1.5 rounded-full hover:bg-rose-50 dark:hover:bg-rose-500/15 text-[#444746] hover:text-rose-600 dark:text-[#aebac1] cursor-pointer"
              title="Discard draft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
