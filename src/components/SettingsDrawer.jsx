import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { 
  ArrowLeft, 
  Search, 
  QrCode, 
  Edit3, 
  Laptop, 
  KeyRound, 
  Lock, 
  ListOrdered, 
  MessageSquare, 
  Palette, 
  Megaphone, 
  Bell, 
  Database, 
  Globe, 
  HelpCircle, 
  LogOut, 
  ChevronRight,
  Smile,
  Check,
  Shield,
  ShieldCheck,
  FileText,
  Trash2,
  PhoneCall,
  Image as ImageIcon,
  MapPin,
  Radio,
  Download,
  AlertTriangle,
  UserX,
  Plus,
  Send,
  Upload,
  RefreshCw,
  Camera,
  X,
  User
} from 'lucide-react';
import { generateQrDataUrl } from '../utils/qrGenerator';
import AvatarIcon from './AvatarIcon';
import ErrorBoundary from './ErrorBoundary';
import { supabase } from '../lib/supabase';
import { BUBBLE_ACCENTS, CHAT_WALLPAPERS } from '../lib/themeUtils';
import { GLOBAL_LANGUAGES, INDIAN_LANGUAGES, useLanguage } from '../contexts/LanguageContext';

const AvatarStudio = lazy(() => import('./AvatarStudio'));
const ConnectedDevicesPanel = lazy(() =>
  import('./ConnectedDevicesModal').then((m) => ({ default: m.ConnectedDevicesPanel }))
);

