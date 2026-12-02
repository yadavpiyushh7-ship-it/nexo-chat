import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Play, Sparkles, Share2, BookmarkPlus, X, Loader2, ChevronDown, Mic, MicOff, History, ArrowUpLeft, ArrowLeft } from 'lucide-react';
import { YouTubeLecturesIcon } from './WhatsAppIcons';
import { requestAI } from '../lib/aiClient';
import { YOUTUBE_CS_CATALOG, filterAndRankCatalog } from '../data/youtubeCatalog';
import { useGoogleAuth } from '../lib/googleApis';

const RECENT_YT_SEARCHES_KEY = 'nexo_yt_recent_searches_v1';
const CS_PLACEMENT_SUGGESTIONS = [
  'dsa gate smashers',
  'dsa in java full course',
  'dsa kunal kushwaha',
  'operating system playlist',
  'computer networks gate smashers',
  'dbms full course',
  'system design interview',
  'sql placement questions',
  'apna college dsa',
  'striver a2z dsa sheet',
];

function fetchYouTubeJsonpSuggestions(query) {
  if (typeof window === 'undefined' || !query.trim()) return Promise.resolve([]);
  return new Promise((resolve) => {
    const cbName = `__nexoYtSug_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      try {
        delete window[cbName];
      } catch {
        window[cbName] = undefined;
      }
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve([]);
      }
    }, 1800);

    window[cbName] = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      try {
        const rawList = Array.isArray(payload?.[1]) ? payload[1] : [];
        const items = rawList
          .map((entry) => (Array.isArray(entry) ? entry[0] : entry))
          .filter((s) => typeof s === 'string' && s.trim());
        resolve(items);
      } catch {
        resolve([]);
      }
    };

    script.src = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(query.trim())}&callback=${cbName}`;
    script.async = true;
    script.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve([]);
      }
    };
    document.head.appendChild(script);
  });
}

const TOPICS = [
  'All',
  'DSA',
  'Operating Systems',
  'Computer Networks',
  'DBMS',
  'System Design',
  'Apna College',
  'Gate Smashers',
  'Placement Prep',
];

function extractYouTubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function YouTubeHubView({ chats = [], onSendMessageToChat, onSaveToVault, onShowToast, onBackToChats }) {
  const { token: googleToken } = useGoogleAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState('All');
  const [videos, setVideos] = useState(YOUTUBE_CS_CATALOG);
  const [visibleCount, setVisibleCount] = useState(21);
  const [searching, setSearching] = useState(false);
  const [searchLabel, setSearchLabel] = useState(`Comprehensive CSE & Placement Catalog (${YOUTUBE_CS_CATALOG.length} Lectures)`);
  const [targetChatId, setTargetChatId] = useState(chats[0]?.id || 'self_vault');
  const [isListening, setIsListening] = useState(false);
  const voiceRecRef = useRef(null);

  // Live Autocomplete & Instant Debounced Search state
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = localStorage.getItem(RECENT_YT_SEARCHES_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [remoteSuggestions, setRemoteSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const searchBoxRef = useRef(null);
  const debounceSearchRef = useRef(null);
  const skipFirstEmptyDebounceRef = useRef(true);

  const saveSearchToHistory = (q) => {
    const clean = (q || '').trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem(RECENT_YT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch JSONP YouTube suggestions + 350ms debounced instant search as user types
  useEffect(() => {
    const q = searchQuery.trim();
    if (debounceSearchRef.current) clearTimeout(debounceSearchRef.current);

    let cancelled = false;
    if (q) {
      fetchYouTubeJsonpSuggestions(q).then((items) => {
        if (!cancelled) setRemoteSuggestions(items);
      });
    } else {
      setRemoteSuggestions([]);
    }

    if (skipFirstEmptyDebounceRef.current && !q) {
      skipFirstEmptyDebounceRef.current = false;
      return () => {
        cancelled = true;
      };
    }
    skipFirstEmptyDebounceRef.current = false;

    debounceSearchRef.current = setTimeout(() => {
      runLiveSearch(q);
    }, 350);

    return () => {
      cancelled = true;
      if (debounceSearchRef.current) clearTimeout(debounceSearchRef.current);
    };
  }, [searchQuery]);

  const combinedSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const results = [];
    const seen = new Set();

    const addItem = (text, isRecent = false) => {
      const t = String(text || '').trim();
      const key = t.toLowerCase();
      if (!t || seen.has(key)) return;
      seen.add(key);
      results.push({ text: t, isRecent });
    };

    // Matching recent history first
    recentSearches
      .filter((r) => !q || r.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((r) => addItem(r, true));

    // Live JSONP YouTube suggestions
    remoteSuggestions.forEach((s) => addItem(s, false));

    // Instant CS & Placement suggestions
    CS_PLACEMENT_SUGGESTIONS
      .filter((s) => !q || s.toLowerCase().includes(q) || q.split(/\s+/).some((tok) => s.toLowerCase().includes(tok)))
      .forEach((s) => addItem(s, false));

    if (results.length < 8) {
      CS_PLACEMENT_SUGGESTIONS.forEach((s) => {
        if (results.length < 8 && (!q || s.toLowerCase().includes(q[0] || ''))) {
          addItem(s, false);
        }
      });
    }

    return results.slice(0, 9);
  }, [searchQuery, recentSearches, remoteSuggestions]);

  // In-app Player Modal with Side-by-Side AI Timestamped Notes
  const [playingVideo, setPlayingVideo] = useState(null);
  const [playerNotes, setPlayerNotes] = useState('');
  const [playerNotesLoading, setPlayerNotesLoading] = useState(false);

  // Standalone Link Notes Analyzer
  const [linkInput, setLinkInput] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [generatedNotes, setGeneratedNotes] = useState('');

  const handleVoiceSearch = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      onShowToast?.('Voice search requires Chrome or Edge browser support.');
      return;
    }
    if (isListening && voiceRecRef.current) {
      voiceRecRef.current.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (spoken) {
        setSearchQuery(spoken);
        runLiveSearch(spoken);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    voiceRecRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const runLiveSearch = async (queryText) => {
    const q = (queryText ?? searchQuery).trim();
    if (!q) {
      setVideos(YOUTUBE_CS_CATALOG);
      setVisibleCount(21);
      setSearchLabel(`Comprehensive CSE & Placement Catalog (${YOUTUBE_CS_CATALOG.length} Lectures)`);
      return;
    }

    setSearching(true);
    setActiveTopic('All');
    setVisibleCount(24);

    // 1. Live YouTube Data API v3 directly via VITE_YOUTUBE_API_KEY or Google OAuth Bearer Token
    const ytKey = import.meta.env.VITE_YOUTUBE_API_KEY;
    if (ytKey || googleToken) {
      try {
        const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&q=${encodeURIComponent(q)}${ytKey ? `&key=${ytKey}` : ''}`;
        const ytRes = await fetch(ytUrl, {
          headers: googleToken && !ytKey ? { Authorization: `Bearer ${googleToken}` } : undefined,
        });
        if (ytRes.ok) {
          const data = await ytRes.json();
          if (Array.isArray(data.items) && data.items.length > 0) {
            const apiVids = data.items.map((item) => ({
              id: item.id.videoId,
              videoId: item.id.videoId,
              topic: q,
              title: item.snippet.title,
              channel: item.snippet.channelTitle,
              thumbnail: item.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${item.id.videoId}/hqdefault.jpg`,
              duration: 'HD',
            }));
            const seen = new Set(apiVids.map((v) => v.videoId));
            const extraCatalog = filterAndRankCatalog(q, YOUTUBE_CS_CATALOG.length).filter((v) => !seen.has(v.videoId));
            setVideos([...apiVids, ...extraCatalog]);
            setSearchLabel(`YouTube Data API v3 results for "${q}" (${apiVids.length})`);
            setSearching(false);
            return;
          }
        }
      } catch (err) {
        console.warn('YouTube Data API v3 fallback:', err);
      }
    }

    // 2. Server-side /api/youtube fallback
    try {
      const res = await fetch(`/api/youtube?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          const seen = new Set(data.videos.map((v) => v.videoId));
          const extraCatalog = filterAndRankCatalog(q, YOUTUBE_CS_CATALOG.length).filter(
            (v) => !seen.has(v.videoId)
          );
          const merged = [...data.videos, ...extraCatalog];
          setVideos(merged);
          setSearchLabel(`Results for "${q}" (${data.videos.length} matches + related)`);
          setSearching(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Live YouTube proxy warning:', err);
    }

    const ranked = filterAndRankCatalog(q, YOUTUBE_CS_CATALOG.length);
    setVideos(ranked);
    setSearchLabel(`Catalog matches for "${q}" (${ranked.length})`);
    setSearching(false);
  };

  const handleSelectSuggestion = (text) => {
    if (debounceSearchRef.current) clearTimeout(debounceSearchRef.current);
    setSearchQuery(text);
    setSuggestionsOpen(false);
    setActiveSuggestionIdx(-1);
    saveSearchToHistory(text);
    runLiveSearch(text);
  };

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    if (debounceSearchRef.current) clearTimeout(debounceSearchRef.current);
    const chosen =
      suggestionsOpen && activeSuggestionIdx >= 0 && combinedSuggestions[activeSuggestionIdx]
        ? combinedSuggestions[activeSuggestionIdx].text
        : searchQuery;
    setSuggestionsOpen(false);
    setActiveSuggestionIdx(-1);
    if (chosen.trim()) {
      setSearchQuery(chosen);
      saveSearchToHistory(chosen);
    }
    runLiveSearch(chosen);
  };

  const openVideoPlayer = async (vid) => {
    setPlayingVideo(vid);
    setPlayerNotes('');
    setPlayerNotesLoading(true);
    try {
      const res = await requestAI({
        mode: 'youtube_notes',
        videoTitle: vid.title,
        videoUrl: `https://www.youtube.com/watch?v=${vid.videoId}`,
        text: `${vid.title} (${vid.channel})`,
      });
      setPlayerNotes(res);
    } finally {
      setPlayerNotesLoading(false);
    }
  };

  const handleGenerateNotes = async (videoOrUrl) => {
    const isObj = typeof videoOrUrl === 'object' && videoOrUrl !== null;
    const url = isObj ? `https://www.youtube.com/watch?v=${videoOrUrl.videoId}` : videoOrUrl;
    const title = isObj ? videoOrUrl.title : linkInput;

    if (!url && !title) return;
    setNotesLoading(true);
    setGeneratedNotes('');
    try {
      const res = await requestAI({
        mode: 'youtube_notes',
        videoTitle: title,
        videoUrl: url,
        text: title || url,
      });
      setGeneratedNotes(res);
    } finally {
      setNotesLoading(false);
    }
  };

  const handleShareVideoInChat = (vid) => {
    onSendMessageToChat?.(targetChatId, {
      text: '',
      youtubeVideo: {
        videoId: vid.videoId,
        title: vid.title,
        channelTitle: vid.channel,
      },
    });
    onShowToast?.(`Shared "${vid.title.slice(0, 32)}..." into chat!`);
  };

  const filteredVideos = videos.filter((v) => {
    if (activeTopic === 'All') return true;
    const hay = `${v.topic} ${v.channel} ${v.title}`.toLowerCase();
    if (activeTopic === 'Operating Systems') return v.topic === 'OS' || hay.includes('operating system');
    if (activeTopic === 'Computer Networks') return v.topic === 'CN' || hay.includes('computer network') || hay.includes('networking');
    if (activeTopic === 'Placement Prep') return hay.includes('placement') || hay.includes('interview') || hay.includes('sde') || hay.includes('dsa');
    return v.topic === activeTopic || hay.includes(activeTopic.toLowerCase());
  });
  const displayedVideos = filteredVideos.slice(0, visibleCount);
  const hasMoreVideos = filteredVideos.length > visibleCount;

  return (
    <div className="flex-1 w-full max-w-full h-full flex flex-col bg-white dark:bg-[#0F0F0F] overflow-hidden overflow-x-hidden">
      {/* Authentic YouTube Top Header */}
      <div className="min-h-[64px] px-4 sm:px-6 py-2 bg-white dark:bg-[#0F0F0F] border-b border-[#e5e5e5] dark:border-[#272727] flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        {/* Left: Red YouTube Play Badge + Lectures Hub */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          {onBackToChats && (
            <button
              type="button"
              onClick={onBackToChats}
              className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#0F0F0F] dark:text-white cursor-pointer"
              title="Back to Chats"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="p-1 rounded-lg flex items-center justify-center">
            <YouTubeLecturesIcon active className="w-7 h-7" />
          </div>
          <h2 className="font-semibold text-[20px] tracking-tight text-[#0F0F0F] dark:text-white whitespace-nowrap">
            Lectures Hub
          </h2>
        </div>

        {/* Center: Authentic YouTube Split-Pill Search Bar + Live Autocomplete + Voice Mic */}
        <div
          ref={searchBoxRef}
          className="relative flex items-center flex-1 max-w-xl min-w-[210px] order-3 sm:order-2 w-full sm:w-auto z-40"
        >
          <form onSubmit={handleSearchSubmit} className="flex items-center flex-1 w-full">
            <div className="flex items-center flex-1 h-10 px-4 border border-[#CCCCCC] dark:border-[#303030] rounded-l-full bg-white dark:bg-[#121212] text-[15px] focus-within:border-[#1C62B9] dark:focus-within:border-[#1C62B9] transition-colors">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSuggestionsOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSuggestionsOpen(true);
                  setActiveSuggestionIdx(-1);
                }}
                onKeyDown={(e) => {
                  if (!suggestionsOpen || combinedSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveSuggestionIdx((idx) => (idx + 1) % combinedSuggestions.length);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveSuggestionIdx((idx) =>
                      idx <= 0 ? combinedSuggestions.length - 1 : idx - 1
                    );
                  } else if (e.key === 'Escape') {
                    setSuggestionsOpen(false);
                    setActiveSuggestionIdx(-1);
                  }
                }}
                placeholder="Search"
                aria-label="Search lectures"
                autoComplete="off"
                className="w-full bg-transparent text-[15px] text-[#0F0F0F] dark:text-white placeholder:text-[#606060] dark:placeholder:text-[#aaaaaa] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    if (debounceSearchRef.current) clearTimeout(debounceSearchRef.current);
                    setSearchQuery('');
                    setSuggestionsOpen(true);
                    runLiveSearch('');
                  }}
                  aria-label="Clear search"
                  className="p-1 -mr-1.5 rounded-full hover:bg-[#F2F2F2] dark:hover:bg-[#272727] text-[#606060] dark:text-[#aaaaaa] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={searching}
              title="Search"
              aria-label="Search"
              className="w-16 h-10 bg-[#F8F8F8] hover:bg-[#F0F0F0] dark:bg-[#222222] dark:hover:bg-[#303030] border border-l-0 border-[#CCCCCC] dark:border-[#303030] rounded-r-full flex items-center justify-center text-[#0F0F0F] dark:text-white cursor-pointer flex-shrink-0"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-5 h-5" strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              onClick={handleVoiceSearch}
              title={isListening ? 'Stop voice search' : 'Search with your voice'}
              aria-label="Search with your voice"
              className={`ml-3 w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-[#F2F2F2] hover:bg-[#E5E5E5] dark:bg-[#222222] dark:hover:bg-[#303030] text-[#0F0F0F] dark:text-white'
              }`}
            >
              {isListening ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
            </button>
          </form>

          {/* YouTube-Style Live Autocomplete Dropdown */}
          {suggestionsOpen && combinedSuggestions.length > 0 && (
            <div className="absolute left-0 right-12 top-11 bg-white dark:bg-[#212121] rounded-2xl shadow-xl border border-[#E5E5E5] dark:border-[#303030] py-2 overflow-hidden z-50">
              {combinedSuggestions.map((sug, idx) => {
                const isActive = idx === activeSuggestionIdx;
                return (
                  <button
                    key={`${sug.text}_${idx}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(sug.text);
                    }}
                    className={`w-full px-4 py-2 text-left text-[14px] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#F2F2F2] dark:bg-[#383838]'
                        : 'hover:bg-[#F2F2F2] dark:hover:bg-[#303030]'
                    } text-[#0F0F0F] dark:text-white`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {sug.isRecent ? (
                        <History className="w-4 h-4 text-[#606060] dark:text-[#aaaaaa] flex-shrink-0" />
                      ) : (
                        <Search className="w-4 h-4 text-[#606060] dark:text-[#aaaaaa] flex-shrink-0" />
                      )}
                      <span className="truncate font-medium">{sug.text}</span>
                    </span>
                    <ArrowUpLeft className="w-3.5 h-3.5 text-[#888888] flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Target Chat Selector Pill */}
        <div className="flex items-center gap-2 order-2 sm:order-3 flex-shrink-0">
          <select
            value={targetChatId}
            onChange={(e) => setTargetChatId(e.target.value)}
            className="px-3.5 py-1.5 rounded-full bg-[#F2F2F2] dark:bg-[#222222] text-[12.5px] font-medium text-[#0F0F0F] dark:text-white border border-black/10 dark:border-white/10 max-w-[185px] cursor-pointer focus:outline-none"
          >
            {chats.map((c) => (
              <option key={c.id} value={c.id}>
                Share to: {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Chips Row */}
      <div className="px-4 sm:px-6 py-2.5 bg-white dark:bg-[#0F0F0F] border-b border-[#e5e5e5]/70 dark:border-[#272727] flex items-center gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setActiveTopic(t);
              setVisibleCount(24);
            }}
            className={`px-3 py-1.5 rounded-lg text-[13.5px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              activeTopic === t
                ? 'bg-[#0F0F0F] text-[#FFFFFF] dark:bg-white dark:text-[#0F0F0F]'
                : 'bg-[#F2F2F2] hover:bg-[#E5E5E5] dark:bg-[#272727] dark:hover:bg-[#3F3F3F] text-[#0F0F0F] dark:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 md:pb-6">
        <div className="max-w-5xl mx-auto space-y-5">
          {/* Status line + AI YouTube Link Analyzer */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8F9FA] dark:bg-[#111b21] border border-black/5 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#7b2cbf] dark:text-purple-400 block">
                Paste Any YouTube Link → Play + AI Notes
              </span>
              <p className="text-[12px] text-[#606060] dark:text-[#aaaaaa] truncate mt-0.5">
                {searchLabel}
              </p>
            </div>
            <div className="flex gap-2 flex-1 max-w-lg">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="flex-1 px-3.5 py-2 rounded-full bg-white dark:bg-[#202c33] border border-[#CCCCCC] dark:border-[#303030] text-[13.5px] text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#7b2cbf]"
              />
              <button
                type="button"
                onClick={() => handleGenerateNotes(linkInput)}
                disabled={notesLoading || !linkInput.trim()}
                className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              >
                {notesLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>AI Notes</span>
              </button>
              {extractYouTubeId(linkInput) && (
                <button
                  type="button"
                  onClick={() =>
                    openVideoPlayer({
                      videoId: extractYouTubeId(linkInput),
                      title: 'YouTube Lecture Player',
                      channel: 'YouTube',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-rose-600 text-white text-[12.5px] font-semibold cursor-pointer"
                  title="Play pasted link"
                >
                  <Play className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>
          </div>

          {/* Standalone Generated Notes Output */}
          {generatedNotes && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111b21] border border-[#7b2cbf]/30 shadow-md space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#7b2cbf] dark:text-purple-400">
                  AI Timestamped Lecture Notes & Interview Questions
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToVault?.(generatedNotes, '#Notes');
                      onShowToast?.('Lecture notes saved (#Notes)!');
                    }}
                    className="px-3 py-1 rounded-lg bg-[#00a884]/15 text-[#00a884] dark:text-[#25d366] text-[12px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save Notes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeneratedNotes('')}
                    className="p-1 text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-[13.5px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto bg-[#f0f2f5] dark:bg-[#202c33] p-4 rounded-xl select-text cursor-text">
                {generatedNotes}
              </div>
            </div>
          )}

          {/* Lecture Cards Grid (20+ results) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedVideos.map((vid, idx) => (
              <div
                key={`${vid.id || vid.videoId}_${idx}`}
                className="rounded-2xl bg-white dark:bg-[#111b21] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden flex flex-col"
              >
                <div
                  onClick={() => openVideoPlayer(vid)}
                  className="relative aspect-video bg-slate-900 cursor-pointer group overflow-hidden"
                >
                  <img
                    src={vid.thumbnail || `https://i.ytimg.com/vi/${vid.videoId}/hqdefault.jpg`}
                    alt={vid.title}
                    loading="lazy"
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-5 h-5 ml-0.5 fill-current" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[10.5px] font-mono">
                    {vid.duration || 'HD'}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase">
                      {vid.channel}
                    </span>
                    <h4
                      onClick={() => openVideoPlayer(vid)}
                      className="text-[14px] font-bold text-[#111b21] dark:text-white mt-1 line-clamp-2 cursor-pointer hover:text-[#0055ff]"
                    >
                      {vid.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => handleShareVideoInChat(vid)}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#0055ff] hover:bg-[#0044cc] text-white text-[12px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openVideoPlayer(vid)}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#7b2cbf]/15 hover:bg-[#7b2cbf]/25 text-[#7b2cbf] dark:text-purple-300 text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Play + AI Notes</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Load More Videos Button */}
          {hasMoreVideos && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 18)}
                className="px-6 py-2.5 rounded-full bg-white dark:bg-[#202c33] hover:bg-[#0055ff] hover:text-white text-[#111b21] dark:text-white border border-black/10 dark:border-white/10 text-[13.5px] font-bold flex items-center gap-2 shadow-sm cursor-pointer transition-all"
              >
                <ChevronDown className="w-4 h-4" />
                <span>Load More Videos ({filteredVideos.length - visibleCount} more)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* In-App Player Modal with Side-by-Side AI Timestamped Notes & Share Card */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-6xl bg-white dark:bg-[#111b21] rounded-3xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[92vh]">
            <div className="px-4 sm:px-5 py-3.5 bg-[#202c33] flex items-center justify-between text-white gap-3 flex-shrink-0">
              <div className="min-w-0">
                <h4 className="text-[15px] font-bold truncate">{playingVideo.title}</h4>
                <span className="text-[12px] text-slate-400">{playingVideo.channel}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => handleShareVideoInChat(playingVideo)}
                  className="px-3 py-1.5 rounded-xl bg-[#0055ff] hover:bg-[#0044cc] text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Share Video Card to Chat</span>
                  <span className="sm:hidden">Share</span>
                </button>
                <button
                  onClick={() => setPlayingVideo(null)}
                  className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Video Iframe */}
              <div className="lg:col-span-7 bg-black flex items-center justify-center">
                <div className="w-full aspect-video">
                  <iframe
                    src={`https://www.youtube.com/embed/${playingVideo.videoId}?autoplay=1&rel=0&modestbranding=1`}
                    title={playingVideo.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>

              {/* Side-by-Side AI Timestamped Notes Panel */}
              <div className="lg:col-span-5 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#182229] overflow-hidden max-h-[45vh] lg:max-h-full">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between flex-shrink-0">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#7b2cbf] dark:text-purple-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>AI Timestamped Notes</span>
                  </span>
                  {playerNotes && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToVault?.(playerNotes, '#Notes');
                        onShowToast?.('Video notes saved!');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#00a884] text-white text-[11.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save Notes</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4 text-[13px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-wrap leading-relaxed">
                  {playerNotesLoading ? (
                    <div className="h-full flex flex-col items-center justify-center gap-2 py-8 text-[#8696a0]">
                      <Loader2 className="w-6 h-6 animate-spin text-[#7b2cbf]" />
                      <span>Generating timestamped study notes & interview Qs...</span>
                    </div>
                  ) : (
                    playerNotes
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