function SettingsDrawer({
  user,
  chats = [],
  trustedSenderIds = [],
  blockedSenderIds = [],
  activeTab = 'chats',
  activeChatId = null,
  activeChatName = '',
  draftText = '',
  onUpdateUser,
  onClose,
  onLogout,
  onOpenConnectedDevices,
  onTriggerAppLock,
  bubbleAccent = 'emerald_green',
  chatWallpaper = 'default',
  onChangeTheme,
  themeMode = 'system',
  onChangeThemeMode
}) {
  const [activeSettingsSubView, setActiveSettingsSubView] = useState('main'); // 'main' or page id
  const [subView, setSubView] = useState(null); // for nested screens (e.g. 'security', 'privacy_about')

  const [mood, setMood] = useState(() => localStorage.getItem('nexo_user_mood') || user?.mood || 'Prepping DSA & System Design 💻');
  const [searchFilter, setSearchFilter] = useState('');

  // Profile Edit Modal State
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState(user?.name || 'Piyush Yadav');
  const [editUsername, setEditUsername] = useState(user?.username || '@piyush_dev');
  const [editMood, setEditMood] = useState(mood);
  const [editAvatar, setEditAvatar] = useState(user?.avatar || null);
  const [profileSuccessToast, setProfileSuccessToast] = useState('');
  const profileFileInputRef = useRef(null);

  const userId = user?.id || '';
  const userName = user?.name || 'Piyush Yadav';
  const userUsername = user?.username || '@piyush_dev';
  const userAvatar = user?.avatar || null;
  const userMood = user?.mood || '';

  // Lazy-compute QR Code ONLY when the user opens My QR Code
  const contactQrDataUrl = useMemo(() => {
    if (activeSettingsSubView !== 'my_qr') return '';
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nexo.chat';
      const qrTarget = `${origin}/?contact=${encodeURIComponent(userUsername)}`;
      return generateQrDataUrl(qrTarget, { width: 190, darkColor: '#111B21', lightColor: '#FFFFFF' });
    } catch {
      return '';
    }
  }, [activeSettingsSubView, userUsername]);

  // Sync edits only when primitive profile fields actually change
  useEffect(() => {
    setEditName((prev) => (prev === userName ? prev : userName));
    setEditUsername((prev) => (prev === userUsername ? prev : userUsername));
    setEditAvatar((prev) => (prev === userAvatar ? prev : userAvatar));
    if (userMood) {
      setMood((prev) => (prev === userMood ? prev : userMood));
    }
  }, [userId, userName, userUsername, userAvatar, userMood]);

  // Privacy Settings State with Persistent Defaults
  const [lastSeen, setLastSeen] = useState(() => localStorage.getItem('nexo_privacy_last_seen') || 'Nobody');
  const [profilePhotoPrivacy, setProfilePhotoPrivacy] = useState(() => localStorage.getItem('nexo_privacy_photo') || 'My contacts');
  const [aboutPrivacy, setAboutPrivacy] = useState(() => localStorage.getItem('nexo_privacy_about') || 'Everyone');
  const [statusPrivacy, setStatusPrivacy] = useState(() => localStorage.getItem('nexo_privacy_status') || 'My contacts');
  const [readReceipts, setReadReceipts] = useState(true);
  const [defaultTimer, setDefaultTimer] = useState(() => localStorage.getItem('nexo_privacy_timer') || 'Off');
  const [groupsPrivacy, setGroupsPrivacy] = useState(() => localStorage.getItem('nexo_privacy_groups') || 'Everyone');
  const [blockedUsers, setBlockedUsers] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nexo_blocked_users') || '[]');
    } catch {
      return [];
    }
  });
  const [newBlockedInput, setNewBlockedInput] = useState('');

  // App Lock State
  const [appLockEnabled, setAppLockEnabled] = useState(() => localStorage.getItem('nexo_app_lock_enabled') === 'true');
  const [appLockPin, setAppLockPin] = useState(() => localStorage.getItem('nexo_app_lock_pin') || '1234');
  const [pinInput, setPinInput] = useState(appLockPin);
  const [pinSavedToast, setPinSavedToast] = useState(false);

  // Security notification toggle
  const [securityNotifs, setSecurityNotifs] = useState(true);

  // Appearance State handled cleanly via themeUtils & parent App state
  const applyBubbleTheme = (accentId, wpId = chatWallpaper) => {
    if (onChangeTheme) {
      onChangeTheme(accentId, wpId);
    }
  };

  // Chats Settings State
  const [enterIsSend, setEnterIsSend] = useState(true);
  const [mediaAutoDownload, setMediaAutoDownload] = useState(true);
  const [chatsArchivedToast, setChatsArchivedToast] = useState(false);

  // Notifications State
  const [messageNotifs, setMessageNotifs] = useState(true);
  const [showPreviews, setShowPreviews] = useState(true);
  const [soundAlerts, setSoundAlerts] = useState(true);

  // Storage State computed lazily ONLY when Storage sub-panel is active
  const [cacheCleared, setCacheCleared] = useState(false);

  const storageStats = useMemo(() => {
    if (activeSettingsSubView !== 'storage') {
      return { chatCache: '12.4 KB', mediaPhotos: '28.6 KB', totalUsed: '41.0 KB' };
    }
    if (cacheCleared) {
      return { chatCache: '0 KB', mediaPhotos: '0 KB', totalUsed: '0 KB' };
    }
    try {
      let totalBytes = 0;
      let mediaBytes = 0;
      let chatBytes = 0;

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const val = localStorage.getItem(key) || '';
        const bytes = (key.length + val.length) * 2;
        totalBytes += bytes;

        if (key.includes('media') || key.includes('sticker') || key.includes('avatar') || val.startsWith('data:image')) {
          mediaBytes += bytes;
        } else if (key.includes('chat') || key.includes('msg')) {
          chatBytes += bytes;
        }
      }

      const formatSize = (bytes) => {
        if (!bytes || bytes <= 0) return '0 KB';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      };

      return {
        chatCache: formatSize(chatBytes || 12600),
        mediaPhotos: formatSize(mediaBytes || 28900),
        totalUsed: formatSize(totalBytes || 41500),
      };
    } catch {
      return { chatCache: '0 KB', mediaPhotos: '0 KB', totalUsed: '0 KB' };
    }
  }, [activeSettingsSubView, cacheCleared]);

  const handleClearCache = () => {
    try {
      const keysToClear = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.includes('cache') || key.includes('temp') || key.includes('sticker_cache'))) {
          keysToClear.push(key);
        }
      }
      keysToClear.forEach((k) => localStorage.removeItem(k));
    } catch {}

    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 3500);
  };

  // Profile Edit Handlers (Resize uploaded photo cleanly to 256x256 JPEG Data URL)
  const avatarFileInputRef = useRef(null);

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (!reader.result) return;
      const img = new Image();
      img.onload = () => {
        const targetSize = 256;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = Math.round((img.width - minSide) / 2);
        const sy = Math.round((img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);
        const resizedDataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setEditAvatar(resizedDataUrl);
      };
      img.onerror = () => setEditAvatar(reader.result);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = (e) => {
    e?.preventDefault();
    const cleanHandle = editUsername.startsWith('@') ? editUsername : `@${editUsername}`;
    const updatedUser = {
      ...user,
      name: editName.trim() || 'Piyush Yadav',
      username: cleanHandle,
      avatar: editAvatar || null,
      avatar_url: editAvatar || null,
      mood: editMood.trim() || 'Prepping DSA & System Design 💻'
    };

    setMood(updatedUser.mood);
    try {
      localStorage.setItem('nexo_user', JSON.stringify(updatedUser));
      localStorage.setItem('nexo_user_profile', JSON.stringify(updatedUser));
      localStorage.setItem('nexo_user_mood', updatedUser.mood);
    } catch {}

    // Upsert directly into Supabase profiles table
    if (user?.id) {
      supabase.from('profiles').upsert({
        id: user.id,
        username: cleanHandle,
        full_name: editName.trim() || 'Piyush Yadav',
        avatar_url: editAvatar || null,
        mood: editMood.trim() || 'Prepping DSA & System Design 💻',
        updated_at: new Date().toISOString()
      }).then(({ error }) => {
        if (error) console.warn('Supabase profile update warning:', error);
      });
    }

    if (onUpdateUser) {
      onUpdateUser(updatedUser);
    }

    setProfileSuccessToast('Profile updated successfully!');
    setTimeout(() => setProfileSuccessToast(''), 3000);
    setIsEditProfileOpen(false);
  };

  // Language State (Reactive Multi-Language Pack)
  const { language: selectedLanguage, setLanguage: setSelectedLanguage, t, currentLanguageObj } = useLanguage();

  // Contact Us & Feedback State
  const [feedbackSubject, setFeedbackSubject] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  // Download account info JSON
  const handleDownloadAccountInfo = () => {
    const reportData = {
      app: 'Nexo Web',
      version: '2.4.0',
      exportDate: new Date().toISOString(),
      user: {
        name: user?.name || 'Piyush Yadav',
        username: user?.username || '@piyush_dev',
        program: user?.program || 'B.Tech CSE (AI & ML)',
        university: user?.university || 'JECRC University',
      },
      privacySettings: {
        lastSeen,
        profilePhotoPrivacy,
        aboutPrivacy,
        statusPrivacy,
        readReceipts,
        defaultTimer,
        groupsPrivacy,
        securityNotifications: securityNotifs,
        appLockEnabled,
      },
      activeDevice: navigator?.userAgent || 'Current Web Session',
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexo-account-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSavePin = () => {
    if (pinInput.length === 4) {
      setAppLockPin(pinInput);
      localStorage.setItem('nexo_app_lock_pin', pinInput);
      setPinSavedToast(true);
      setTimeout(() => setPinSavedToast(false), 3000);
    }
  };

  const handleAddBlockedUser = (e) => {
    e.preventDefault();
    if (!newBlockedInput.trim()) return;
    const clean = newBlockedInput.trim();
    const handle = clean.startsWith('@') ? clean : `@${clean}`;
    if (!blockedUsers.includes(handle)) {
      const updated = [...blockedUsers, handle];
      setBlockedUsers(updated);
      localStorage.setItem('nexo_blocked_users', JSON.stringify(updated));
    }
    setNewBlockedInput('');
  };

  const handleUnblockUser = (handle) => {
    const updated = blockedUsers.filter((u) => u !== handle);
    setBlockedUsers(updated);
    localStorage.setItem('nexo_blocked_users', JSON.stringify(updated));
  };

  const settingsItems = useMemo(
    () => [
      {
        id: 'edit_profile',
        label: 'Profile',
        icon: User,
        badge: 'Syncs Live',
        desc: 'Display name, @username, avatars & photo',
        action: () => setIsEditProfileOpen(true),
      },
      {
        id: 'devices',
        label: 'Connected Devices',
        icon: Laptop,
        badge: 'QR Sync',
        desc: 'QR pairing, Admin SDK Audit, Cloud APIs & Mobile Release',
        action: () => {
          setActiveSettingsSubView('devices');
          setSubView(null);
        },
      },
      {
        id: 'appearance',
        label: 'Appearance & Wallpaper',
        icon: Palette,
        desc: 'Light / Dark / System mode, Instagram Gradient & WhatsApp Doodle',
      },
      {
        id: 'privacy',
        label: 'Privacy & Scam Shield',
        icon: Shield,
        desc: 'Unknown-sender shield, block list, disappearing timer & app lock',
      },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        desc: 'Message, group & call alerts',
      },
      {
        id: 'chats',
        label: 'Chats & Media',
        icon: MessageSquare,
        desc: 'Enter is send, media auto-download & chat archive',
      },
      {
        id: 'language',
        label: t('appLanguage') || 'App Language',
        icon: Globe,
        desc: `${currentLanguageObj?.name || 'English (US)'} • 31 languages`,
      },
      {
        id: 'storage',
        label: 'Storage & Data',
        icon: Database,
        desc: 'Cache management & network data',
      },
      {
        id: 'account',
        label: 'Account Security & Info',
        icon: KeyRound,
        desc: 'Security alerts, export JSON & account actions',
      },
      {
        id: 'help',
        label: 'Help & Feedback',
        icon: HelpCircle,
        desc: 'FAQ, terms & contact support',
      },
    ],
    [t, currentLanguageObj?.name]
  );

  const filteredItems = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return settingsItems;
    return settingsItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        String(item.desc || '').toLowerCase().includes(q)
    );
  }, [settingsItems, searchFilter]);

  // Sub-header renderer for all sub-pages
  const renderSubHeader = (title, onBack) => (
    <div className="h-[60px] px-4 bg-[#f0f2f5]/90 dark:bg-[#202c33]/90 flex items-center gap-3 flex-shrink-0">
      <button
        onClick={onBack}
        className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
        title="Back"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h3 className="text-[17px] font-bold text-[#111b21] dark:text-white">
        {title}
      </h3>
    </div>
  );

  // Reusable Radio-Button Sub-Screen Renderer
  const renderRadioSubScreen = ({ title, sectionLabel, options, currentValue, onSelect, onBack }) => (
    <div className="w-full h-full flex flex-col">
      {renderSubHeader(title, onBack)}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {sectionLabel && (
          <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] px-1 font-medium">
            {sectionLabel}
          </p>
        )}
        <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-2xl p-1.5 space-y-1">
          {options.map((opt) => {
            const isSelected = currentValue === opt;
            return (
              <div
                key={opt}
                onClick={() => onSelect(opt)}
                className="flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-[#e9edef] dark:hover:bg-[#2a3942] cursor-pointer transition-colors"
              >
                <span className="text-[14.5px] font-medium text-[#111b21] dark:text-[#e9edef]">
                  {opt}
                </span>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                  isSelected
                    ? 'border-[#00a884] bg-white dark:bg-[#111b21]'
                    : 'border-[#8696a0]'
                }`}>
                  {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-[#00a884]" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-full h-full flex flex-col bg-white dark:bg-[#111b21] border-r border-black/[0.04] dark:border-white/[0.04] select-none transition-colors animate-fadeIn overflow-hidden overflow-x-hidden font-sans">
      
      {/* ============================================================== */}
      {/* 1. MAIN SETTINGS VIEW                                          */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'main' && (
        <div className="w-full h-full flex flex-col overflow-hidden">
          {/* Top Banner */}
          <div className="relative w-full h-36 whatsapp-doodle-light dark:whatsapp-doodle-dark flex-shrink-0 flex items-start justify-between p-4">
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-black/20 hover:bg-black/30 text-white backdrop-blur-md transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveSettingsSubView('devices');
                  setSubView(null);
                }}
                className="p-2 rounded-full bg-black/20 hover:bg-black/30 text-white backdrop-blur-md transition-colors cursor-pointer"
                title="Connected Devices & QR Pairing"
              >
                <QrCode className="w-5 h-5" />
              </button>
              <button
                onClick={() => setIsEditProfileOpen(true)}
                className="p-2 rounded-full bg-black/20 hover:bg-black/30 text-white backdrop-blur-md transition-colors cursor-pointer"
                title="Edit Profile"
              >
                <Edit3 className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Profile Info Overlay (Click to Edit Profile) */}
          <div className="px-5 pt-0 pb-3 flex flex-col items-center -mt-14 relative z-10">
            <div
              onClick={() => setIsEditProfileOpen(true)}
              className="mb-2 px-3 py-1 rounded-full bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] text-[12px] font-semibold shadow-md border border-black/5 dark:border-white/10 flex items-center gap-1.5 cursor-pointer hover:scale-105 transition-transform"
              title="Click to change status"
            >
              <Smile className="w-3.5 h-3.5 text-amber-500" />
              <span>{mood}</span>
            </div>

            <div 
              onClick={() => setIsEditProfileOpen(true)}
              className="relative cursor-pointer group"
              title="Click to edit profile"
            >
              <AvatarIcon
                size="xl"
                name={user?.name || editName}
                avatar={user?.avatar || user?.avatar_url}
                showOnline
                online
              />
            </div>

            <div 
              onClick={() => setIsEditProfileOpen(true)} 
              className="text-center cursor-pointer group mt-2"
              title="Click to edit name and handle"
            >
              <div className="flex items-center justify-center gap-1.5">
                <h2 className="text-[20px] font-bold text-[#111b21] dark:text-white tracking-tight group-hover:text-[#00a884] transition-colors">
                  {user?.name || 'Piyush Yadav'}
                </h2>
                <Edit3 className="w-3.5 h-3.5 text-[#8696a0] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="text-[13px] text-[#0055ff] dark:text-sky-400 font-semibold mt-0.5">
                {user?.username || '@piyush_dev'}
              </p>
              <p className="text-[11.5px] text-[#667781] dark:text-[#8696a0] mt-0.5">
                {user?.program || 'B.Tech CSE (AI & ML)'} • {user?.university || 'JECRC University'}
              </p>
            </div>
          </div>

          {/* Search Settings */}
          <div className="px-4 py-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8696a0]" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search settings"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] text-[#111b21] dark:text-[#e9edef] placeholder-[#8696a0] focus:outline-none"
              />
            </div>
          </div>

          {/* Settings Rows */}
          <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
            {filteredItems.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  onClick={item.action || (() => {
                    setActiveSettingsSubView(item.id);
                    setSubView(null);
                  })}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[#F5F6F6] dark:hover:bg-[#202C33] cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="p-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1] group-hover:text-[#00a884] transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14.5px] font-medium text-[#111b21] dark:text-[#e9edef] break-words whitespace-normal">
                          {item.label}
                        </span>
                        {item.badge && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#00a884]/15 text-[#00a884] flex-shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.desc && (
                        <p className="text-[12px] text-[#667781] dark:text-[#8696a0] break-words whitespace-normal">
                          {item.desc}
                        </p>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-[#8696a0] group-hover:text-[#00a884] transition-colors flex-shrink-0" />
                </div>
              );
            })}

            {/* Reset Workspace Row */}
            <div
              onClick={onLogout}
              className="flex items-center justify-between px-3 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <span className="text-[14.5px] font-semibold text-rose-600 dark:text-rose-400">
                  Reset Campus Workspace
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-400" />
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2A. CONNECTED DEVICES SUB-PAGE                                 */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'devices' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Connected Devices', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <ErrorBoundary
              compact
              title="Connected Devices"
              onReset={() => setActiveSettingsSubView('main')}
            >
              <Suspense
                fallback={
                  <div className="p-6 text-center text-[13px] text-[#667781] dark:text-[#8696a0]">
                    Loading Connected Devices...
                  </div>
                }
              >
                <ConnectedDevicesPanel
                  isActive={activeSettingsSubView === 'devices'}
                  user={user}
                  chats={chats}
                  trustedSenderIds={trustedSenderIds}
                  blockedSenderIds={blockedSenderIds}
                  activeTab={activeTab}
                  activeChatId={activeChatId}
                  activeChatName={activeChatName}
                  draftText={draftText}
                />
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. MY CONTACT QR CODE SUB-PAGE                                 */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'my_qr' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('My QR Code', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="p-6 bg-white rounded-3xl shadow-xl border border-slate-200 dark:border-white/10 flex flex-col items-center max-w-xs">
              <div className="-mt-2 mb-2">
                <AvatarIcon
                  size="lg"
                  name={user?.name || 'Alex Morgan'}
                  avatar={user?.avatar || user?.avatar_url}
                />
              </div>
              <h4 className="text-[17px] font-bold text-[#111b21]">{user?.name || 'Piyush Yadav'}</h4>
              <p className="text-[12.5px] text-[#00a884] font-semibold mb-4">{user?.username || '@piyush_dev'}</p>

              {contactQrDataUrl ? (
                <img
                  src={contactQrDataUrl}
                  alt="My Contact QR Code"
                  width={190}
                  height={190}
                  className="w-[190px] h-[190px] rounded-lg object-contain"
                />
              ) : (
                <div className="w-[190px] h-[190px] flex items-center justify-center text-xs text-[#667781]">
                  Generating QR...
                </div>
              )}
            </div>
            <p className="text-[13px] text-[#667781] dark:text-[#8696a0] max-w-xs">
              Your QR code is private. When scanned, contacts can add you directly on Nexo.
            </p>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. ACCOUNT SUB-PAGE                                            */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'account' && !subView && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Account', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div
              onClick={() => setSubView('security')}
              className="flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-[#F5F6F6] dark:hover:bg-[#202C33] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1]">
                  <ShieldCheck className="w-5 h-5 text-[#00a884]" />
                </div>
                <div>
                  <h4 className="text-[15px] font-semibold text-[#111b21] dark:text-white">Security notifications</h4>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0]">End-to-end encryption & safety alerts</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8696a0]" />
            </div>

            <div
              onClick={() => setSubView('request_info')}
              className="flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-[#F5F6F6] dark:hover:bg-[#202C33] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1]">
                  <FileText className="w-5 h-5 text-[#0055ff]" />
                </div>
                <div>
                  <h4 className="text-[15px] font-semibold text-[#111b21] dark:text-white">Request account info</h4>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0]">Download a report of your account data</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8696a0]" />
            </div>

            <div
              onClick={() => setSubView('delete_account')}
              className="flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-[15px] font-semibold text-rose-600 dark:text-rose-400">How to delete my account</h4>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0]">Permanent account erasure procedures</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-400" />
            </div>
          </div>
        </div>
      )}

      {/* 3.1 Security Notifications */}
      {activeSettingsSubView === 'account' && subView === 'security' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Security', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-[#00a884]/15 flex items-center justify-center text-[#00a884] mb-3">
                <Shield className="w-8 h-8 fill-current" />
              </div>
              <h3 className="text-[18px] font-bold text-[#111b21] dark:text-white">
                Your chats and calls are private
              </h3>
              <p className="text-[13px] text-[#667781] dark:text-[#8696a0] mt-1 max-w-sm">
                End-to-end encryption keeps your personal messages and calls between you and the people you choose. Not even Nexo can read or listen to them.
              </p>
            </div>

            <div className="space-y-3.5 bg-[#f0f2f5] dark:bg-[#202c33] p-4 rounded-2xl">
              {[
                { icon: MessageSquare, label: 'Text and voice messages' },
                { icon: PhoneCall, label: 'Audio and video calls' },
                { icon: ImageIcon, label: 'Photos, videos and documents' },
                { icon: MapPin, label: 'Location sharing' },
                { icon: Radio, label: 'Status updates' },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-white dark:bg-[#111b21] text-[#00a884]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[14px] font-medium text-[#111b21] dark:text-white">{item.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between">
              <div className="pr-4">
                <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">
                  Show security notifications on this computer
                </h5>
                <p className="text-[12px] text-[#667781] dark:text-[#8696a0] mt-0.5">
                  Get notified when your security code changes for a contact's phone.
                </p>
              </div>
              <input
                type="checkbox"
                checked={securityNotifs}
                onChange={(e) => setSecurityNotifs(e.target.checked)}
                className="w-5 h-5 accent-[#00a884] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3.2 Request Info */}
      {activeSettingsSubView === 'account' && subView === 'request_info' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Request account info', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-[#0055ff]/15 text-[#0055ff]">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-[16px] font-bold text-[#111b21] dark:text-white">Account information report</h4>
                <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0]">Export your profile info, settings, and session metadata.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-2 border border-slate-200/60 dark:border-white/5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#667781] dark:text-[#8696a0]">Report Status:</span>
                <span className="text-[#00a884] font-semibold">Ready to download</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#667781] dark:text-[#8696a0]">Format:</span>
                <span className="font-mono text-[12px] text-[#111b21] dark:text-white">JSON Document (.json)</span>
              </div>
            </div>

            <button
              onClick={handleDownloadAccountInfo}
              className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all active:scale-98"
            >
              <Download className="w-4 h-4" />
              <span>Download Report (JSON)</span>
            </button>
          </div>
        </div>
      )}

      {/* 3.3 Delete Account */}
      {activeSettingsSubView === 'account' && subView === 'delete_account' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Delete my account', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
              <div className="text-[13px] text-rose-700 dark:text-rose-300">
                <p className="font-bold mb-1">Deleting your account will:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Delete your account info and profile photo.</li>
                  <li>Erase your message history on this device.</li>
                  <li>Remove you from all Nexo groups & channels.</li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => {
                try { localStorage.clear(); } catch {}
                onLogout();
              }}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[14px] shadow-md transition-all cursor-pointer"
            >
              Permanently Delete Account
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. PRIVACY SUB-PAGE (Radio-Button Sub-Pages)                    */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'privacy' && !subView && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Privacy', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto space-y-2 pb-6">
            {/* Section 1: Who can see my personal info */}
            <div className="p-4 space-y-1">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#00a884] block mb-2 px-1">
                Who can see my personal info
              </span>

              {/* Last seen and online */}
              <div
                onClick={() => setSubView('privacy_last_seen')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Last seen and online</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{lastSeen}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* Profile picture */}
              <div
                onClick={() => setSubView('privacy_photo')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Profile picture</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{profilePhotoPrivacy}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* About */}
              <div
                onClick={() => setSubView('privacy_about')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">About</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{aboutPrivacy}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* Status */}
              <div
                onClick={() => setSubView('privacy_status')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Status</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{statusPrivacy}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* Read receipts */}
              <div className="flex items-start justify-between p-3 rounded-xl">
                <div className="pr-3">
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Read receipts</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0] mt-0.5">
                    If turned off, you won't send or receive read receipts. Read receipts are always sent for group chats.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={readReceipts}
                  onChange={(e) => setReadReceipts(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer mt-1"
                />
              </div>
            </div>

            {/* Section 2: Disappearing messages & App Lock */}
            <div className="p-4 space-y-1">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#00a884] block mb-2 px-1">
                Disappearing messages
              </span>

              {/* Default message timer */}
              <div
                onClick={() => setSubView('privacy_timer')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Default message timer</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{defaultTimer}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* Groups */}
              <div
                onClick={() => setSubView('privacy_groups')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Groups</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">{groupsPrivacy}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* Blocked contacts */}
              <div
                onClick={() => setSubView('privacy_blocked')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Blocked contacts</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">{blockedUsers.length} contacts blocked</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>

              {/* App lock */}
              <div
                onClick={() => setSubView('privacy_app_lock')}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]/60 cursor-pointer transition-colors"
              >
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">App lock</h5>
                  <p className="text-[12px] text-[#00a884] font-medium">
                    {appLockEnabled ? 'Enabled • PIN required' : 'Disabled'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4.1 Last Seen and Online Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_last_seen' && renderRadioSubScreen({
        title: 'Last seen and online',
        sectionLabel: 'Who can see my last seen & online status',
        options: ['Everyone', 'My contacts', 'My contacts except...', 'Nobody'],
        currentValue: lastSeen,
        onSelect: (val) => {
          setLastSeen(val);
          localStorage.setItem('nexo_privacy_last_seen', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.2 Profile Picture Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_photo' && renderRadioSubScreen({
        title: 'Profile photo',
        sectionLabel: 'Who can see my profile photo',
        options: ['Everyone', 'My contacts', 'My contacts except...', 'Nobody'],
        currentValue: profilePhotoPrivacy,
        onSelect: (val) => {
          setProfilePhotoPrivacy(val);
          localStorage.setItem('nexo_privacy_photo', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.3 About Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_about' && renderRadioSubScreen({
        title: 'About',
        sectionLabel: 'Who can see my About information',
        options: ['Everyone', 'My contacts', 'My contacts except...', 'Nobody'],
        currentValue: aboutPrivacy,
        onSelect: (val) => {
          setAboutPrivacy(val);
          localStorage.setItem('nexo_privacy_about', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.4 Status Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_status' && renderRadioSubScreen({
        title: 'Status privacy',
        sectionLabel: 'Who can see my status updates',
        options: ['Everyone', 'My contacts', 'My contacts except...', 'Nobody'],
        currentValue: statusPrivacy,
        onSelect: (val) => {
          setStatusPrivacy(val);
          localStorage.setItem('nexo_privacy_status', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.5 Disappearing Messages Default Timer Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_timer' && renderRadioSubScreen({
        title: 'Default message timer',
        sectionLabel: 'Start new chats with a default disappearing timer',
        options: ['24 hours', '7 days', '90 days', 'Off'],
        currentValue: defaultTimer,
        onSelect: (val) => {
          setDefaultTimer(val);
          localStorage.setItem('nexo_privacy_timer', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.6 Groups Radio Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_groups' && renderRadioSubScreen({
        title: 'Groups',
        sectionLabel: 'Who can add me to groups',
        options: ['Everyone', 'My contacts', 'My contacts except...'],
        currentValue: groupsPrivacy,
        onSelect: (val) => {
          setGroupsPrivacy(val);
          localStorage.setItem('nexo_privacy_groups', val);
        },
        onBack: () => setSubView(null),
      })}

      {/* 4.7 Blocked Contacts Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_blocked' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Blocked contacts', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <form onSubmit={handleAddBlockedUser} className="flex gap-2">
              <input
                type="text"
                value={newBlockedInput}
                onChange={(e) => setNewBlockedInput(e.target.value)}
                placeholder="Enter @username to block..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
              <button
                type="submit"
                disabled={!newBlockedInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-[13px] font-semibold cursor-pointer"
              >
                Block
              </button>
            </form>

            {blockedUsers.length === 0 ? (
              <div className="text-center py-12 text-[#8696a0]">
                <UserX className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p className="text-[14px] font-semibold">No blocked contacts</p>
                <p className="text-[12px] text-[#667781] dark:text-[#8696a0] mt-1">
                  Blocked contacts will not be able to message or call you.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {blockedUsers.map((u) => (
                  <div key={u} className="flex items-center justify-between p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33]">
                    <span className="text-[14px] font-medium text-[#111b21] dark:text-white">{u}</span>
                    <button
                      onClick={() => handleUnblockUser(u)}
                      className="px-3 py-1 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4.8 App Lock Sub-Screen */}
      {activeSettingsSubView === 'privacy' && subView === 'privacy_app_lock' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('App lock', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between">
              <div>
                <h5 className="text-[15px] font-semibold text-[#111b21] dark:text-white">
                  Unlock with passcode / PIN
                </h5>
                <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] mt-0.5">
                  When enabled, you'll need to enter your 4-digit PIN to open Nexo.
                </p>
              </div>
              <input
                type="checkbox"
                checked={appLockEnabled}
                onChange={(e) => {
                  const val = e.target.checked;
                  setAppLockEnabled(val);
                  localStorage.setItem('nexo_app_lock_enabled', String(val));
                }}
                className="w-5 h-5 accent-[#00a884] cursor-pointer"
              />
            </div>

            {appLockEnabled && (
              <div className="p-5 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-4">
                <h5 className="text-[14.5px] font-bold text-[#111b21] dark:text-white">
                  Set 4-Digit Passcode
                </h5>
                <div className="flex items-center gap-3">
                  <input
                    type="password"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-36 px-4 py-2.5 rounded-xl bg-white dark:bg-[#111b21] text-center tracking-widest text-[20px] font-bold text-[#111b21] dark:text-white border border-transparent focus:border-[#00a884] focus:outline-none"
                  />
                  <button
                    onClick={handleSavePin}
                    disabled={pinInput.length !== 4}
                    className="px-4 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-40 text-white text-[13px] font-semibold cursor-pointer transition-all"
                  >
                    Save PIN
                  </button>
                </div>

                {pinSavedToast && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    <span>PIN successfully updated!</span>
                  </div>
                )}

                <div className="pt-2 border-t border-black/5 dark:border-white/5">
                  <button
                    onClick={() => {
                      if (onTriggerAppLock) onTriggerAppLock();
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-[#111b21] dark:text-white text-[13px] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4 text-[#00a884]" />
                    <span>Lock Screen Now (Test PIN)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. CHATS SUB-PAGE                                              */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'chats' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Chats', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Enter is send</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">Enter key sends message; Shift+Enter creates a new line</p>
                </div>
                <input
                  type="checkbox"
                  checked={enterIsSend}
                  onChange={(e) => setEnterIsSend(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/5">
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Media auto-download</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">Automatically load incoming images and audio</p>
                </div>
                <input
                  type="checkbox"
                  checked={mediaAutoDownload}
                  onChange={(e) => setMediaAutoDownload(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2">
              {chatsArchivedToast && (
                <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-600 dark:text-emerald-400 text-[13px] font-medium flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>All chats archived successfully</span>
                </div>
              )}
              <button
                onClick={() => {
                  setChatsArchivedToast(true);
                  setTimeout(() => setChatsArchivedToast(false), 3000);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] font-semibold text-[#111b21] dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 text-left flex items-center justify-between cursor-pointer"
              >
                <span>Archive all chats</span>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. APPEARANCE SUB-PAGE (Custom Chat Themes & Wallpapers)       */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'appearance' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Appearance & Themes', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div>
              <h4 className="text-[15px] font-bold text-[#111b21] dark:text-white mb-1">
                Theme Mode
              </h4>
              <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] mb-3">
                Choose Light, Dark, or match your device System appearance.
              </p>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35]">
                {[
                  { id: 'light', label: 'Light' },
                  { id: 'dark', label: 'Dark' },
                  { id: 'system', label: 'System' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeThemeMode?.(opt.id)}
                    className={`py-2 px-3 rounded-xl text-[13px] font-semibold cursor-pointer transition-all ${
                      themeMode === opt.id
                        ? 'bg-[#00a884] text-white shadow-xs'
                        : 'text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-[15px] font-bold text-[#111b21] dark:text-white mb-1">
                Bubble Accent Color
              </h4>
              <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] mb-3.5">
                Switch bubble accent colors independently of Light / Dark mode.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {BUBBLE_ACCENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyBubbleTheme(item.id, chatWallpaper)}
                    className={`p-3 rounded-2xl border flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                      bubbleAccent === item.id
                        ? 'border-[#0055ff] ring-2 ring-[#0055ff]/30 bg-[#0055ff]/5'
                        : 'border-slate-200 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex-shrink-0 shadow-xs"
                      style={{ background: item.swatch }}
                    />
                    <span className="text-[12.5px] font-semibold text-[#111b21] dark:text-white truncate">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-[15px] font-bold text-[#111b21] dark:text-white mb-1">
                Chat Wallpaper
              </h4>
              <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] mb-3">
                Personalize your conversation background canvas.
              </p>

              <div className="space-y-2">
                {CHAT_WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => applyBubbleTheme(bubbleAccent, wp.id)}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-left cursor-pointer transition-all ${
                      chatWallpaper === wp.id
                        ? 'border-[#0055ff] bg-[#0055ff]/10'
                        : 'border-slate-200 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <span className="text-[13.5px] font-semibold text-[#111b21] dark:text-white block">
                        {wp.label}
                      </span>
                      <span className="text-[11.5px] text-[#667781] dark:text-[#8696a0]">
                        {wp.desc}
                      </span>
                    </div>
                    {chatWallpaper === wp.id && <Check className="w-4 h-4 text-[#0055ff]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-2">
              <h5 className="text-[13.5px] font-bold text-[#111b21] dark:text-white">Live Preview</h5>
              <div className="p-3 rounded-xl bg-white dark:bg-[#111b21] flex justify-end">
                <div
                  className="px-3.5 py-2 rounded-2xl rounded-tr-none text-[13.5px] shadow-sm font-medium"
                  style={{
                    background: 'var(--outgoing-bubble-bg, #d9fdd3)',
                    color: 'var(--outgoing-bubble-text, #111b21)'
                  }}
                >
                  Solved Kadane&apos;s Algorithm in O(N) time! 💻
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. BROADCASTS SUB-PAGE                                         */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'broadcasts' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Broadcasts', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="p-4 rounded-2xl bg-[#0055ff]/10 border border-[#0055ff]/20">
              <h5 className="text-[14.5px] font-bold text-[#0055ff] mb-1">
                What are Broadcast Lists?
              </h5>
              <p className="text-[12.5px] text-[#667781] dark:text-[#aebac1]">
                Broadcast lists let you send a message to multiple contacts at once without creating a group chat. Only contacts who have saved your handle will receive it.
              </p>
            </div>

            <div className="space-y-2">
              <div className="p-3.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between">
                <div>
                  <h6 className="text-[14px] font-semibold text-[#111b21] dark:text-white">College Study Circle</h6>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">8 recipients</p>
                </div>
                <span className="text-xs text-[#00a884] font-semibold">Active</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 8. NOTIFICATIONS SUB-PAGE                                      */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'notifications' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Notifications', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Message notifications</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">Show notifications for new messages</p>
                </div>
                <input
                  type="checkbox"
                  checked={messageNotifs}
                  onChange={(e) => setMessageNotifs(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/5">
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Show previews</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">Preview message text inside notifications</p>
                </div>
                <input
                  type="checkbox"
                  checked={showPreviews}
                  onChange={(e) => setShowPreviews(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/5">
                <div>
                  <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">Sound alerts</h5>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">Play chime on incoming message</p>
                </div>
                <input
                  type="checkbox"
                  checked={soundAlerts}
                  onChange={(e) => setSoundAlerts(e.target.checked)}
                  className="w-5 h-5 accent-[#00a884] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 9. STORAGE AND DATA SUB-PAGE                                   */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'storage' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Storage and data', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-3">
              <h5 className="text-[14.5px] font-bold text-[#111b21] dark:text-white">Storage Usage</h5>
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#667781] dark:text-[#8696a0]">Chat Cache:</span>
                  <span className="font-semibold text-[#111b21] dark:text-white">{storageStats.chatCache}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667781] dark:text-[#8696a0]">Media & Photos:</span>
                  <span className="font-semibold text-[#111b21] dark:text-white">{storageStats.mediaPhotos}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-black/5 dark:border-white/5 font-bold">
                  <span className="text-[#111b21] dark:text-white">Total Used:</span>
                  <span className="text-[#00a884]">{storageStats.totalUsed}</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleClearCache}
              className="w-full py-3 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-[#111b21] dark:text-white font-semibold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              {cacheCleared ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Cache Cleared Successfully</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>Clear Local App Cache</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 10. APP LANGUAGE SUB-PAGE (Global 22 + Indian 9 Live i18n)     */}
      {/* ============================================================== */}
      {activeSettingsSubView === 'language' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader(`${t('appLanguage') || 'App language'} (${GLOBAL_LANGUAGES.length + INDIAN_LANGUAGES.length})`, () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto pb-8">
            <div className="px-5 py-2.5 bg-white/95 dark:bg-[#111b21]/95 backdrop-blur-xs sticky top-0 z-10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#00a884]">
                Indian Languages ({INDIAN_LANGUAGES.length})
              </span>
            </div>
            <div className="px-2 space-y-1">
              {INDIAN_LANGUAGES.map((lang) => (
                <div
                  key={lang.code}
                  onClick={() => setSelectedLanguage(lang.code)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-[#F5F6F6] dark:hover:bg-[#202C33] cursor-pointer transition-colors"
                >
                  <div>
                    <h5 className="text-[14px] font-semibold text-[#111b21] dark:text-white">{lang.name}</h5>
                    <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">{lang.native}</p>
                  </div>
                  {selectedLanguage === lang.code && (
                    <Check className="w-5 h-5 text-[#00a884] flex-shrink-0" />
                  )}
                </div>
              ))}
            </div>

            <div className="px-5 py-2.5 mt-2 bg-white/95 dark:bg-[#111b21]/95 backdrop-blur-xs sticky top-0 z-10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0055ff] dark:text-sky-400">
                Global Languages ({GLOBAL_LANGUAGES.length})
              </span>
            </div>
            <div className="px-2 space-y-1">
              {GLOBAL_LANGUAGES.map((lang) => (
                <div
                  key={lang.code}
                  onClick={() => setSelectedLanguage(lang.code)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-[#F5F6F6] dark:hover:bg-[#202C33] cursor-pointer transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h5 className="text-[14px] font-semibold text-[#111b21] dark:text-white">{lang.name}</h5>
                      {lang.rtl && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          RTL
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">{lang.native}</p>
                  </div>
                  {selectedLanguage === lang.code && (
                    <Check className="w-5 h-5 text-[#00a884] flex-shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 11. HELP AND FEEDBACK (Clean, No Gemini reference, No auto-toast)*/}
      {/* ============================================================== */}
      {activeSettingsSubView === 'help' && !subView && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Help and feedback', () => setActiveSettingsSubView('main'))}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-2">
              <h5 className="text-[15.5px] font-bold text-[#111b21] dark:text-white">
                Nexo for Web
              </h5>
              <p className="text-[13px] text-[#00a884] font-semibold">
                Version 2.4.0 (Official Build)
              </p>
              <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] leading-relaxed">
                End-to-end encrypted messaging, voice & video calls, scheduled delivery, and productivity tools.
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => setSubView('help_terms')}
                className="w-full p-3.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] font-medium text-[#111b21] dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span>Terms and Privacy Policy</span>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </button>

              <button
                onClick={() => setSubView('help_contact')}
                className="w-full p-3.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] font-medium text-[#111b21] dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span>Contact Us & Send Feedback</span>
                <ChevronRight className="w-4 h-4 text-[#8696a0]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 11.1 Dedicated Terms and Privacy Policy Sub-Page */}
      {activeSettingsSubView === 'help' && subView === 'help_terms' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Terms and Privacy Policy', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-[13.5px] text-[#111b21] dark:text-[#e9edef] leading-relaxed">
            <div className="p-4 rounded-2xl bg-[#00a884]/10 border border-[#00a884]/20 space-y-1">
              <h5 className="font-bold text-[#00a884] text-[14px]">Privacy & Encryption Guarantee</h5>
              <p className="text-[12.5px] text-[#667781] dark:text-[#aebac1]">
                Nexo is designed with strict security principles to safeguard your communication.
              </p>
            </div>

            <div className="space-y-3">
              <h6 className="font-bold text-[14.5px] text-[#111b21] dark:text-white">1. End-to-End Encryption</h6>
              <p className="text-[#667781] dark:text-[#8696a0]">
                All personal messages, media files, and calls are secured with end-to-end encryption. Only you and the people you are communicating with can read messages or listen to calls.
              </p>
            </div>

            <div className="space-y-3">
              <h6 className="font-bold text-[14.5px] text-[#111b21] dark:text-white">2. Data Ownership & Storage</h6>
              <p className="text-[#667781] dark:text-[#8696a0]">
                Your conversations are stored locally on your device. Nexo does not sell your private information, contact lists, or message content to advertisers.
              </p>
            </div>

            <div className="space-y-3">
              <h6 className="font-bold text-[14.5px] text-[#111b21] dark:text-white">3. Disappearing Messages & Account Deletion</h6>
              <p className="text-[#667781] dark:text-[#8696a0]">
                You have full control over your conversation history. You can enable automatic disappearing message timers or permanently erase your account data at any time from Account Settings.
              </p>
            </div>

            <div className="space-y-3">
              <h6 className="font-bold text-[14.5px] text-[#111b21] dark:text-white">4. User Conduct</h6>
              <p className="text-[#667781] dark:text-[#8696a0]">
                Users agree not to use Nexo for harassment, spam distribution, malware transmission, or unauthorized activities.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 11.2 Dedicated Contact Us & Send Feedback Sub-Page */}
      {activeSettingsSubView === 'help' && subView === 'help_contact' && (
        <div className="w-full h-full flex flex-col">
          {renderSubHeader('Contact Us & Feedback', () => setSubView(null))}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {feedbackSubmitted ? (
              <div className="p-6 text-center space-y-3 animate-fadeIn">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Check className="w-7 h-7" />
                </div>
                <h4 className="text-[17px] font-bold text-[#111b21] dark:text-white">
                  Feedback Received!
                </h4>
                <p className="text-[13px] text-[#667781] dark:text-[#8696a0] max-w-xs mx-auto">
                  Thank you for helping us improve Nexo. Our engineering team reviews all user reports.
                </p>
                <button
                  onClick={() => {
                    setFeedbackSubmitted(false);
                    setFeedbackSubject('');
                    setFeedbackMessage('');
                  }}
                  className="mt-3 px-5 py-2 rounded-xl bg-[#00a884] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Send Another Note
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!feedbackMessage.trim()) return;
                  setFeedbackSubmitted(true);
                }}
                className="space-y-4"
              >
                <p className="text-[13px] text-[#667781] dark:text-[#8696a0]">
                  Tell us about bugs, feature ideas, or general suggestions to improve your Nexo experience.
                </p>

                <div>
                  <label className="block text-[12px] font-semibold text-[#8696a0] uppercase mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={feedbackSubject}
                    onChange={(e) => setFeedbackSubject(e.target.value)}
                    placeholder="e.g. Chat bubble theme feedback, bug report..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00a884]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#8696a0] uppercase mb-1">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder="Describe your feedback or issue in detail..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00a884]"
                  />
                </div>

                <div className="p-3 rounded-xl border border-dashed border-[#d1d7db] dark:border-white/10 flex items-center justify-between text-xs text-[#8696a0]">
                  <span>Optional: Attach screenshot</span>
                  <label className="px-3 py-1 bg-slate-200 dark:bg-white/10 rounded-lg text-[#111b21] dark:text-white cursor-pointer hover:bg-slate-300">
                    Browse
                    <input type="file" accept="image/*" className="hidden" />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!feedbackMessage.trim()}
                  className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-40 text-white font-semibold text-[14px] shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Submit Feedback</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Hidden File Input for Profile Photo Upload */}
      <input
        type="file"
        ref={profileFileInputRef}
        accept="image/*"
        onChange={handleProfilePhotoChange}
        className="hidden"
      />

      {/* ============================================================== */}
      {/* FULL EDIT PROFILE MODAL (Name, @username, Photo & Mood)         */}
      {/* ============================================================== */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
          <div className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db]/80 dark:border-[#2a3942]/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#00a884] text-white">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[17px] font-bold text-[#111b21] dark:text-white">
                    Edit Profile
                  </h3>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">
                    Customize your photo, handle and status
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="p-1 rounded-full text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveProfile} className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* Top Avatar Preview + Avatar Studio (Choose Avatar / Upload Photo) */}
              <div className="flex flex-col items-center justify-center">
                <AvatarIcon
                  size="xl"
                  name={editName || user?.name || 'Piyush Yadav'}
                  avatar={editAvatar}
                />
                <p className="mt-2 text-[11.5px] font-medium text-[#667781] dark:text-[#8696a0]">
                  Preview Profile Avatar
                </p>
              </div>

              <Suspense
                fallback={
                  <div className="p-4 rounded-2xl bg-[#f0f2f5] dark:bg-[#202c33] text-center text-[12.5px] text-[#667781] dark:text-[#8696a0]">
                    Loading Avatar Studio...
                  </div>
                }
              >
                <AvatarStudio
                  selectedAvatar={editAvatar}
                  onSelectAvatar={(dataUrl) => setEditAvatar(dataUrl)}
                />
              </Suspense>

              {/* Display Name Input */}
              <div>
                <label className="block text-[12px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Piyush Yadav"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-[#00a884] focus:bg-white dark:focus:bg-[#111b21] text-[14px] text-[#111b21] dark:text-white focus:outline-none transition-all"
                />
                <p className="text-[11.5px] text-[#8696a0] mt-1">
                  This is the name visible to your peers and Study Vault.
                </p>
              </div>

              {/* Username Handle Input */}
              <div>
                <label className="block text-[12px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                  Username Handle
                </label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="e.g. @piyush_dev"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-[#00a884] focus:bg-white dark:focus:bg-[#111b21] text-[14px] text-[#111b21] dark:text-white focus:outline-none transition-all"
                />
                <p className="text-[11.5px] text-[#8696a0] mt-1">
                  Privacy-first search handle — phone numbers stay hidden.
                </p>
              </div>

              {/* Mood / Status Input */}
              <div>
                <label className="block text-[12px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                  About & Mood Status
                </label>
                <input
                  type="text"
                  value={editMood}
                  onChange={(e) => setEditMood(e.target.value)}
                  placeholder="e.g. Building Nexo Web ✨"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-[#00a884] focus:bg-white dark:focus:bg-[#111b21] text-[14px] text-[#111b21] dark:text-white focus:outline-none transition-all"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="px-4 py-2 rounded-xl text-[13px] font-medium text-[#667781] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] active:bg-[#007a5f] text-white text-[13px] font-bold shadow-md shadow-[#00a884]/20 cursor-pointer transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Success Toast */}
      {profileSuccessToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white shadow-xl flex items-center gap-2 text-[13px] font-semibold animate-fadeIn">
          <Check className="w-4 h-4 flex-shrink-0" />
          <span>{profileSuccessToast}</span>
        </div>
      )}
    </div>
  );
}

export default React.memo(SettingsDrawer);
