import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { extractNexoAiAttachment } from './utils/nexoAiFileExtractor';
import NavigationRail from './components/NavigationRail';
import MobileNavBar from './components/MobileNavBar';
import Sidebar from './components/Sidebar';
import SettingsDrawer from './components/SettingsDrawer';
import ChatWindow from './components/ChatWindow';
import ContactDetailsDrawer from './components/ContactDetailsDrawer';
import CallModal from './components/CallModal';
import NewChatModal from './components/NewChatModal';
import NewGroupModal from './components/NewGroupModal';
import ScheduledQueueModal from './components/ScheduledQueueModal';
import StarredMessagesModal from './components/StarredMessagesModal';
import ConnectedDevicesModal from './components/ConnectedDevicesModal';
import DeleteMessageModal from './components/DeleteMessageModal';
import SummarizeModal from './components/SummarizeModal';
import MobileHubView from './components/MobileHubView';
import CommunitiesView from './components/CommunitiesView';
import CallsView from './components/CallsView';
import WorkspaceHubView from './components/WorkspaceHubView';
import EdTechPrepView from './components/EdTechPrepView';
import YouTubeHubView from './components/YouTubeHubView';
import AppLockScreen from './components/AppLockScreen';
import AvatarIcon from './components/AvatarIcon';
const AvatarStudio = lazy(() => import('./components/AvatarStudio'));
import ErrorBoundary from './components/ErrorBoundary';
import { AcceptCallIcon, EndCallIcon } from './components/CallIcons';
import { Plus, CheckCircle2, X, Phone, PhoneOff, Video, Laptop, ShieldCheck, UserPlus, Loader2, Bell, MessageSquarePlus } from 'lucide-react';
import { getChatLastMessageTimeMs } from './utils/dateFormatters';
import {
  INITIAL_ARCHIVED,
  INITIAL_FOLDERS,
  DEFAULT_STUDENT_PROFILE,
  INITIAL_BOOKMARKS,
  createNexoAiChat,
  createSelfChat,
  createCampusWorkspaceChats,
} from './mockData';
import { requestAI, requestDialogflowAI } from './lib/aiClient';
import { applyThemePreferences } from './lib/themeUtils';
import { supabase } from './lib/supabase';
import {
  getOrCreateIdentityKeys,
  deriveSharedAESKey,
  encryptMessageText,
  decryptMessageText,
} from './lib/e2ee';
import {
  requestNotificationPermission,
  playMessageChime,
  startIncomingRingtone,
  triggerIncomingBrowserNotification,
} from './lib/notifications';

const normalizeHandle = (h) => String(h || '').trim().replace(/^@+/, '').toLowerCase();

const getDmRoomId = (keyA, keyB) => {
  const cleanA = normalizeHandle(keyA) || String(keyA || 'anon').toLowerCase();
  const cleanB = normalizeHandle(keyB) || String(keyB || 'peer').toLowerCase();
  return `dm_${[cleanA, cleanB].sort().join('_')}`;
};

const isCommunityChannel = (chat) => {
  if (!chat) return false;
  if (chat.isCommunity === true) return true;
  if (
    chat.id === 'chat_placement_cell' ||
    chat.id === 'chat_dsa_squad' ||
    chat.id === 'chat_dsa_group'
  ) {
    return true;
  }
  const n = String(chat.name || '');
  return /^placement cell\s*[–-]/i.test(n) || /^dsa\s*&\s*coding prep squad/i.test(n);
};

const FILE_CHUNK_SIZE = 180000;

const isValidUUID = (str) =>
  typeof str === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

function getOrCreateBrowserUserId() {
  try {
    const storedId = localStorage.getItem('nexo_user_id');
    if (storedId && storedId !== 'student_piyush_jecrc' && isValidUUID(storedId)) {
      return storedId;
    }
    const freshId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2, 10)}-4000-8000-000000000000`;
    localStorage.setItem('nexo_user_id', freshId);
    return freshId;
  } catch {
    return `${Date.now()}`;
  }
}

function detectDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isEdge = /Edg\//i.test(ua);
  const isFirefox = /Firefox\//i.test(ua);
  const isChrome = /Chrome|CriOS/i.test(ua) && !isEdge;
  const isSafari = /Safari/i.test(ua) && !isChrome && !isEdge && !isAndroid;

  if (isAndroid && isChrome) return 'Android Chrome';
  if (isAndroid) return 'Android Browser';
  if (isIOS && isSafari) return 'iOS Safari';
  if (isIOS && isChrome) return 'iOS Chrome';
  if (isIOS) return 'iOS Browser';
  if (isEdge) return 'Desktop Edge';
  if (isFirefox) return 'Desktop Firefox';
  if (isChrome) return 'Desktop Chrome';
  return 'Web Browser';
}

export default function App() {
  // 1. Direct Auto-Load Profile with Unique Per-Browser UUID & Avatar Persistence
  const [user, setUser] = useState(() => {
    const browserId = getOrCreateBrowserUserId();
    try {
      const saved = localStorage.getItem('nexo_user_profile') || localStorage.getItem('nexo_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.name && parsed?.username) {
          const avatarResolved = parsed.avatar || parsed.avatar_url || null;
          const normalized = { ...parsed, id: browserId, avatar: avatarResolved, avatar_url: avatarResolved };
          if (parsed.id !== browserId) {
            localStorage.setItem('nexo_user', JSON.stringify(normalized));
            localStorage.setItem('nexo_user_profile', JSON.stringify(normalized));
          }
          return normalized;
        }
      }
    } catch {}
    const initialUser = { ...DEFAULT_STUDENT_PROFILE, id: browserId, avatar: null, avatar_url: null };
    try {
      localStorage.setItem('nexo_user', JSON.stringify(initialUser));
      localStorage.setItem('nexo_user_profile', JSON.stringify(initialUser));
    } catch {}
    return initialUser;
  });

  // 2. Navigation Tabs + Explicit Mobile Single-Pane State ('list' | 'chat')
  const [activeNavTab, setActiveNavTab] = useState('chats');
  const [mobilePane, setMobilePane] = useState('list');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedContactForDetails, setSelectedContactForDetails] = useState(null);

  // 3. Modals & Screens
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);
  const [isScheduledQueueOpen, setIsScheduledQueueOpen] = useState(false);
  const [isStarredOpen, setIsStarredOpen] = useState(false);
  const [isConnectedDevicesOpen, setIsConnectedDevicesOpen] = useState(false);
  const [deletePrompt, setDeletePrompt] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [showSummarizeModal, setShowSummarizeModal] = useState(false);

  // 4. Custom Chat Themes & Wallpapers (Independent of Light/Dark Mode)
  const [bubbleAccent, setBubbleAccent] = useState(() => {
    try {
      return localStorage.getItem('nexo_bubble_theme') || 'emerald_green';
    } catch {
      return 'emerald_green';
    }
  });
  const [chatWallpaper, setChatWallpaper] = useState(() => {
    try {
      return localStorage.getItem('nexo_chat_wallpaper') || 'whatsapp_doodle';
    } catch {
      return 'whatsapp_doodle';
    }
  });
  const [themeMode, setThemeMode] = useState(() => {
    try {
      return localStorage.getItem('nexo_theme_mode') || 'system';
    } catch {
      return 'system';
    }
  });

  const handleChangeThemeMode = useCallback((nextMode) => {
    const validMode = ['light', 'dark', 'system'].includes(nextMode) ? nextMode : 'system';
    setThemeMode(validMode);
    try {
      localStorage.setItem('nexo_theme_mode', validMode);
    } catch {}
  }, []);

  const [trustedSenderIds, setTrustedSenderIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nexo_trusted_senders_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [blockedSenderIds, setBlockedSenderIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nexo_blocked_senders_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const trustedSenderIdsRef = useRef(trustedSenderIds);
  const blockedSenderIdsRef = useRef(blockedSenderIds);
  trustedSenderIdsRef.current = trustedSenderIds;
  blockedSenderIdsRef.current = blockedSenderIds;

  useEffect(() => {
    try {
      localStorage.setItem('nexo_trusted_senders_v1', JSON.stringify(trustedSenderIds));
    } catch {}
  }, [trustedSenderIds]);

  useEffect(() => {
    try {
      localStorage.setItem('nexo_blocked_senders_v1', JSON.stringify(blockedSenderIds));
    } catch {}
  }, [blockedSenderIds]);

  const handleChangeTheme = useCallback((accentId, wallpaperId) => {
    const nextAccent = accentId || 'emerald_green';
    const nextWallpaper = wallpaperId || 'default';
    setBubbleAccent(nextAccent);
    setChatWallpaper(nextWallpaper);
    applyThemePreferences(nextAccent, nextWallpaper);
  }, []);

  // 5. Chat & Campus Workspace State (Persistent across reloads via localStorage + Supabase)
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFolder, setActiveFolder] = useState('all');
  const [pinnedChatIds, setPinnedChatIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nexo_pinned_chat_ids_v1');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [chats, setChats] = useState(() => {
    try {
      const isInit = localStorage.getItem('nexo_initialized') === '1';
      const saved = localStorage.getItem('nexo_chats_v2');
      const savedPins = (() => {
        try {
          const p = JSON.parse(localStorage.getItem('nexo_pinned_chat_ids_v1') || '[]');
          return Array.isArray(p) ? p : [];
        } catch {
          return [];
        }
      })();
      if (isInit && saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasNexoAi = parsed.some((c) => c.id === 'bot_nexo_ai');
          const withNexoAi = hasNexoAi ? parsed : [createNexoAiChat(), ...parsed];
          localStorage.setItem('nexo_pins_v3_migrated', '1');
          return withNexoAi.map((c) => {
            const isNexoBot =
              c.id === 'bot_nexo_ai' ||
              String(c.username || c.handle || '').trim().toLowerCase().replace(/^@/, '') === 'nexo_ai';
            return {
              ...c,
              pinned: savedPins.includes(c.id),
              ...(isNexoBot
                ? {
                    isBot: true,
                    isNexoAi: true,
                    avatar: null,
                    online: true,
                    typing: false,
                    messages: Array.isArray(c.messages)
                      ? c.messages.map((m) => (m.isSender ? m : { ...m, senderAvatar: null }))
                      : [],
                  }
                : {}),
            };
          });
        }
      }
      localStorage.setItem('nexo_initialized', '1');
      localStorage.setItem('nexo_pins_v3_migrated', '1');
    } catch {}
    return createCampusWorkspaceChats(user);
  });
  const [archivedChats, setArchivedChats] = useState(INITIAL_ARCHIVED);
  const [activeChatId, setActiveChatId] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'self_vault' : null
  );
  const [replyingTo, setReplyingTo] = useState(null);
  const fileChunkBufferRef = useRef({});
  const peerAvatarsRef = useRef({});
  const nexoAiLastDocRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('nexo_pinned_chat_ids_v1', JSON.stringify(pinnedChatIds));
    } catch {}
  }, [pinnedChatIds]);

  // Persist chats & messages across browser reloads
  useEffect(() => {
    try {
      localStorage.setItem('nexo_initialized', '1');
      localStorage.setItem('nexo_chats_v2', JSON.stringify(chats));
    } catch {
      // If oversized inline media exceeds quota, preserve text/metadata without crashing
      try {
        const compactChats = chats.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({
            ...m,
            image: m.image && m.image.length > 350000 ? null : m.image,
            audio_url: m.audio_url && m.audio_url.length > 500000 ? null : m.audio_url,
          })),
        }));
        localStorage.setItem('nexo_chats_v2', JSON.stringify(compactChats));
      } catch {}
    }
  }, [chats]);

  // 6. Distraction-Free Exam / Study Focus Mode
  const [focusMode, setFocusMode] = useState(false);
  const [studyStatus, setStudyStatus] = useState(() => {
    try {
      return localStorage.getItem('nexo_study_status') || 'Studying for DSA & Exams 📚 — Placement alerts active';
    } catch {
      return 'Studying for DSA & Exams 📚 — Placement alerts active';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('nexo_study_status', studyStatus);
    } catch {}
  }, [studyStatus]);

  // 7. Cloud-Synced Categorized Resource Vault (Preserved even when clearing chats)
  const [bookmarkedVault, setBookmarkedVault] = useState(() => {
    try {
      const saved = localStorage.getItem('nexo_resource_vault');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_BOOKMARKS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('nexo_resource_vault', JSON.stringify(bookmarkedVault));
    } catch {}
  }, [bookmarkedVault]);

  // 8. Message Scheduling Queue, E2EE Keys, Invite Onboarding & Notifications
  const [scheduledQueue, setScheduledQueue] = useState([]);
  const [appToast, setAppToast] = useState('');
  const [incomingToastBanner, setIncomingToastBanner] = useState(null);
  const [joinInviteModal, setJoinInviteModal] = useState(null);
  const [joinNameDraft, setJoinNameDraft] = useState('');
  const [joinUsernameDraft, setJoinUsernameDraft] = useState('');
  const [joinAvatarDraft, setJoinAvatarDraft] = useState(null);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [workspaceInitialTab, setWorkspaceInitialTab] = useState('gmail');
  const [hubSubTab, setHubSubTab] = useState('workspace');
  const [loggedOutFromPrimary, setLoggedOutFromPrimary] = useState(false);
  const [myKeys, setMyKeys] = useState(null);

  const userRef = useRef(user);
  const activeChatIdRef = useRef(activeChatId);
  const activeNavTabRef = useRef(activeNavTab);
  const chatsRef = useRef(chats);
  const [draftText, setDraftText] = useState('');
  const draftTextRef = useRef('');
  const myKeysRef = useRef(null);
  const peerPubKeysRef = useRef({});
  const realtimeChannelRef = useRef(null);
  const nexoDbChannelRef = useRef(null);
  const globalCallChannelRef = useRef(null);
  const callsChannelRef = useRef(null);
  const recentCallIdsRef = useRef(new Set());
  const incomingCallRef = useRef(incomingCall);
  const activeCallRef = useRef(activeCall);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    activeNavTabRef.current = activeNavTab;
  }, [activeNavTab]);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    const onDraftChange = (e) => {
      const next = typeof e?.detail?.text === 'string' ? e.detail.text : '';
      draftTextRef.current = next;
      setDraftText(next);
    };
    window.addEventListener('nexo-draft-change', onDraftChange);
    return () => window.removeEventListener('nexo-draft-change', onDraftChange);
  }, []);

  const showToast = (msg) => {
    setAppToast(msg);
    setTimeout(() => setAppToast(''), 3500);
  };

  const openHubTab = (hub, meetTab = 'gmail') => {
    if (hub === 'workspace') {
      setWorkspaceInitialTab(meetTab);
    }
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    if (isMobile) {
      const subMap = { workspace: 'workspace', prep: 'prep', youtube: 'lectures' };
      setHubSubTab(subMap[hub] || 'workspace');
      setActiveNavTab('hub');
    } else {
      setActiveNavTab(hub);
    }
    setActiveChatId(null);
    setMobilePane('list');
    setIsSettingsOpen(false);
  };

  // Silent Direct Entry for Dynamic QR Pairing (?pair=... / ?session=... / ?connect=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const pairToken =
      params.get('pair') ||
      params.get('session') ||
      params.get('sessionToken') ||
      params.get('link_token') ||
      params.get('pair_session');
    const hostHandleParam = params.get('host') || params.get('username') || '';
    const hostIdParam = params.get('host_id') || params.get('userId') || '';
    const connectParam = params.get('connect');

    const adaptResponsiveMode = () => {
      if (window.innerWidth < 768) {
        setIsSettingsOpen(false);
      }
    };
    window.addEventListener('resize', adaptResponsiveMode);

    if (pairToken) {
      const ua = navigator.userAgent || '';
      const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || window.innerWidth < 768;
      const deviceLabel = detectDeviceLabel();
      const myDeviceId = localStorage.getItem('nexo_linked_device_id') || `dev_${Date.now()}`;
      try {
        localStorage.setItem('nexo_linked_device_id', myDeviceId);
        localStorage.setItem('nexo_linked_session_token', pairToken);
        if (hostHandleParam) localStorage.setItem('nexo_linked_host', hostHandleParam);
        if (hostIdParam) localStorage.setItem('nexo_linked_host_id', hostIdParam);
        const scopedKey = hostIdParam || hostHandleParam;
        if (scopedKey) {
          localStorage.setItem(
            `nexo_linked_session_${scopedKey}`,
            JSON.stringify({
              pair_id: pairToken,
              host_id: hostIdParam,
              host_username: hostHandleParam,
              device_id: myDeviceId,
              device_label: deviceLabel,
            })
          );
          const devicesKey = `nexo_linked_devices_${scopedKey}`;
          const prevDevs = JSON.parse(localStorage.getItem(devicesKey) || '[]');
          const selfPaired = {
            id: myDeviceId,
            pairId: pairToken,
            hostId: hostIdParam || scopedKey,
            os: deviceLabel,
            isCurrent: false,
            status: 'Active now',
            location: 'Synced via QR Scan',
            isMobile,
            lastActive: 'Just now',
          };
          localStorage.setItem(
            devicesKey,
            JSON.stringify([selfPaired, ...prevDevs.filter((d) => d.id !== myDeviceId)])
          );
        }
      } catch {}

      // Hydrate full host profile (display name, @username, avatar, theme) & chats immediately from Supabase
      (async () => {
        try {
          let hostProfile = null;
          if (hostIdParam && isValidUUID(hostIdParam)) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, full_name, avatar_url, mood')
              .eq('id', hostIdParam)
              .limit(1);
            hostProfile = data?.[0] || null;
          } else if (hostHandleParam) {
            const cleanH = hostHandleParam.startsWith('@') ? hostHandleParam : `@${hostHandleParam}`;
            const { data } = await supabase
              .from('profiles')
              .select('id, username, full_name, avatar_url, mood')
              .ilike('username', cleanH)
              .limit(1);
            hostProfile = data?.[0] || null;
          }

          if (hostProfile) {
            const resolvedAvatar = hostProfile.avatar_url || null;
            const hydratedUser = {
              ...userRef.current,
              id: hostProfile.id || userRef.current?.id,
              name: hostProfile.full_name || userRef.current?.name || 'Piyush Yadav',
              username: hostProfile.username || hostHandleParam || userRef.current?.username,
              avatar: resolvedAvatar,
              avatar_url: resolvedAvatar,
              mood: hostProfile.mood || userRef.current?.mood,
            };
            setUser(hydratedUser);
            try {
              if (hostProfile.id) localStorage.setItem('nexo_user_id', hostProfile.id);
              localStorage.setItem('nexo_user', JSON.stringify(hydratedUser));
              localStorage.setItem('nexo_user_profile', JSON.stringify(hydratedUser));
              const savedTheme = localStorage.getItem('nexo_bubble_theme');
              const savedWp = localStorage.getItem('nexo_chat_wallpaper');
              if (savedTheme || savedWp) applyThemePreferences(savedTheme || 'emerald_green', savedWp || 'whatsapp_doodle');
            } catch {}

            if (hostProfile.id && isValidUUID(hostProfile.id)) {
              const { data: msgRows } = await supabase
                .from('messages')
                .select('*')
                .or(`sender_id.eq.${hostProfile.id},receiver_id.eq.${hostProfile.id}`)
                .order('created_at', { ascending: true })
                .limit(200);
              if (Array.isArray(msgRows) && msgRows.length > 0) {
                msgRows.forEach((row) => handleIncomingMessageRecord(row, { isHistorical: true }));
              }
            }
          }
        } catch {}
      })();

      try {
        const pairPayload = {
          event: 'pair_request',
          pair_id: pairToken,
          linkToken: pairToken,
          host_id: hostIdParam,
          host_username: hostHandleParam,
          device_id: myDeviceId,
          device_label: deviceLabel,
          isMobile,
          linked_at: new Date().toISOString(),
        };

        const syncChan = supabase.channel('nexo-device-sync');
        syncChan.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            syncChan.send({
              type: 'broadcast',
              event: 'pair_request',
              payload: pairPayload,
            });
          }
        });

        const scannerId = userRef.current?.id;
        if (isValidUUID(scannerId)) {
          supabase
            .from('messages')
            .insert({
              id: `sync_req_${Date.now()}`,
              sender_id: scannerId,
              receiver_id: scannerId,
              content: `__NEXO_SYNC__:${JSON.stringify(pairPayload)}`,
              status: 'sent',
            })
            .then(() => {})
            .catch(() => {});
        }
      } catch {}

      try {
        const legacyChan = supabase.channel(`device-link-${pairToken}`);
        legacyChan.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            legacyChan.send({
              type: 'broadcast',
              event: 'device-linked',
              payload: {
                pair_id: pairToken,
                linkToken: pairToken,
                deviceInfo: {
                  id: myDeviceId,
                  linkToken: pairToken,
                  os: deviceLabel,
                  location: 'Synced via Realtime QR',
                  isMobile,
                },
              },
            });
            setTimeout(() => supabase.removeChannel(legacyChan), 2000);
          }
        });
      } catch {}

      setActiveNavTab('chats');
      setMobilePane('list');
      window.history.replaceState({}, '', '/');
    }

    if (connectParam) {
      const cleanInviter = connectParam.startsWith('@') ? connectParam : `@${connectParam}`;
      const inviteDone = localStorage.getItem('nexo_invite_profile_done') === '1';

      supabase
        .from('profiles')
        .select('id, username, full_name, mood, focus_reply')
        .ilike('username', cleanInviter)
        .limit(1)
        .then(({ data }) => {
          const prof = data?.[0] || null;
          let inviterPubJwk = null;
          try {
            if (prof?.focus_reply?.startsWith('{')) {
              inviterPubJwk = JSON.parse(prof.focus_reply)?.e2eePubJwk || null;
            }
          } catch {}
          const peerId = prof?.id || `invite_${cleanInviter.replace('@', '')}`;
          const inviterContact = {
            id: peerId,
            recipientId: prof?.id || peerId,
            name: prof?.full_name || cleanInviter.replace('@', ''),
            handle: prof?.username || cleanInviter,
            bio: prof?.mood || 'Nexo E2EE Peer',
            e2eePubJwk: inviterPubJwk,
          };

          if (!inviteDone) {
            setJoinNameDraft('');
            setJoinUsernameDraft('');
            setJoinInviteModal({ inviterContact });
          } else {
            handleStartChatWith(inviterContact);
          }
        })
        .catch(() => {
          const inviterContact = {
            id: `invite_${cleanInviter.replace('@', '')}`,
            name: cleanInviter.replace('@', ''),
            handle: cleanInviter,
            bio: 'Nexo E2EE Peer',
          };
          if (!inviteDone) {
            setJoinNameDraft('');
            setJoinUsernameDraft('');
            setJoinInviteModal({ inviterContact });
          } else {
            handleStartChatWith(inviterContact);
          }
        });

      window.history.replaceState({}, '', '/');
    }

    return () => {
      window.removeEventListener('resize', adaptResponsiveMode);
    };
  }, []);

  // Real-Time Multi-Device Sync & Remote Logout Listener ("nexo-device-sync")
  useEffect(() => {
    const handleRemoteRevoke = (payload) => {
      const myDeviceId = localStorage.getItem('nexo_linked_device_id');
      const myToken = localStorage.getItem('nexo_linked_session_token');
      if (!myDeviceId && !myToken) return;

      const matchesId =
        (payload?.device_id && myDeviceId && payload.device_id === myDeviceId) ||
        (payload?.deviceId && myDeviceId && payload.deviceId === myDeviceId);
      const matchesToken =
        (payload?.pair_id && myToken && payload.pair_id === myToken) ||
        (payload?.linkToken && myToken && payload.linkToken === myToken) ||
        (payload?.link_token && myToken && payload.link_token === myToken);

      if (matchesId || matchesToken) {
        try {
          const prevHostId = localStorage.getItem('nexo_linked_host_id');
          localStorage.removeItem('nexo_linked_device_id');
          localStorage.removeItem('nexo_linked_session_token');
          localStorage.removeItem('nexo_linked_devices');
          localStorage.removeItem('nexo_linked_host');
          localStorage.removeItem('nexo_linked_host_id');
          if (prevHostId) {
            localStorage.removeItem(`nexo_linked_devices_${prevHostId}`);
            localStorage.removeItem(`nexo_linked_session_${prevHostId}`);
          }
        } catch {}
        setLoggedOutFromPrimary(true);
        showToast('Logged out from primary device');
      }
    };

    const applyLinkedSyncState = (payload) => {
      const myPairToken = localStorage.getItem('nexo_linked_session_token');
      const myDeviceId = localStorage.getItem('nexo_linked_device_id');
      const myHostId = localStorage.getItem('nexo_linked_host_id');
      if (!myPairToken) return;
      if (
        payload?.pair_id !== myPairToken &&
        payload?.target_device_id !== myDeviceId
      ) {
        return;
      }
      if (myHostId && payload?.host_id && payload.host_id !== myHostId) {
        return;
      }
      if (payload.user) {
        setUser((prev) => ({ ...prev, ...payload.user }));
        try {
          localStorage.setItem('nexo_user', JSON.stringify(payload.user));
          localStorage.setItem('nexo_user_profile', JSON.stringify(payload.user));
          if (payload.user.id) localStorage.setItem('nexo_user_id', payload.user.id);
          const scopedHost = payload.host_id || payload.user.id || myHostId;
          if (scopedHost) {
            localStorage.setItem(
              `nexo_linked_session_${scopedHost}`,
              JSON.stringify({
                pair_id: myPairToken,
                host_id: scopedHost,
                host_username: payload.user.username || '',
                device_id: myDeviceId,
                syncedAt: payload.syncedAt || new Date().toISOString(),
              })
            );
          }
        } catch {}
      }
      if (Array.isArray(payload.chats) && payload.chats.length > 0) {
        setChats(payload.chats);
      }
      if (Array.isArray(payload.trustedSenderIds)) {
        setTrustedSenderIds(payload.trustedSenderIds);
      }
      if (Array.isArray(payload.blockedSenderIds)) {
        setBlockedSenderIds(payload.blockedSenderIds);
      }
      const resume = payload.resumeState || {};
      if (resume.activeTab) {
        setActiveNavTab(resume.activeTab);
      } else {
        setActiveNavTab('chats');
      }
      if (resume.activeChatId) {
        setActiveChatId(resume.activeChatId);
        setMobilePane('chat');
        if (resume.draftText) {
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('nexo-apply-draft', {
                detail: { chatId: resume.activeChatId, text: resume.draftText },
              })
            );
          }, 250);
        }
      } else {
        setMobilePane('list');
      }
      showToast(`Synced with ${payload.user?.name || 'Host'} (${payload.user?.username || 'Nexo'})`);
    };

    const syncChannel = supabase.channel('nexo-device-sync');
    syncChannel
      .on('broadcast', { event: 'pair_request' }, ({ payload }) => {
        const hostId = userRef.current?.id || 'local_user';
        const hostIdMatches = !payload?.host_id || payload.host_id === hostId;
        const hostHandleMatches =
          !payload?.host_username ||
          normalizeHandle(payload.host_username) === normalizeHandle(userRef.current?.username);
        const hostMatch = payload?.host_id ? hostIdMatches : hostHandleMatches;
        const myLinkedToken = localStorage.getItem('nexo_linked_session_token');
        // Primary Host registers device & responds with live state snapshot
        if (hostMatch && !myLinkedToken) {
          const devObj = {
            id: payload?.device_id || `dev_${Date.now()}`,
            pairId: payload?.pair_id,
            linkToken: payload?.pair_id,
            hostId,
            os: payload?.device_label || 'Mobile Browser • Linked',
            isCurrent: false,
            status: 'Active now',
            location: 'Synced via Realtime QR',
            isMobile: payload?.isMobile !== false,
            lastActive: 'Just now',
          };
          try {
            const storageKey = `nexo_linked_devices_${hostId}`;
            const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
            const updated = [devObj, ...existing.filter((d) => d.id !== devObj.id)];
            localStorage.setItem(storageKey, JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent('nexo-linked-devices-updated', { detail: { hostId } }));
          } catch {}

          syncChannel.send({
            type: 'broadcast',
            event: 'sync_state',
            payload: {
              pair_id: payload?.pair_id,
              host_id: hostId,
              target_device_id: devObj.id,
              user: userRef.current,
              chats: chatsRef.current,
              trustedSenderIds: trustedSenderIdsRef.current,
              blockedSenderIds: blockedSenderIdsRef.current,
              resumeState: {
                activeTab: activeNavTabRef.current || 'chats',
                activeChatId: activeChatIdRef.current || null,
                activeChatName: chatsRef.current.find((c) => c.id === activeChatIdRef.current)?.name || '',
                draftText: draftTextRef.current || '',
              },
              syncedAt: new Date().toISOString(),
            },
          });
        }
      })
      .on('broadcast', { event: 'sync_state' }, ({ payload }) => {
        applyLinkedSyncState(payload);
      })
      .on('broadcast', { event: 'revoke_device' }, ({ payload }) => {
        handleRemoteRevoke(payload);
      })
      .subscribe();

    const handleWindowSyncFallback = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      if (detail.event === 'sync_state') {
        applyLinkedSyncState(detail);
      } else if (detail.event === 'revoke_device') {
        handleRemoteRevoke(detail);
      }
    };
    window.addEventListener('nexo-device-sync-msg', handleWindowSyncFallback);

    const devChannel = supabase.channel('nexo-linked-devices');
    devChannel
      .on('broadcast', { event: 'device-logout' }, ({ payload }) => {
        handleRemoteRevoke(payload);
      })
      .subscribe();

    return () => {
      window.removeEventListener('nexo-device-sync-msg', handleWindowSyncFallback);
      supabase.removeChannel(syncChannel);
      supabase.removeChannel(devChannel);
    };
  }, []);

  // Initialize Web Crypto ECDH P-256 E2EE Keys on Mount & Publish to Supabase profiles
  useEffect(() => {
    let isMounted = true;
    const initE2EE = async () => {
      try {
        const keys = await getOrCreateIdentityKeys();
        if (!isMounted) return;
        myKeysRef.current = keys;
        setMyKeys(keys);

        const currUser = userRef.current;
        if (currUser?.id && keys?.publicJwk) {
          try {
            await supabase.from('profiles').upsert({
              id: currUser.id,
              username: currUser.username || '@piyush_dev',
              full_name: currUser.name || 'Piyush Yadav',
              avatar_url: currUser.avatar || '',
              mood: currUser.bio || currUser.mood || 'B.Tech CSE Peer',
              focus_reply: JSON.stringify({ e2eePubJwk: keys.publicJwk }),
              updated_at: new Date().toISOString(),
            });
          } catch {}
        }
      } catch (err) {
        console.warn('E2EE init warning:', err);
      }
    };
    initE2EE();
    return () => {
      isMounted = false;
    };
  }, [user?.id, user?.username, user?.name]);

  // Global Scheduled Messages Auto-Send Engine (1-second interval)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setScheduledQueue((prevQueue) => {
        const due = prevQueue.filter((item) => (item.scheduledAt || 0) <= now);
        if (due.length === 0) return prevQueue;

        due.forEach((item) => {
          const targetId = item.targetChatId || 'self_vault';
          const deliveredMsg = {
            id: `m_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            isSender: true,
            text: item.text || '',
            image: item.image || item.mediaUrl || null,
            mediaType: item.mediaType || (item.image ? 'image' : null),
            attachment: item.attachment || null,
            fileName: item.fileName || null,
            fileSize: item.fileSize || null,
            fileExt: item.fileExt || null,
            poll: item.poll || null,
            event: item.event || null,
            contactCard: item.contactCard || null,
            stickerUrl: item.stickerUrl || null,
            isSticker: Boolean(item.isSticker || item.stickerUrl),
            time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
            read: true,
            isStarred: false,
            isScheduledDelivery: true,
          };

          setChats((currentChats) =>
            currentChats.map((c) =>
              c.id === targetId ? { ...c, messages: [...c.messages, deliveredMsg] } : c
            )
          );

          showToast(`⏰ Scheduled message delivered to ${item.recipientName || 'chat'}!`);
        });

        return prevQueue.filter((item) => (item.scheduledAt || 0) > now);
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Light / Dark / System Theme Mode Sync + Standard Favicon + Bubble Accent Theme
  useEffect(() => {
    document.title = 'Nexo • B.Tech CSE & Placement Hub';
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyThemeAndFavicon = (systemDark) => {
      const shouldBeDark =
        themeMode === 'dark' || (themeMode === 'system' && systemDark);
      if (shouldBeDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      applyThemePreferences(bubbleAccent, chatWallpaper);

      const faviconLink = document.querySelector("link[rel='icon']");
      if (faviconLink && !faviconLink.href.endsWith('/logo.png?v=2')) {
        faviconLink.href = '/logo.png?v=2';
      }
    };

    applyThemeAndFavicon(mediaQuery.matches);
    const handler = (e) => applyThemeAndFavicon(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [bubbleAccent, chatWallpaper, themeMode]);

  // Shared Incoming Call & Signaling Handler (Dual-channel: "nexo-calls" / "nexo-global-calls" broadcast + "__NEXO_CALL__:" DB fallback)
  const handleIncomingCallSignal = useCallback((payload) => {
    if (!payload) return;
    const callId = payload.call_id || payload.callId;
    const myId = userRef.current?.id;
    const myHandle = normalizeHandle(userRef.current?.username);
    const sigType = payload.signalType;

    // Route mid-call & handshake control signals ("call_accepted", "call_offer", "call-answer", "ice-candidate", "call-ended")
    if (sigType && sigType !== 'call_invite') {
      if (payload.senderId && myId && payload.senderId === myId) return;
      if (sigType === 'call-ended' && incomingCallRef.current) {
        const incId = incomingCallRef.current.call_id || incomingCallRef.current.callId;
        if (incId && incId === callId) setIncomingCall(null);
      }
      window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: sigType, payload } }));
      return;
    }

    const callerId = payload.caller_id || payload.caller?.id || payload.from?.id;
    const calleeHandle = normalizeHandle(payload.callee_username || payload.recipientHandle || payload.to?.handle || payload.to?.username);
    const calleeId = payload.callee_id || payload.recipientId || payload.to?.id;

    if (!callId || (callerId && myId && callerId === myId)) return;
    const matchesMe =
      (calleeId && myId && calleeId === myId) ||
      (calleeHandle && myHandle && calleeHandle === myHandle);
    if (!matchesMe) return;

    if (recentCallIdsRef.current.has(callId)) return;
    recentCallIdsRef.current.add(callId);
    setTimeout(() => recentCallIdsRef.current.delete(callId), 45000);

    const normalizedType =
      (payload.callType || payload.call_type || payload.type) === 'video' ? 'video' : 'voice';

    setIncomingCall({
      ...payload,
      call_id: callId,
      callId,
      type: normalizedType,
      call_type: normalizedType,
      callType: normalizedType,
      offer: payload.offer_sdp || payload.offer || null,
      offer_sdp: payload.offer_sdp || payload.offer || null,
      caller: payload.caller || payload.from || {
        id: callerId,
        name: payload.caller_name || 'Nexo Peer',
        username: payload.caller_username || '@peer',
        avatar: payload.caller_avatar || null,
      },
    });
  }, []);

  const applyPeerProfileUpdate = useCallback((profile) => {
    if (!profile) return;
    const targetId = profile.id;
    const targetHandle = normalizeHandle(profile.username || profile.handle);
    const nextAvatar = profile.avatar_url || profile.avatar || null;
    const nextName = profile.name || profile.full_name || null;

    if (targetId && nextAvatar) peerAvatarsRef.current[targetId] = nextAvatar;
    if (targetHandle && nextAvatar) peerAvatarsRef.current[targetHandle] = nextAvatar;

    if (targetId === userRef.current?.id) return;

    setChats((prev) =>
      prev.map((c) => {
        const matchId = targetId && (c.id === targetId || c.recipientId === targetId);
        const matchHandle = targetHandle && normalizeHandle(c.handle) === targetHandle;
        const nextMessages = c.messages.map((m) => {
          const msgMatch =
            (targetId && m.senderId === targetId) ||
            (targetHandle && normalizeHandle(m.senderUsername) === targetHandle) ||
            (!m.isSender && (matchId || matchHandle));
          if (!msgMatch) return m;
          return {
            ...m,
            senderAvatar: nextAvatar !== null ? nextAvatar : m.senderAvatar,
            senderName: nextName || m.senderName,
          };
        });

        if (!matchId && !matchHandle) {
          const changed = nextMessages.some((m, i) => m !== c.messages[i]);
          return changed ? { ...c, messages: nextMessages } : c;
        }
        return {
          ...c,
          avatar: nextAvatar !== null ? nextAvatar : c.avatar,
          name: nextName || c.name,
          messages: nextMessages,
        };
      })
    );
  }, []);

  // Load user profiles from public.users & public.profiles on startup for cross-device avatar sync
  useEffect(() => {
    let mounted = true;
    const hydrateAvatars = async () => {
      try {
        const { data } = await supabase.from('users').select('*').limit(100);
        if (mounted && Array.isArray(data)) {
          data.forEach((row) => applyPeerProfileUpdate(row));
        }
      } catch {}
      try {
        const { data } = await supabase.from('profiles').select('*').limit(100);
        if (mounted && Array.isArray(data)) {
          data.forEach((row) => applyPeerProfileUpdate(row));
        }
      } catch {}
    };
    hydrateAvatars();

    const usersChannel = supabase
      .channel('nexo-users-avatars')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, (payload) => {
        if (payload?.new) applyPeerProfileUpdate(payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, (payload) => {
        if (payload?.new) applyPeerProfileUpdate(payload.new);
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(usersChannel);
    };
  }, [applyPeerProfileUpdate]);

  // Realtime Channel Subscription & E2EE Decryption + Call/Image/File/Group/Profile Envelope Handlers
  const handleIncomingMessageRecord = useCallback(async (record, options = {}) => {
    if (!record || !record.id) return;
    const isHistoricalSync = Boolean(options.isHistorical);
    const currentUserId = userRef.current?.id;
    const currentHandleNormalized = normalizeHandle(userRef.current?.username);
    if (!currentUserId) return;

    // 1. Intercept internal control envelopes BEFORE treating as chat messages
    const maybeCtrlContent = typeof record.content === 'string' ? record.content : '';
    if (maybeCtrlContent.startsWith('__NEXO_CALL__:')) {
      if (!isHistoricalSync) {
        try {
          const parsedCall = JSON.parse(maybeCtrlContent.slice('__NEXO_CALL__:'.length));
          handleIncomingCallSignal(parsedCall);
        } catch {}
      }
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_SCAM_REPORT__:')) {
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_PROFILE__:')) {
      try {
        const parsedProfile = JSON.parse(maybeCtrlContent.slice('__NEXO_PROFILE__:'.length));
        applyPeerProfileUpdate(parsedProfile);
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_GROUP__:')) {
      try {
        const grp = JSON.parse(maybeCtrlContent.slice('__NEXO_GROUP__:'.length));
        const myNorm = currentHandleNormalized;
        const isMember =
          grp.creator_id === currentUserId ||
          (Array.isArray(grp.members) &&
            grp.members.some(
              (m) => m.id === currentUserId || (myNorm && normalizeHandle(m.handle) === myNorm)
            ));
        if (isMember && grp.id) {
          setChats((prev) => {
            if (prev.some((c) => c.id === grp.id)) return prev;
            const syncedGroup = {
              id: grp.id,
              name: grp.name || 'New Group',
              handle: grp.handle || `@${String(grp.name || 'group').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
              avatar: grp.avatar || null,
              isGroup: true,
              isCommunity: false,
              creatorId: grp.creator_id || null,
              admins: Array.isArray(grp.admins) ? grp.admins : (grp.creator_id ? [grp.creator_id] : []),
              members: grp.members || [],
              folder: 'groups',
              status: 'accepted',
              online: true,
              unreadCount: grp.creator_id === currentUserId ? 0 : 1,
              lastSeen: `${(grp.members || []).length + 1} participants`,
              bio: `Group created by ${grp.creator_name || 'Nexo Peer'}`,
              messages: [
                {
                  id: `m_grp_init_${grp.id}`,
                  isSender: grp.creator_id === currentUserId,
                  senderName: grp.creator_name || 'Group Admin',
                  text: `👥 Created group "${grp.name}"`,
                  created_at: record?.created_at || new Date().toISOString(),
                  time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
                  read: grp.creator_id === currentUserId,
                },
              ],
            };
            return [prev[0], syncedGroup, ...prev.slice(1)];
          });
        }
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_GROUP_UPDATE__:')) {
      try {
        const upd = JSON.parse(maybeCtrlContent.slice('__NEXO_GROUP_UPDATE__:'.length));
        if (upd?.group_id) {
          setChats((prev) => {
            const exists = prev.some((c) => c.id === upd.group_id);
            const myNorm = currentHandleNormalized;
            if (upd.exited_member_id === currentUserId) {
              return prev.filter((c) => c.id !== upd.group_id);
            }
            const amMember =
              upd.creator_id === currentUserId ||
              (Array.isArray(upd.admins) && upd.admins.includes(currentUserId)) ||
              (Array.isArray(upd.members) &&
                upd.members.some(
                  (m) => m.id === currentUserId || (myNorm && normalizeHandle(m.handle) === myNorm)
                ));

            if (exists) {
              return prev.map((c) => {
                if (c.id !== upd.group_id) return c;
                const nextMembers = Array.isArray(upd.members) ? upd.members : c.members;
                const nextAdmins = Array.isArray(upd.admins) ? upd.admins : c.admins;
                const hasSysMsg =
                  upd.event_id && c.messages.some((m) => m.id === upd.event_id);
                return {
                  ...c,
                  name: upd.name !== undefined ? upd.name : c.name,
                  bio: upd.bio !== undefined ? upd.bio : c.bio,
                  members: nextMembers,
                  admins: nextAdmins,
                  lastSeen: Array.isArray(nextMembers)
                    ? `${nextMembers.length + 1} participants`
                    : c.lastSeen,
                  messages:
                    upd.system_text && !hasSysMsg
                      ? [
                          ...c.messages,
                          {
                            id: upd.event_id || `m_grp_upd_${Date.now()}`,
                            isSender: false,
                            senderName: 'Group Info',
                            text: upd.system_text,
                            created_at: record?.created_at || new Date().toISOString(),
                            time: new Date()
                              .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
                              .toLowerCase(),
                            read: activeChatIdRef.current === upd.group_id,
                          },
                        ]
                      : c.messages,
                };
              });
            }

            if (amMember) {
              const joinedGroup = {
                id: upd.group_id,
                name: upd.name || 'Nexo Group',
                handle:
                  upd.handle ||
                  `@${String(upd.name || 'group').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                avatar: upd.avatar || null,
                isGroup: true,
                isCommunity: false,
                creatorId: upd.creator_id || null,
                admins: Array.isArray(upd.admins)
                  ? upd.admins
                  : upd.creator_id
                  ? [upd.creator_id]
                  : [],
                members: Array.isArray(upd.members) ? upd.members : [],
                folder: 'groups',
                status: 'accepted',
                online: true,
                unreadCount: 1,
                lastSeen: `${(upd.members || []).length + 1} participants`,
                bio: upd.bio || 'Synced Nexo Group',
                messages: [
                  {
                    id: upd.event_id || `m_grp_join_${Date.now()}`,
                    isSender: false,
                    senderName: 'Group Info',
                    text: upd.system_text || `👥 Added to group "${upd.name || 'Group'}"`,
                    time: new Date()
                      .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
                      .toLowerCase(),
                    read: false,
                  },
                ],
              };
              return [prev[0], joinedGroup, ...prev.slice(1)];
            }
            return prev;
          });
        }
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_YT_COMMENT__:')) {
      try {
        const evt = JSON.parse(maybeCtrlContent.slice('__NEXO_YT_COMMENT__:'.length));
        if (evt?.msg_id && evt?.comment?.id) {
          setChats((prev) =>
            prev.map((c) => {
              if (
                evt.chat_id &&
                c.id !== evt.chat_id &&
                c.dmRoomId !== evt.dmRoomId &&
                !c.messages.some((m) => m.id === evt.msg_id)
              ) {
                return c;
              }
              let modified = false;
              const nextMessages = c.messages.map((m) => {
                if (m.id !== evt.msg_id) return m;
                const existingComments = Array.isArray(m.ytComments) ? m.ytComments : [];
                if (existingComments.some((cm) => cm.id === evt.comment.id)) return m;
                modified = true;
                return { ...m, ytComments: [...existingComments, evt.comment] };
              });
              return modified ? { ...c, messages: nextMessages } : c;
            })
          );
        }
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_EVENT_RSVP__:')) {
      try {
        const rsvpEvt = JSON.parse(maybeCtrlContent.slice('__NEXO_EVENT_RSVP__:'.length));
        if (rsvpEvt?.msg_id && rsvpEvt?.rsvp) {
          setChats((prev) =>
            prev.map((c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === rsvpEvt.msg_id && m.event
                  ? { ...m, event: { ...m.event, rsvp: rsvpEvt.rsvp } }
                  : m
              ),
            }))
          );
        }
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_EDIT__:')) {
      try {
        const parsedEdit = JSON.parse(maybeCtrlContent.slice('__NEXO_EDIT__:'.length));
        if (parsedEdit?.target_id && typeof parsedEdit.text === 'string') {
          setChats((prev) =>
            prev.map((c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === parsedEdit.target_id
                  ? { ...m, text: parsedEdit.text, content: parsedEdit.text, isEdited: true }
                  : m
              ),
            }))
          );
        }
      } catch {}
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_SYNC__:')) {
      if (!isHistoricalSync) {
        try {
          const parsedSync = JSON.parse(maybeCtrlContent.slice('__NEXO_SYNC__:'.length));
          window.dispatchEvent(new CustomEvent('nexo-device-sync-msg', { detail: parsedSync }));
        } catch {}
      }
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_BOT_AI_CLEAR__:')) {
      try {
        const clr = JSON.parse(maybeCtrlContent.slice('__NEXO_BOT_AI_CLEAR__:'.length));
        if (clr?.clearedAt) {
          const prevCleared = Number(localStorage.getItem('nexo_bot_ai_cleared_at') || 0);
          const nextMs = new Date(clr.clearedAt).getTime();
          if (Number.isFinite(nextMs) && nextMs > prevCleared) {
            localStorage.setItem('nexo_bot_ai_cleared_at', String(nextMs));
          }
        }
      } catch {}
      setChats((prev) =>
        prev.map((c) =>
          c.id === 'bot_nexo_ai'
            ? { ...createNexoAiChat(), typing: false }
            : c
        )
      );
      return;
    }

    if (maybeCtrlContent.startsWith('__NEXO_BOT_AI__:')) {
      try {
        const botPayload = JSON.parse(maybeCtrlContent.slice('__NEXO_BOT_AI__:'.length));
        const targetBotId = botPayload?.chat_id || 'bot_nexo_ai';
        const msgId = botPayload?.id || record.id;
        const msgIso = botPayload?.created_at || record.created_at || new Date().toISOString();
        const clearedMs = Number(localStorage.getItem('nexo_bot_ai_cleared_at') || 0);
        if (clearedMs && new Date(msgIso).getTime() <= clearedMs) {
          return;
        }
        const syncedBotMsg = {
          id: msgId,
          isSender: Boolean(botPayload?.isSender),
          senderName: botPayload?.senderName || (botPayload?.isSender ? (userRef.current?.name || 'You') : 'Nexo AI (@nexo_ai)'),
          text: botPayload?.text || '',
          content: botPayload?.text || '',
          created_at: msgIso,
          time: new Date(msgIso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
          read: true,
        };
        setChats((prev) => {
          const existsChat = prev.some((c) => c.id === targetBotId);
          const listWithBot = existsChat ? prev : [createNexoAiChat(), ...prev];
          return listWithBot.map((c) => {
            if (c.id !== targetBotId) return c;
            if (c.messages.some((m) => m.id === msgId)) return c;
            const merged = [...c.messages, syncedBotMsg].sort(
              (a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
            );
            return { ...c, messages: merged };
          });
        });
      } catch {}
      return;
    }

    // Reassemble "__NEXO_CHUNK__:" multi-part files seamlessly
    let reassembledFileRecord = null;
    if (maybeCtrlContent.startsWith('__NEXO_CHUNK__:')) {
      try {
        const chunkMeta = JSON.parse(maybeCtrlContent.slice('__NEXO_CHUNK__:'.length));
        const fid = chunkMeta?.fileId;
        if (!fid || chunkMeta.total <= 0) return;

        const isChunkForMe =
          chunkMeta.sender_id === currentUserId ||
          chunkMeta.receiver_id === currentUserId ||
          (chunkMeta.receiver_username && normalizeHandle(chunkMeta.receiver_username) === currentHandleNormalized) ||
          Boolean(chunkMeta.group_id);
        if (!isChunkForMe) return;

        if (!fileChunkBufferRef.current[fid]) {
          fileChunkBufferRef.current[fid] = {
            total: chunkMeta.total,
            parts: new Array(chunkMeta.total),
            received: 0,
            meta: chunkMeta,
          };
        }
        const buf = fileChunkBufferRef.current[fid];
        if (!buf.parts[chunkMeta.index]) {
          buf.parts[chunkMeta.index] = chunkMeta.chunk || '';
          buf.received += 1;
        }
        if (buf.received < buf.total) {
          return; // Wait for remaining chunks
        }
        const fullDataUrl = buf.parts.join('');
        delete fileChunkBufferRef.current[fid];
        reassembledFileRecord = {
          ...record,
          id: fid,
          sender_id: chunkMeta.sender_id || record.sender_id,
          sender_name: chunkMeta.sender_name || record.sender_name,
          sender_username: chunkMeta.sender_username || record.sender_username,
          sender_avatar: chunkMeta.sender_avatar || record.sender_avatar,
          receiver_id: chunkMeta.receiver_id || record.receiver_id,
          receiver_username: chunkMeta.receiver_username || record.receiver_username,
          dmRoomId: chunkMeta.dmRoomId || record.dmRoomId,
          group_id: chunkMeta.group_id || record.group_id,
          group_name: chunkMeta.group_name || record.group_name,
          mediaType:
            chunkMeta.kind === 'image' || String(chunkMeta.mime || '').startsWith('image/')
              ? 'image'
              : chunkMeta.mediaType || (String(chunkMeta.mime || '').startsWith('video/') ? 'video' : String(chunkMeta.mime || '').startsWith('audio/') ? 'audio' : 'document'),
          mimeType: chunkMeta.mime,
          image:
            chunkMeta.kind === 'image' || String(chunkMeta.mime || '').startsWith('image/')
              ? fullDataUrl
              : null,
          is_hd: Boolean(chunkMeta.is_hd),
          attachment: fullDataUrl,
          media_url: fullDataUrl,
          fileName: chunkMeta.name,
          fileSize: chunkMeta.size,
          fileExt: chunkMeta.ext,
          content: chunkMeta.caption || '',
          text: chunkMeta.caption || '',
        };
      } catch {
        return;
      }
    }

    const activeRec = reassembledFileRecord || record;
    const groupId = activeRec.group_id || record.group_id || null;
    const isIncomingForMe =
      Boolean(groupId) ||
      activeRec.receiver_id === currentUserId ||
      (activeRec.receiver_username && normalizeHandle(activeRec.receiver_username) === currentHandleNormalized);
    const isMySentEcho = activeRec.sender_id === currentUserId;
    if (!isIncomingForMe && !isMySentEcho) return;

    const contactId = groupId || (isIncomingForMe ? activeRec.sender_id : activeRec.receiver_id);
    if (!contactId) return;
    if (
      !groupId &&
      isIncomingForMe &&
      (blockedSenderIdsRef.current.includes(contactId) ||
        (activeRec.sender_username && blockedSenderIdsRef.current.includes(`@${normalizeHandle(activeRec.sender_username)}`)))
    ) {
      return;
    }
    const isCurrentlyOpen = activeChatIdRef.current === contactId;

    // 2. Check for "__NEXO_IMG__:" and "__NEXO_FILE__:" envelopes first in content/text
    let imgPayload = null;
    let filePayload = null;
    const rawContent = activeRec.content || '';
    const imgSource =
      typeof rawContent === 'string' && rawContent.startsWith('__NEXO_IMG__:')
        ? rawContent
        : typeof activeRec.text === 'string' && activeRec.text.startsWith('__NEXO_IMG__:')
        ? activeRec.text
        : null;
    if (imgSource) {
      try {
        imgPayload = JSON.parse(imgSource.slice('__NEXO_IMG__:'.length));
      } catch {}
    }

    const fileSource =
      typeof rawContent === 'string' && rawContent.startsWith('__NEXO_FILE__:')
        ? rawContent
        : typeof activeRec.text === 'string' && activeRec.text.startsWith('__NEXO_FILE__:')
        ? activeRec.text
        : null;
    if (fileSource) {
      try {
        filePayload = JSON.parse(fileSource.slice('__NEXO_FILE__:'.length));
      } catch {}
    }

    // 3. Cache sender's E2EE public JWK & parse JSON envelope metadata
    let senderPubJwk = activeRec.senderPubJwk || null;
    let parsedEnvelope = null;
    let decodedText = imgPayload
      ? (imgPayload.caption || '')
      : filePayload
      ? (filePayload.caption || '')
      : (activeRec.text && !String(activeRec.text).startsWith('__NEXO_') ? activeRec.text : '') ||
        (typeof rawContent === 'string' && !rawContent.startsWith('{') && !rawContent.startsWith('__NEXO_') ? rawContent : '');
    let isE2EE = false;

    if (!imgPayload && !filePayload && typeof rawContent === 'string' && rawContent.startsWith('{')) {
      try {
        parsedEnvelope = JSON.parse(rawContent);
        if (parsedEnvelope?.__e2ee && parsedEnvelope?.ciphertext && parsedEnvelope?.iv) {
          isE2EE = true;
          if (parsedEnvelope.senderPubJwk) senderPubJwk = parsedEnvelope.senderPubJwk;
          if (senderPubJwk && contactId) {
            peerPubKeysRef.current[contactId] = senderPubJwk;
          }
          try {
            const seed = [currentUserId, contactId].sort().join(':');
            const aesKey = await deriveSharedAESKey(
              myKeysRef.current?.privateJwk,
              senderPubJwk || peerPubKeysRef.current[contactId],
              seed
            );
            const decrypted = await decryptMessageText(parsedEnvelope.ciphertext, parsedEnvelope.iv, aesKey);
            if (decrypted && !decrypted.startsWith('🔒 Encrypted message')) {
              decodedText = decrypted;
            } else {
              decodedText = activeRec.text || parsedEnvelope.text || parsedEnvelope.fallbackText || decrypted || '';
            }
          } catch {
            decodedText = activeRec.text || parsedEnvelope.text || parsedEnvelope.fallbackText || '';
          }
        } else if (parsedEnvelope?.text) {
          decodedText = activeRec.text || parsedEnvelope.text;
        }
      } catch {}
    } else if (!imgPayload && !filePayload && activeRec.ciphertext && activeRec.iv) {
      try {
        isE2EE = true;
        if (senderPubJwk && contactId) {
          peerPubKeysRef.current[contactId] = senderPubJwk;
        }
        const seed = [currentUserId, contactId].sort().join(':');
        const aesKey = await deriveSharedAESKey(
          myKeysRef.current?.privateJwk,
          senderPubJwk || peerPubKeysRef.current[contactId],
          seed
        );
        const decrypted = await decryptMessageText(activeRec.ciphertext, activeRec.iv, aesKey);
        if (decrypted && !decrypted.startsWith('🔒 Encrypted message')) {
          decodedText = decrypted;
        }
      } catch {}
    }

    const resolvedMime = filePayload?.mime || activeRec.mimeType || parsedEnvelope?.mimeType || '';
    const resolvedAttachmentUrl =
      filePayload?.dataUrl ||
      activeRec.attachment ||
      parsedEnvelope?.attachment ||
      (activeRec.media_type && activeRec.media_type !== 'image' ? activeRec.media_url : null);
    const resolvedAudioUrl =
      activeRec.audio_url ||
      parsedEnvelope?.audio_url ||
      (filePayload && String(resolvedMime).startsWith('audio/') ? filePayload.dataUrl : null) ||
      (activeRec.media_type === 'audio' ? (activeRec.media_url || resolvedAttachmentUrl) : null);
    const resolvedAudioDuration = activeRec.audio_duration || parsedEnvelope?.audio_duration || activeRec.duration || null;
    const rawFileExt = String(filePayload?.ext || activeRec.fileExt || parsedEnvelope?.fileExt || '').toUpperCase();
    const isNonImageMime =
      resolvedMime === 'application/pdf' ||
      String(resolvedMime).startsWith('application/') ||
      String(resolvedMime).startsWith('text/') ||
      String(resolvedMime).startsWith('audio/') ||
      String(resolvedMime).startsWith('video/') ||
      ['PDF', 'DOC', 'DOCX', 'XLS', 'XLSX', 'PPT', 'PPTX', 'TXT', 'CSV', 'ZIP', 'RAR', 'MP3', 'WAV', 'OGG', 'MP4', 'WEBM'].includes(rawFileExt);
    const resolvedImage = isNonImageMime
      ? null
      : (
          imgPayload?.image_url ||
          (activeRec.image && String(activeRec.image).startsWith('data:image/') ? activeRec.image : null) ||
          (filePayload && String(resolvedMime).startsWith('image/') ? filePayload.dataUrl : null) ||
          (activeRec.media_type === 'image' ? activeRec.media_url : null)
        );
    const resolvedIsHd = Boolean(imgPayload?.is_hd || activeRec.is_hd || parsedEnvelope?.is_hd);
    const resolvedMediaType = resolvedAudioUrl
      ? 'audio'
      : resolvedImage
      ? 'image'
      : (activeRec.mediaType || parsedEnvelope?.mediaType || filePayload?.mediaType || (String(resolvedMime).startsWith('video/') ? 'video' : activeRec.media_type) || (resolvedAttachmentUrl ? 'document' : null));
    const resolvedSenderName =
      imgPayload?.sender_name || filePayload?.sender_name || activeRec.sender_name || parsedEnvelope?.sender_name || null;
    const resolvedSenderUsername =
      imgPayload?.sender_username || filePayload?.sender_username || activeRec.sender_username || parsedEnvelope?.sender_username || null;
    const resolvedSenderAvatar =
      imgPayload?.sender_avatar ||
      filePayload?.sender_avatar ||
      activeRec.sender_avatar ||
      parsedEnvelope?.sender_avatar ||
      peerAvatarsRef.current[activeRec.sender_id] ||
      peerAvatarsRef.current[normalizeHandle(resolvedSenderUsername)] ||
      null;
    const resolvedGroupId = groupId || imgPayload?.group_id || filePayload?.group_id || parsedEnvelope?.group_id || null;
    const resolvedGroupName = activeRec.group_name || imgPayload?.group_name || filePayload?.group_name || parsedEnvelope?.group_name || null;
    const expectedDmRoomId =
      !resolvedGroupId && (activeRec.sender_id || resolvedSenderUsername) && (activeRec.receiver_id || activeRec.receiver_username)
        ? getDmRoomId(activeRec.sender_id || resolvedSenderUsername, activeRec.receiver_id || activeRec.receiver_username)
        : null;
    const isAlreadyInState = chatsRef.current.some(
      (c) => (c.id === (resolvedGroupId || contactId) || c.recipientId === contactId) && c.messages.some((m) => m.id === activeRec.id)
    );

    const locSource =
      typeof rawContent === 'string' && rawContent.startsWith('__NEXO_LOC__:')
        ? rawContent
        : typeof activeRec.text === 'string' && activeRec.text.startsWith('__NEXO_LOC__:')
        ? activeRec.text
        : null;
    let locPayload = activeRec.locationData || parsedEnvelope?.locationData || null;
    if (!locPayload && locSource) {
      try {
        locPayload = JSON.parse(locSource.slice('__NEXO_LOC__:'.length));
      } catch {}
    }

    const formattedMsg = {
      id: activeRec.id,
      isSender: isMySentEcho,
      senderId: activeRec.sender_id || null,
      senderName: resolvedSenderName,
      senderUsername: resolvedSenderUsername,
      senderAvatar: resolvedSenderAvatar,
      text: activeRec.deleted_for_everyone ? 'This message was deleted' : (locPayload ? '' : (decodedText || '')),
      content: locPayload ? '' : (decodedText || ''),
      image: activeRec.deleted_for_everyone ? null : resolvedImage,
      is_hd: resolvedIsHd,
      mediaUrl: activeRec.deleted_for_everyone ? null : (resolvedAudioUrl || resolvedImage || resolvedAttachmentUrl || activeRec.media_url),
      mediaType: resolvedMediaType,
      mimeType: resolvedMime || null,
      audio_url: activeRec.deleted_for_everyone ? null : resolvedAudioUrl,
      audio_duration: resolvedAudioDuration,
      duration: resolvedAudioDuration,
      attachment: activeRec.deleted_for_everyone ? null : resolvedAttachmentUrl,
      fileName: imgPayload?.file_name || filePayload?.name || activeRec.fileName || parsedEnvelope?.fileName || null,
      fileSize: imgPayload?.file_size || filePayload?.size || activeRec.fileSize || parsedEnvelope?.fileSize || null,
      fileExt: filePayload?.ext || activeRec.fileExt || parsedEnvelope?.fileExt || null,
      event: activeRec.event || parsedEnvelope?.event || null,
      locationData: activeRec.deleted_for_everyone ? null : locPayload,
      youtubeVideo: activeRec.youtubeVideo || parsedEnvelope?.youtubeVideo || null,
      isCallLog: Boolean(activeRec.isCallLog || parsedEnvelope?.isCallLog),
      callType: activeRec.callType || parsedEnvelope?.callType || null,
      callDurationText: activeRec.callDurationText || parsedEnvelope?.callDurationText || null,
      created_at: activeRec.created_at || new Date().toISOString(),
      time: new Date(activeRec.created_at || Date.now()).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).toLowerCase(),
      read: isIncomingForMe ? isCurrentlyOpen : (activeRec.status === 'read'),
      isStarred: Boolean(activeRec.is_starred),
      isE2EE,
      deletedForEveryone: Boolean(activeRec.deleted_for_everyone),
    };

    const matchTargetChat = (c) => {
      if (resolvedGroupId) return c.id === resolvedGroupId;
      if (c.isSelfChat || c.isGroup) return false;
      if (c.recipientId === contactId || c.id === contactId) return true;
      if (resolvedSenderUsername && isIncomingForMe && normalizeHandle(c.handle) === normalizeHandle(resolvedSenderUsername)) return true;
      if (activeRec.receiver_username && !isIncomingForMe && normalizeHandle(c.handle) === normalizeHandle(activeRec.receiver_username)) return true;
      if (expectedDmRoomId && c.dmRoomId && c.dmRoomId === expectedDmRoomId) return true;
      if (expectedDmRoomId && (c.recipientId || c.handle)) {
        const candRoom = getDmRoomId(userRef.current?.id || currentHandleNormalized, c.recipientId || c.handle);
        if (candRoom === expectedDmRoomId) return true;
      }
      return false;
    };

    const existingChat = chatsRef.current.find(matchTargetChat);
    const otherPartyDisplayName = resolvedGroupId
      ? (resolvedGroupName || existingChat?.name || 'Nexo Group')
      : isIncomingForMe
      ? (resolvedSenderName || existingChat?.name || 'Nexo Peer')
      : (existingChat?.name || activeRec.receiver_name || 'Nexo Peer');

    setChats((prevChats) => {
      const chatIndex = prevChats.findIndex(matchTargetChat);
      if (chatIndex >= 0) {
        return prevChats.map((c, idx) => {
          if (idx !== chatIndex) return c;
          const nextPubJwk = senderPubJwk || c.e2eePubJwk || null;
          const nextName =
            !resolvedGroupId && isIncomingForMe && resolvedSenderName && resolvedSenderName !== userRef.current?.name
              ? resolvedSenderName
              : c.name;
          const nextHandle =
            !resolvedGroupId && isIncomingForMe && resolvedSenderUsername && normalizeHandle(resolvedSenderUsername) !== currentHandleNormalized
              ? resolvedSenderUsername
              : c.handle;
          const nextAvatar =
            !resolvedGroupId && isIncomingForMe && resolvedSenderAvatar ? resolvedSenderAvatar : c.avatar;
          const alreadyHas = c.messages.some((m) => m.id === formattedMsg.id);
          if (alreadyHas) {
            return {
              ...c,
              dmRoomId: c.dmRoomId || expectedDmRoomId || undefined,
              name: nextName,
              handle: nextHandle,
              avatar: nextAvatar,
              e2eePubJwk: nextPubJwk,
              messages: c.messages.map((m) => (m.id === formattedMsg.id ? { ...m, ...formattedMsg } : m)),
            };
          }
          const nextMsgs = [...c.messages, formattedMsg];
          const incomingMs = new Date(formattedMsg.created_at || Date.now()).getTime() || Date.now();
          return {
            ...c,
            dmRoomId: c.dmRoomId || expectedDmRoomId || undefined,
            name: nextName,
            handle: nextHandle,
            avatar: nextAvatar,
            e2eePubJwk: nextPubJwk,
            lastMessageTimeMs: Math.max(Number(c.lastMessageTimeMs || 0), incomingMs),
            unreadCount: (isIncomingForMe && !isCurrentlyOpen && !isHistoricalSync) ? (c.unreadCount || 0) + 1 : c.unreadCount,
            messages: nextMsgs,
          };
        });
      }
      const newChatObj = resolvedGroupId
        ? {
            id: resolvedGroupId,
            name: resolvedGroupName || 'Nexo Group',
            handle: `@${String(resolvedGroupName || 'group').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            isGroup: true,
            isCommunity: false,
            folder: 'groups',
            status: 'accepted',
            online: true,
            unreadCount: isIncomingForMe && !isCurrentlyOpen && !isHistoricalSync ? 1 : 0,
            lastSeen: 'Group Chat',
            messages: [formattedMsg],
          }
        : {
            id: contactId,
            recipientId: contactId,
            dmRoomId: expectedDmRoomId || undefined,
            name: otherPartyDisplayName,
            handle: resolvedSenderUsername || activeRec.receiver_username || `@peer_${String(contactId).slice(0, 5)}`,
            avatar: resolvedSenderAvatar || null,
            bio: 'Nexo E2EE Peer',
            e2eePubJwk: senderPubJwk || null,
            folder: 'all',
            status: 'accepted',
            online: true,
            unreadCount: isIncomingForMe && !isCurrentlyOpen && !isHistoricalSync ? 1 : 0,
            lastSeen: 'Active now',
            messages: [formattedMsg],
          };
      return [prevChats[0], newChatObj, ...prevChats.slice(1)];
    });

    // Trigger sound, in-app toast & browser Notification when incoming & unseen
    if (!isHistoricalSync && isIncomingForMe && !isMySentEcho && !isAlreadyInState) {
      const shouldNotify =
        (typeof document !== 'undefined' && document.hidden) || !isCurrentlyOpen;
      if (shouldNotify) {
        playMessageChime();
        const previewBody =
          formattedMsg.text ||
          (formattedMsg.audio_url ? 'Voice message' : formattedMsg.image ? 'Sent an image' : 'New message');
        triggerIncomingBrowserNotification({
          title: otherPartyDisplayName,
          body: previewBody,
          onClick: () => handleSelectChat(contactId),
        });
        setIncomingToastBanner({
          id: formattedMsg.id,
          chatId: contactId,
          senderName: otherPartyDisplayName,
          senderHandle: resolvedSenderUsername || '',
          text: previewBody,
        });
        setTimeout(() => {
          setIncomingToastBanner((curr) => (curr?.id === formattedMsg.id ? null : curr));
        }, 5000);
      }
    }
  }, [handleIncomingCallSignal]);

  // Load historical messages from Supabase & attach stable Realtime channels ONCE (no auto-refresh cascade)
  useEffect(() => {
    requestNotificationPermission();

    const currentUserId = userRef.current?.id;
    if (currentUserId && isValidUUID(currentUserId)) {
      supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
        .order('created_at', { ascending: true })
        .limit(200)
        .then(({ data }) => {
          if (Array.isArray(data) && data.length > 0) {
            data.forEach((row) => handleIncomingMessageRecord(row, { isHistorical: true }));
          }
        })
        .catch(() => {});
    }

    const channel = supabase.channel('realtime-messages');
    const nexoDbChannel = supabase.channel('nexo-db');
    const globalCallsChannel = supabase.channel('nexo-global-calls');
    const callsChannel = supabase.channel('nexo-calls');

    channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const newRow = payload.new;
        if (typeof newRow?.content === 'string' && newRow.content.startsWith('__NEXO_CALL__:')) {
          try {
            handleIncomingCallSignal(JSON.parse(newRow.content.slice('__NEXO_CALL__:'.length)));
          } catch {}
          return;
        }
        handleIncomingMessageRecord(newRow);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        const updatedRow = payload.new;
        if (!updatedRow?.id) return;
        const nextText = updatedRow.content || updatedRow.text || '';
        if (!nextText || nextText.startsWith('__NEXO_') || nextText.startsWith('{')) return;
        setChats((prev) =>
          prev.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === updatedRow.id ? { ...m, text: nextText, content: nextText, isEdited: true } : m
            ),
          }))
        );
      })
      .on('broadcast', { event: 'new-message' }, ({ payload }) => {
        handleIncomingMessageRecord(payload);
      })
      .on('broadcast', { event: 'profile_updated' }, ({ payload }) => {
        applyPeerProfileUpdate(payload);
      })
      .on('broadcast', { event: 'edit_message' }, ({ payload }) => {
        if (!payload?.id || typeof payload.text !== 'string') return;
        setChats((prev) =>
          prev.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === payload.id ? { ...m, text: payload.text, content: payload.text, isEdited: true } : m
            ),
          }))
        );
      })
      .on('broadcast', { event: 'call-offer' }, ({ payload }) => {
        handleIncomingCallSignal(payload);
      })
      .subscribe();

    const wireCallChannelListeners = (chan) =>
      chan
        .on('broadcast', { event: 'call_invite' }, ({ payload }) => {
          handleIncomingCallSignal({ ...payload, signalType: 'call_invite' });
        })
        .on('broadcast', { event: 'incoming_call' }, ({ payload }) => {
          handleIncomingCallSignal({ ...payload, signalType: 'call_invite' });
        })
        .on('broadcast', { event: 'call_accepted' }, ({ payload }) => {
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'call_accepted', payload } }));
        })
        .on('broadcast', { event: 'call_offer' }, ({ payload }) => {
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'call_offer', payload } }));
        })
        .on('broadcast', { event: 'call-offer' }, ({ payload }) => {
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'call_offer', payload } }));
        })
        .on('broadcast', { event: 'call-answer' }, ({ payload }) => {
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'call-answer', payload } }));
        })
        .on('broadcast', { event: 'ice-candidate' }, ({ payload }) => {
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'ice-candidate', payload } }));
        })
        .on('broadcast', { event: 'call-ended' }, ({ payload }) => {
          if (incomingCallRef.current && (incomingCallRef.current.call_id === payload?.call_id || incomingCallRef.current.callId === payload?.callId)) {
            setIncomingCall(null);
          }
          window.dispatchEvent(new CustomEvent('nexo-call-signal', { detail: { kind: 'call-ended', payload } }));
        })
        .subscribe();

    wireCallChannelListeners(globalCallsChannel);
    wireCallChannelListeners(callsChannel);

    nexoDbChannel
      .on('broadcast', { event: 'new-message' }, ({ payload }) => {
        handleIncomingMessageRecord(payload);
      })
      .on('broadcast', { event: 'profile_updated' }, ({ payload }) => {
        applyPeerProfileUpdate(payload);
      })
      .on('broadcast', { event: 'edit_message' }, ({ payload }) => {
        if (!payload?.id || typeof payload.text !== 'string') return;
        setChats((prev) =>
          prev.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === payload.id ? { ...m, text: payload.text, content: payload.text, isEdited: true } : m
            ),
          }))
        );
      })
      .on('broadcast', { event: 'peer-connect' }, ({ payload }) => {
        if (!payload || payload.peerId === userRef.current?.id) return;
        const targetsMe =
          normalizeHandle(payload.inviterHandle) === normalizeHandle(userRef.current?.username) ||
          payload.targetUserId === userRef.current?.id;
        if (targetsMe) {
          if (payload.publicJwk) {
            peerPubKeysRef.current[payload.peerId] = payload.publicJwk;
          }
          setChats((prev) => {
            const exists = prev.some(
              (c) =>
                c.recipientId === payload.peerId ||
                normalizeHandle(c.handle) === normalizeHandle(payload.peerHandle)
            );
            if (exists) {
              return prev.map((c) =>
                c.recipientId === payload.peerId || normalizeHandle(c.handle) === normalizeHandle(payload.peerHandle)
                  ? { ...c, name: payload.peerName || c.name, handle: payload.peerHandle || c.handle, avatar: payload.peerAvatar || c.avatar }
                  : c
              );
            }
            const joinedPeer = {
              id: payload.peerId,
              recipientId: payload.peerId,
              name: payload.peerName,
              handle: payload.peerHandle,
              bio: 'Connected via E2EE Invite Link',
              e2eePubJwk: payload.publicJwk || null,
              folder: 'all',
              status: 'accepted',
              online: true,
              unreadCount: 1,
              lastSeen: 'Active now',
              messages: [
                {
                  id: `m_join_${Date.now()}`,
                  isSender: false,
                  senderId: payload.peerId,
                  senderName: payload.peerName,
                  senderUsername: payload.peerHandle,
                  text: `🔒 ${payload.peerName} (${payload.peerHandle}) joined via your Nexo invite link! Messages are end-to-end encrypted.`,
                  created_at: new Date().toISOString(),
                  time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
                  read: false,
                },
              ],
            };
            return [prev[0], joinedPeer, ...prev.slice(1)];
          });
          showToast(`${payload.peerName} (${payload.peerHandle}) connected via invite link!`);
        }
      })
      .on('broadcast', { event: 'delete-message' }, ({ payload }) => {
        if (!payload?.messageId) return;
        setChats((prev) =>
          prev.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === payload.messageId
                ? { ...m, text: 'This message was deleted', deletedForEveryone: true, image: null, mediaUrl: null }
                : m
            ),
          }))
        );
      })
      .subscribe();

    realtimeChannelRef.current = channel;
    nexoDbChannelRef.current = nexoDbChannel;
    globalCallChannelRef.current = globalCallsChannel;
    callsChannelRef.current = callsChannel;
    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(nexoDbChannel);
      supabase.removeChannel(globalCallsChannel);
      supabase.removeChannel(callsChannel);
      realtimeChannelRef.current = null;
      nexoDbChannelRef.current = null;
      globalCallChannelRef.current = null;
      callsChannelRef.current = null;
    };
  }, [handleIncomingCallSignal, handleIncomingMessageRecord]);

  // Ringtone while Incoming Call Modal is active
  useEffect(() => {
    if (!incomingCall) return;
    const stopRingtone = startIncomingRingtone();
    return () => {
      stopRingtone?.();
    };
  }, [incomingCall]);

  // Selected chat
  const activeChat = useMemo(() => {
    return chats.find((c) => c.id === activeChatId) || null;
  }, [chats, activeChatId]);

  // Dynamic Sidebar Badge: exact sum of unread messages in active Chats tab (excludes Communities)
  const totalUnreadCount = useMemo(() => {
    return chats.reduce((sum, c) => {
      if (c.status === 'pending' || isCommunityChannel(c)) return sum;
      return sum + (c.unreadCount || 0);
    }, 0);
  }, [chats]);

  // Filtered and pinned chats sorting (strictly separates Communities into Communities tab)
  const filteredChats = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return chats
      .filter((c) => {
        if (isCommunityChannel(c)) return false;

        const matchesSearch =
          c.name.toLowerCase().includes(q) ||
          (c.handle && c.handle.toLowerCase().includes(q)) ||
          c.messages.some((m) => (m.text || '').toLowerCase().includes(q));

        if (!matchesSearch) return false;
        if (activeFolder === 'all') return c.status !== 'pending';
        if (activeFolder === 'unread') {
          if (focusMode && !c.isPlacementAlert) return false;
          return c.unreadCount > 0 && c.status !== 'pending';
        }
        if (activeFolder === 'favourites') return Boolean(pinnedChatIds.includes(c.id) || c.isFavourite) && c.status !== 'pending';
        if (activeFolder === 'friends') return !c.isGroup && !c.isSelfChat && c.id !== 'chat_placement_bot' && c.id !== 'bot_nexo_ai' && c.status !== 'pending';
        if (activeFolder === 'requests') return c.status === 'pending';
        if (activeFolder === 'groups') return Boolean(c.isGroup) && c.status !== 'pending';
        return c.folder === activeFolder;
      })
      .sort((a, b) => {
        const aPin = pinnedChatIds.includes(a.id) ? 1 : 0;
        const bPin = pinnedChatIds.includes(b.id) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return getChatLastMessageTimeMs(b) - getChatLastMessageTimeMs(a);
      });
  }, [chats, searchQuery, activeFolder, focusMode, pinnedChatIds]);

  // Request actions
  const handleAcceptRequest = (chatId) => {
    setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, status: 'accepted' } : c)));
    showToast('Peer connection accepted!');
  };

  const handleDeclineRequest = (chatId) => {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    if (activeChatId === chatId) setActiveChatId('self_vault');
    showToast('Request declined.');
  };

  const sendDualCallSignal = useCallback((eventName, payload, opts = {}) => {
    const wrappedPayload = { ...payload, signalType: payload?.signalType || eventName };
    try {
      callsChannelRef.current?.send({
        type: 'broadcast',
        event: eventName,
        payload: wrappedPayload,
      });
    } catch {}
    try {
      globalCallChannelRef.current?.send({
        type: 'broadcast',
        event: eventName,
        payload: wrappedPayload,
      });
    } catch {}

    const targetUuid = opts.targetUuid || wrappedPayload?.callee_id || wrappedPayload?.recipientId;
    const myId = userRef.current?.id;
    if (opts.persistToDb && isValidUUID(myId) && isValidUUID(targetUuid)) {
      const dbCallRow = `__NEXO_CALL__:${JSON.stringify(wrappedPayload)}`;
      supabase
        .from('messages')
        .insert({
          id: `call_${eventName}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender_id: myId,
          receiver_id: targetUuid,
          content: dbCallRow,
          status: 'sent',
        })
        .then(() => {})
        .catch(() => {});
    }
  }, []);

  // Call actions
  const handleAcceptIncomingCall = () => {
    if (!incomingCall) return;
    const callTypeNormalized =
      (incomingCall.callType || incomingCall.call_type || incomingCall.type) === 'video' ? 'video' : 'voice';
    setActiveCall({
      id: incomingCall.call_id || incomingCall.callId,
      call_id: incomingCall.call_id || incomingCall.callId,
      caller: incomingCall.caller,
      recipient: user,
      type: callTypeNormalized,
      call_type: callTypeNormalized,
      callType: callTypeNormalized,
      isIncoming: true,
      offer: incomingCall.offer_sdp || incomingCall.offer,
      offer_sdp: incomingCall.offer_sdp || incomingCall.offer,
    });
    setIncomingCall(null);
  };

  const handleEndCallWithSummary = (summary) => {
    setActiveCall(null);
    if (!summary || summary.durationSeconds === undefined) return;
    const targetChatId =
      summary.chatId ||
      chatsRef.current.find(
        (c) =>
          c.id === summary.contact?.id ||
          c.recipientId === summary.contact?.recipientId ||
          (summary.contact?.handle && c.handle?.toLowerCase() === summary.contact.handle.toLowerCase())
      )?.id ||
      activeChatIdRef.current;

    if (!targetChatId) return;

    const secs = Math.max(0, summary.durationSeconds || 0);
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    const durationText = `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
    const callTypeLabel = summary.type === 'video' ? 'Video call' : 'Voice call';
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();

    const callLogMsg = {
      id: `m_call_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      isSender: true,
      senderId: userRef.current?.id,
      senderName: userRef.current?.name,
      senderUsername: userRef.current?.username,
      isCallLog: true,
      callType: summary.type || 'voice',
      callDurationText: durationText,
      text: `${callTypeLabel} (${durationText})`,
      created_at: new Date().toISOString(),
      time: nowTime,
      read: true,
    };

    setChats((prev) =>
      prev.map((c) => (c.id === targetChatId ? { ...c, messages: [...c.messages, callLogMsg] } : c))
    );
  };

  // Start new chat with peer via @username (no phone number exposed)
  const handleStartChatWith = (contactData) => {
    const targetRecipientId = contactData.recipientId || (isValidUUID(contactData.id) ? contactData.id : null);

    const existing = chats.find(
      (c) =>
        (targetRecipientId && (c.recipientId === targetRecipientId || c.id === targetRecipientId)) ||
        (contactData.handle && c.handle?.toLowerCase() === contactData.handle?.toLowerCase()) ||
        c.name.toLowerCase() === contactData.name.toLowerCase()
    );

    if (existing) {
      setActiveChatId(existing.id);
      setMobilePane('chat');
      setActiveNavTab('chats');
      setIsSettingsOpen(false);
      return;
    }

    const chatId = targetRecipientId || contactData.id || `c_${Date.now()}`;
    const status = contactData.isRequest ? 'pending' : (contactData.status || 'accepted');

    const newChatObj = {
      id: chatId,
      recipientId: targetRecipientId || null,
      name: contactData.name,
      handle: contactData.handle || `@${contactData.name.toLowerCase().replace(/\s+/g, '_')}`,
      bio: contactData.bio || 'B.Tech CSE Peer • JECRC University',
      e2eePubJwk: contactData.e2eePubJwk || null,
      folder: contactData.isGroup ? 'groups' : 'all',
      status,
      isGroup: Boolean(contactData.isGroup),
      online: true,
      typing: false,
      unreadCount: 0,
      lastSeen: 'Active now',
      messages: contactData.initialMessage
        ? [
            {
              id: `m_${Date.now()}`,
              isSender: true,
              text: contactData.initialMessage,
              created_at: new Date().toISOString(),
              time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
              read: true,
            },
          ]
        : [],
    };

    setChats((prevChats) => [prevChats[0] || createSelfChat(user), newChatObj, ...prevChats.slice(1)]);
    setActiveChatId(newChatObj.id);
    setMobilePane('chat');
    setActiveNavTab('chats');
    setIsSettingsOpen(false);
  };

  const handleArchiveChat = (id) => {
    const target = chats.find((c) => c.id === id);
    if (!target || target.isSelfChat) return;
    setChats(chats.filter((c) => c.id !== id));
    setArchivedChats([target, ...archivedChats]);
    if (activeChatId === id) setActiveChatId('self_vault');
  };

  const handleUnarchiveChat = (id) => {
    const target = archivedChats.find((c) => c.id === id);
    if (!target) return;
    setArchivedChats(archivedChats.filter((c) => c.id !== id));
    setChats([target, ...chats]);
  };

  const handlePinChat = (id) => {
    const isCurrentlyPinned = pinnedChatIds.includes(id);
    const nextPinnedIds = isCurrentlyPinned
      ? pinnedChatIds.filter((pid) => pid !== id)
      : [id, ...pinnedChatIds];
    setPinnedChatIds(nextPinnedIds);
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !isCurrentlyPinned } : c))
    );
  };

  const handleDeleteChat = (id) => {
    const target = chats.find((c) => c.id === id);
    if (target?.isSelfChat) {
      showToast('📌 Study Vault cannot be deleted. You can clear messages instead.');
      return;
    }
    setChats(chats.filter((c) => c.id !== id));
    setArchivedChats(archivedChats.filter((c) => c.id !== id));
    setPinnedChatIds((prev) => prev.filter((pid) => pid !== id));
    if (activeChatId === id) setActiveChatId('self_vault');
    if (selectedContactForDetails?.id === id) setSelectedContactForDetails(null);
  };

  const handleClearChat = (id) => {
    // Clearing chat messages NEVER removes saved items from bookmarkedVault!
    setChats(chats.map((c) => (c.id === id ? { ...c, messages: [] } : c)));
    showToast('Chat cleared. Your starred bookmarks remain safe in Resource Vault!');
  };

  const handleClearBotMemory = async (id = 'bot_nexo_ai') => {
    const clearedIso = new Date().toISOString();
    nexoAiLastDocRef.current = null;
    try {
      localStorage.setItem('nexo_bot_ai_cleared_at', String(new Date(clearedIso).getTime()));
    } catch {}
    setChats((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...createNexoAiChat(), pinned: pinnedChatIds.includes(id), typing: false }
          : c
      )
    );
    const uid = userRef.current?.id;
    if (isValidUUID(uid)) {
      const clearEnvelope = `__NEXO_BOT_AI_CLEAR__:${JSON.stringify({
        chat_id: 'bot_nexo_ai',
        clearedAt: clearedIso,
      })}`;
      supabase
        .from('messages')
        .delete()
        .eq('sender_id', uid)
        .like('content', '__NEXO_BOT_AI__:%')
        .then(() => {})
        .catch(() => {});
      supabase
        .from('messages')
        .insert({
          id: `bot_clr_${Date.now()}`,
          sender_id: uid,
          receiver_id: uid,
          content: clearEnvelope,
          status: 'sent',
          created_at: clearedIso,
        })
        .then(() => {})
        .catch(() => {});

      nexoDbChannelRef.current?.send({
        type: 'broadcast',
        event: 'new-message',
        payload: { id: `bot_clr_${Date.now()}`, sender_id: uid, receiver_id: uid, content: clearEnvelope, created_at: clearedIso },
      });
    }
    showToast('Nexo AI memory cleared!');
  };

  const handleReadAll = () => {
    setChats(
      chats.map((c) => ({
        ...c,
        unreadCount: 0,
        messages: c.messages.map((m) => ({ ...m, read: true })),
      }))
    );
  };

  // Cloud-Synced Starred & Categorized Bookmarks
  const handleToggleStarMessage = (chatId, messageId, category = '#Important') => {
    const targetChat = chats.find((c) => c.id === chatId);
    const targetMsg = targetChat?.messages?.find((m) => m.id === messageId);

    const existingIdx = bookmarkedVault.findIndex((b) => b.id === messageId);

    if (existingIdx >= 0) {
      // Remove from vault
      setBookmarkedVault((prev) => prev.filter((b) => b.id !== messageId));
      showToast('Removed from Resource Vault.');
    } else if (targetMsg) {
      // Add to persistent vault
      const newBookmark = {
        id: targetMsg.id,
        chatId: targetChat.id,
        chatName: targetChat.name,
        senderName: targetMsg.isSender ? 'You' : (targetMsg.senderName || targetChat.name),
        isSender: Boolean(targetMsg.isSender),
        category,
        text: targetMsg.text || '',
        fileName: targetMsg.fileName || null,
        fileSize: targetMsg.fileSize || null,
        time: targetMsg.time,
        date: 'Today',
      };
      setBookmarkedVault((prev) => [newBookmark, ...prev]);
      showToast(`Bookmarked to ${category} in Resource Vault!`);
    }

    // Update message flag inside chat if still present
    if (chatId) {
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== chatId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === messageId
                ? { ...m, isStarred: existingIdx < 0, bookmarkCategory: existingIdx < 0 ? category : null }
                : m
            ),
          };
        })
      );
    }
  };

  const handleUpdateBookmarkCategory = (bookmarkId, newCategory) => {
    setBookmarkedVault((prev) =>
      prev.map((b) => (b.id === bookmarkId ? { ...b, category: newCategory } : b))
    );
    setChats((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === bookmarkId ? { ...m, bookmarkCategory: newCategory } : m
        ),
      }))
    );
    showToast(`Tagged bookmark as ${newCategory}`);
  };

  // Save AI Summary, Meeting MoM, Video Notes, or Prep Cards directly into (You) Self-Chat & Bookmarks
  const handleSaveSummaryToVault = (summaryText, category = '#Notes') => {
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    const selfChatName = `${userRef.current?.name || 'Piyush Yadav'} (You)`;
    const vaultMsg = {
      id: `m_sum_${Date.now()}`,
      isSender: true,
      text: summaryText,
      created_at: new Date().toISOString(),
      time: nowTime,
      read: true,
      isStarred: true,
      bookmarkCategory: category,
    };
    setChats((prev) =>
      prev.map((c) => (c.id === 'self_vault' ? { ...c, messages: [...c.messages, vaultMsg] } : c))
    );
    setBookmarkedVault((prev) => [
      {
        id: vaultMsg.id,
        chatId: 'self_vault',
        chatName: selfChatName,
        senderName: 'You',
        isSender: true,
        category,
        text: summaryText,
        time: nowTime,
        date: 'Today',
      },
      ...prev,
    ]);
    showToast(`Saved to ${selfChatName} & ${category}!`);
  };

  // Save Recorded Call (.webm) Copy to (You) Self-Chat
  const handleSaveCallRecording = ({ blobUrl, durationSeconds, contactName, fileName }) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    const recMsg = {
      id: `m_rec_${Date.now()}`,
      isSender: true,
      text: `🎙️ Call Recording with ${contactName} (${fileName})`,
      mediaType: 'audio',
      mediaUrl: blobUrl,
      attachment: blobUrl,
      fileName,
      duration: durationSeconds,
      created_at: new Date().toISOString(),
      time: nowTime,
      read: true,
      isStarred: true,
      bookmarkCategory: '#Notes',
    };
    setChats((prev) =>
      prev.map((c) => (c.id === 'self_vault' ? { ...c, messages: [...c.messages, recMsg] } : c))
    );
    showToast(`Call recording downloaded & saved to ${userRef.current?.name || 'Piyush Yadav'} (You)!`);
  };

  // Real-Time Cross-Device Message Editing (Zero Edit History Stored)
  const handleEditMessage = async (chatId, messageId, newText) => {
    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === messageId
              ? { ...m, text: newText, content: newText, isEdited: true }
              : m
          ),
        };
      })
    );

    // Also update text in Resource Vault if bookmarked
    setBookmarkedVault((prev) =>
      prev.map((b) => (b.id === messageId ? { ...b, text: newText } : b))
    );

    const targetChat = chatsRef.current.find((c) => c.id === chatId);
    const recipientId = targetChat?.recipientId || targetChat?.id || null;

    const editPayload = {
      id: messageId,
      chat_id: chatId,
      recipient_id: recipientId,
      sender_id: userRef.current?.id || null,
      text: newText,
    };

    try {
      nexoDbChannelRef.current?.send({
        type: 'broadcast',
        event: 'edit_message',
        payload: editPayload,
      });
      realtimeChannelRef.current?.send({
        type: 'broadcast',
        event: 'edit_message',
        payload: editPayload,
      });
    } catch {}

    if (isValidUUID(userRef.current?.id) && isValidUUID(recipientId) && !targetChat?.isSelfChat) {
      try {
        const { error } = await supabase
          .from('messages')
          .update({ content: newText, is_edited: true })
          .eq('id', messageId);
        if (error) {
          await supabase.from('messages').update({ content: newText }).eq('id', messageId);
        }
      } catch {}

      try {
        await supabase.from('messages').insert({
          id: `edit_${messageId}_${Date.now()}`,
          sender_id: userRef.current.id,
          receiver_id: recipientId,
          content: `__NEXO_EDIT__:${JSON.stringify({ target_id: messageId, text: newText })}`,
          status: 'sent',
        });
      } catch {}
    }

    showToast('Message updated across devices');
  };

  // Nexo Scam Shield Actions
  const handleTrustSender = (targetChat) => {
    if (!targetChat) return;
    const keys = [targetChat.id, targetChat.recipientId, targetChat.handle ? `@${normalizeHandle(targetChat.handle)}` : null].filter(Boolean);
    setTrustedSenderIds((prev) => Array.from(new Set([...prev, ...keys])));
    setBlockedSenderIds((prev) => prev.filter((id) => !keys.includes(id)));
    setChats((prev) => prev.map((c) => (c.id === targetChat.id ? { ...c, isTrusted: true } : c)));
    showToast(`${targetChat.name} marked as Trusted Contact`);
  };

  const handleBlockSender = (targetChat) => {
    if (!targetChat) return;
    const keys = [targetChat.id, targetChat.recipientId, targetChat.handle ? `@${normalizeHandle(targetChat.handle)}` : null].filter(Boolean);
    setBlockedSenderIds((prev) => Array.from(new Set([...prev, ...keys])));
    setTrustedSenderIds((prev) => prev.filter((id) => !keys.includes(id)));
    showToast(`Blocked ${targetChat.name}`);
  };

  const handleReportScam = async (targetChat) => {
    handleBlockSender(targetChat);
    if (isValidUUID(userRef.current?.id)) {
      try {
        await supabase.from('messages').insert({
          id: `scam_rpt_${Date.now()}`,
          sender_id: userRef.current.id,
          receiver_id: userRef.current.id,
          content: `__NEXO_SCAM_REPORT__:${JSON.stringify({ reported_chat: targetChat?.id, handle: targetChat?.handle, at: new Date().toISOString() })}`,
          status: 'sent',
        });
      } catch {}
    }
    showToast(`Reported & blocked ${targetChat?.name || 'sender'} with Nexo Scam Shield`);
  };

  // Message Deletion
  const handleDeleteForEveryone = async (messageId) => {
    if (!deletePrompt) return;
    const { chatId } = deletePrompt;

    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId
                  ? { ...m, text: 'This message was deleted', deletedForEveryone: true, image: null, mediaUrl: null }
                  : m
              ),
            }
          : c
      )
    );
  };

  const handleDeleteForMe = (messageId) => {
    if (!deletePrompt) return;
    const { chatId } = deletePrompt;
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId ? { ...c, messages: c.messages.filter((m) => m.id !== messageId) } : c
      )
    );
  };

  // Schedule Message
  const handleScheduleMessage = (scheduleData) => {
    const queueItem = {
      id: `sch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: scheduleData.text || '',
      image: scheduleData.image || scheduleData.mediaUrl || null,
      mediaUrl: scheduleData.mediaUrl || scheduleData.image || null,
      mediaType: scheduleData.mediaType || (scheduleData.image ? 'image' : null),
      attachment: scheduleData.attachment || null,
      fileName: scheduleData.fileName || null,
      fileSize: scheduleData.fileSize || null,
      fileExt: scheduleData.fileExt || null,
      poll: scheduleData.poll || null,
      event: scheduleData.event || null,
      contactCard: scheduleData.contactCard || null,
      stickerUrl: scheduleData.stickerUrl || null,
      isSticker: Boolean(scheduleData.isSticker || scheduleData.stickerUrl),
      scheduledFor: scheduleData.scheduledFor,
      scheduledAt: scheduleData.scheduledAt || Date.now() + 60000,
      recipientName: scheduleData.recipientName || activeChat?.name || 'Study Vault',
      targetChatId: activeChatId || 'self_vault',
    };
    setScheduledQueue((prev) => [queueItem, ...prev]);
    showToast(`⏰ Scheduled for ${scheduleData.scheduledFor}!`);
  };

  const handleCancelScheduled = (id) => {
    setScheduledQueue(scheduledQueue.filter((item) => item.id !== id));
  };

  const handleSendNowScheduled = (item) => {
    handleSendMessage(item);
    handleCancelScheduled(item.id);
  };

  const handleUpdateUser = useCallback(async (updatedUser) => {
    const resolvedAvatar = updatedUser.avatar || updatedUser.avatar_url || null;
    const normalizedUser = {
      ...updatedUser,
      avatar: resolvedAvatar,
      avatar_url: resolvedAvatar,
    };
    setUser(normalizedUser);
    try {
      localStorage.setItem('nexo_user', JSON.stringify(normalizedUser));
      localStorage.setItem('nexo_user_profile', JSON.stringify(normalizedUser));
    } catch {}

    const dynamicSelfName = `${normalizedUser.name || 'Piyush Yadav'} (You)`;
    setChats((prevChats) =>
      prevChats.map((c) =>
        c.isSelfChat
          ? {
              ...c,
              name: dynamicSelfName,
              avatar: resolvedAvatar,
              handle: `${normalizedUser.username} • Message yourself`,
            }
          : c
      )
    );
    setBookmarkedVault((prev) =>
      prev.map((b) => (b.chatId === 'self_vault' ? { ...b, chatName: dynamicSelfName } : b))
    );

    // Real-time cross-device avatar sync: upsert public.users + profiles + broadcast "profile_updated" + "__NEXO_PROFILE__:"
    const profilePayload = {
      id: normalizedUser.id,
      username: normalizedUser.username,
      name: normalizedUser.name || 'Piyush Yadav',
      email: normalizedUser.email || '',
      avatar_url: resolvedAvatar,
      updated_at: new Date().toISOString(),
    };

    try {
      supabase.from('users').upsert(profilePayload).then(() => {}).catch(() => {});
    } catch {}
    try {
      supabase
        .from('profiles')
        .upsert({
          id: normalizedUser.id,
          username: normalizedUser.username,
          full_name: normalizedUser.name || 'Piyush Yadav',
          avatar_url: resolvedAvatar,
          mood: normalizedUser.mood || '',
          updated_at: profilePayload.updated_at,
        })
        .then(() => {})
        .catch(() => {});
    } catch {}

    try {
      nexoDbChannelRef.current?.send({
        type: 'broadcast',
        event: 'profile_updated',
        payload: profilePayload,
      });
      realtimeChannelRef.current?.send({
        type: 'broadcast',
        event: 'profile_updated',
        payload: profilePayload,
      });
    } catch {}

    if (isValidUUID(normalizedUser.id)) {
      const peerUuids = chatsRef.current
        .map((c) => c.recipientId)
        .filter((pid) => isValidUUID(pid) && pid !== normalizedUser.id);
      const targets = peerUuids.length > 0 ? peerUuids.slice(0, 12) : [normalizedUser.id];
      const profileCtrl = `__NEXO_PROFILE__:${JSON.stringify(profilePayload)}`;
      targets.forEach((rid) => {
        supabase
          .from('messages')
          .insert({
            id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            sender_id: normalizedUser.id,
            receiver_id: rid,
            content: profileCtrl,
            status: 'sent',
          })
          .then(() => {})
          .catch(() => {});
      });
    }
  }, []);

  // WhatsApp-Style Multi-Select Group Creation + Real-Time Cross-Device Broadcast
  const handleCreateGroup = async ({ name, avatar, members = [] }) => {
    const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const groupHandle = `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'group'}`;
    const creator = userRef.current || {};
    const groupAdmins = creator.id ? [creator.id] : [];
    const groupChat = {
      id: groupId,
      name,
      handle: groupHandle,
      avatar: avatar || null,
      isGroup: true,
      isCommunity: false,
      creatorId: creator.id || null,
      admins: groupAdmins,
      members,
      folder: 'groups',
      status: 'accepted',
      pinned: false,
      online: true,
      unreadCount: 0,
      lastSeen: `${members.length + 1} participants`,
      bio: `Group created by ${creator.name || 'You'}`,
      messages: [
        {
          id: `m_grp_init_${Date.now()}`,
          isSender: true,
          senderName: creator.name || 'You',
          text: `👥 Created group "${name}" with ${members.length} peer${members.length === 1 ? '' : 's'}`,
          created_at: new Date().toISOString(),
          time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
          read: true,
        },
      ],
    };

    setChats((prev) => [prev[0] || createSelfChat(user), groupChat, ...prev.slice(1)]);
    setActiveNavTab('chats');
    setActiveFolder('all');
    setActiveChatId(groupId);
    setMobilePane('chat');

    const groupEnvelope = `__NEXO_GROUP__:${JSON.stringify({
      id: groupId,
      name,
      handle: groupHandle,
      avatar: avatar || null,
      members,
      admins: groupAdmins,
      creator_id: creator.id,
      creator_name: creator.name,
      creator_username: creator.username,
    })}`;

    const groupWire = {
      id: `grp_evt_${Date.now()}`,
      sender_id: creator.id,
      sender_name: creator.name,
      sender_username: creator.username,
      content: groupEnvelope,
      text: groupEnvelope,
      created_at: new Date().toISOString(),
    };

    try {
      nexoDbChannelRef.current?.send({
        type: 'broadcast',
        event: 'new-message',
        payload: groupWire,
      });
      realtimeChannelRef.current?.send({
        type: 'broadcast',
        event: 'new-message',
        payload: groupWire,
      });
    } catch {}

    if (isValidUUID(creator.id)) {
      const memberUuids = members.map((m) => m.id).filter((pid) => isValidUUID(pid));
      memberUuids.forEach((rid) => {
        supabase
          .from('messages')
          .insert({
            id: `grp_msg_${Date.now()}_${rid.slice(0, 6)}`,
            sender_id: creator.id,
            receiver_id: rid,
            content: groupEnvelope,
            status: 'sent',
          })
          .then(() => {})
          .catch(() => {});
      });
    }

    showToast(`Group "${name}" created & synced!`);
  };

  const broadcastGroupUpdate = (groupChat, extra = {}) => {
    const actor = userRef.current || {};
    const updatePayload = {
      group_id: groupChat.id,
      name: extra.name !== undefined ? extra.name : groupChat.name,
      bio: extra.bio !== undefined ? extra.bio : groupChat.bio,
      handle: groupChat.handle,
      avatar: groupChat.avatar || null,
      creator_id: groupChat.creatorId || actor.id || null,
      admins: extra.admins || groupChat.admins || (actor.id ? [actor.id] : []),
      members: extra.members || groupChat.members || [],
      exited_member_id: extra.exited_member_id || null,
      system_text: extra.system_text || null,
      event_id: extra.event_id || `m_grp_upd_${Date.now()}`,
    };
    const envelope = `__NEXO_GROUP_UPDATE__:${JSON.stringify(updatePayload)}`;
    const wire = {
      id: `grp_upd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender_id: actor.id,
      sender_name: actor.name,
      sender_username: actor.username,
      content: envelope,
      text: envelope,
      created_at: new Date().toISOString(),
    };
    try {
      nexoDbChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
      realtimeChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
    } catch {}
    if (isValidUUID(actor.id)) {
      const recipientUuids = (updatePayload.members || [])
        .map((m) => m.id)
        .filter((pid) => isValidUUID(pid) && pid !== actor.id);
      recipientUuids.forEach((rid) => {
        supabase
          .from('messages')
          .insert({
            id: `${wire.id}_${rid.slice(0, 6)}`,
            sender_id: actor.id,
            receiver_id: rid,
            content: envelope,
            status: 'sent',
          })
          .then(() => {})
          .catch(() => {});
      });
    }
  };

  const handleUpdateGroup = (groupId, patch) => {
    const target = chatsRef.current.find((c) => c.id === groupId);
    if (!target) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id === groupId
          ? {
              ...c,
              name: patch.name !== undefined ? patch.name : c.name,
              bio: patch.bio !== undefined ? patch.bio : c.bio,
            }
          : c
      )
    );
    broadcastGroupUpdate(target, { name: patch.name, bio: patch.bio });
    showToast('Group info updated');
  };

  const handleAddGroupMembers = (groupId, newMembers = []) => {
    const target = chatsRef.current.find((c) => c.id === groupId);
    if (!target || !Array.isArray(newMembers) || newMembers.length === 0) return;
    const existing = Array.isArray(target.members) ? target.members : [];
    const seen = new Set(existing.map((m) => m.id || normalizeHandle(m.handle || m.username)));
    const added = newMembers.filter((m) => {
      const k = m.id || normalizeHandle(m.handle || m.username);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (added.length === 0) return;

    const mergedMembers = [...existing, ...added];
    const addedNames = added.map((m) => m.name || m.handle || 'Peer').join(', ');
    const sysEventId = `m_grp_add_${Date.now()}`;
    const sysText = `👥 ${userRef.current?.name || 'Admin'} added ${addedNames}`;

    setChats((prev) =>
      prev.map((c) =>
        c.id === groupId
          ? {
              ...c,
              members: mergedMembers,
              lastSeen: `${mergedMembers.length + 1} participants`,
              messages: [
                ...c.messages,
                {
                  id: sysEventId,
                  isSender: true,
                  senderName: 'Group Info',
                  text: sysText,
                  created_at: new Date().toISOString(),
                  time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
                  read: true,
                },
              ],
            }
          : c
      )
    );
    broadcastGroupUpdate(target, {
      members: mergedMembers,
      system_text: sysText,
      event_id: sysEventId,
    });
    showToast(`Added ${addedNames} to ${target.name}`);
  };

  const handleExitGroup = (groupId) => {
    const target = chatsRef.current.find((c) => c.id === groupId);
    if (!target) return;
    const curr = userRef.current || {};
    const remainingMembers = (target.members || []).filter((m) => m.id !== curr.id);
    const sysText = `🚪 ${curr.name || 'A member'} left the group`;
    broadcastGroupUpdate(target, {
      members: remainingMembers,
      exited_member_id: curr.id,
      system_text: sysText,
      event_id: `m_grp_exit_${Date.now()}`,
    });
    setChats((prev) => prev.filter((c) => c.id !== groupId));
    setSelectedContactForDetails(null);
    if (activeChatIdRef.current === groupId) {
      setActiveChatId(null);
      setMobilePane('list');
    }
    showToast(`Left group "${target.name}"`);
  };

  const handleAddYoutubeComment = (chatId, msgId, videoId, commentText) => {
    const cleanText = String(commentText || '').trim();
    if (!chatId || !msgId || !cleanText) return;
    const curr = userRef.current || {};
    const comment = {
      id: `ytc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorName: curr.name || 'Nexo User',
      authorUsername: curr.username || '@peer',
      authorAvatar: curr.avatar || null,
      text: cleanText,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
    };

    setChats((prev) =>
      prev.map((c) =>
        c.id !== chatId
          ? c
          : {
              ...c,
              messages: c.messages.map((m) =>
                m.id !== msgId
                  ? m
                  : { ...m, ytComments: [...(Array.isArray(m.ytComments) ? m.ytComments : []), comment] }
              ),
            }
      )
    );

    const targetChat = chatsRef.current.find((c) => c.id === chatId);
    if (!targetChat || targetChat.isSelfChat || targetChat.isPlacementAlert) return;

    const dmRoomId =
      !targetChat.isGroup && (targetChat.recipientId || targetChat.handle)
        ? getDmRoomId(curr.id || curr.username, targetChat.recipientId || targetChat.handle)
        : null;
    const envelope = `__NEXO_YT_COMMENT__:${JSON.stringify({
      chat_id: chatId,
      dmRoomId,
      msg_id: msgId,
      videoId,
      comment,
    })}`;
    const wire = {
      id: `ytc_evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender_id: curr.id,
      sender_name: curr.name,
      sender_username: curr.username,
      content: envelope,
      text: envelope,
      created_at: new Date().toISOString(),
    };
    try {
      nexoDbChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
      realtimeChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
    } catch {}
    if (isValidUUID(curr.id)) {
      const recipients = targetChat.isGroup
        ? (targetChat.members || []).map((m) => m.id).filter((pid) => isValidUUID(pid) && pid !== curr.id)
        : isValidUUID(targetChat.recipientId)
        ? [targetChat.recipientId]
        : [];
      recipients.forEach((rid) => {
        supabase
          .from('messages')
          .insert({
            id: `${wire.id}_${rid.slice(0, 6)}`,
            sender_id: curr.id,
            receiver_id: rid,
            content: envelope,
            status: 'sent',
          })
          .then(() => {})
          .catch(() => {});
      });
    }
  };

  const handleResetWorkspace = useCallback(() => {
    const freshUser = { ...DEFAULT_STUDENT_PROFILE, id: getOrCreateBrowserUserId(), avatar: null, avatar_url: null };
    setUser(freshUser);
    try {
      localStorage.setItem('nexo_user', JSON.stringify(freshUser));
      localStorage.setItem('nexo_user_profile', JSON.stringify(freshUser));
      localStorage.removeItem('nexo_invite_profile_done');
      localStorage.removeItem('nexo_pinned_chat_ids_v1');
    } catch {}
    nexoAiLastDocRef.current = null;
    setPinnedChatIds([]);
    const freshChats = createCampusWorkspaceChats(freshUser);
    setChats(freshChats);
    setBookmarkedVault(INITIAL_BOOKMARKS);
    setIsSettingsOpen(false);
    setMobilePane('list');
    setActiveChatId(typeof window !== 'undefined' && window.innerWidth >= 768 ? 'chat_placement_cell' : null);
    showToast('Campus Placement workspace reset to defaults.');
  }, []);

  const handleCloseSettings = useCallback(() => setIsSettingsOpen(false), []);
  const handleToggleSettings = useCallback(() => setIsSettingsOpen((prev) => !prev), []);
  const handleOpenConnectedDevices = useCallback(() => setIsConnectedDevicesOpen(true), []);
  const handleTriggerAppLock = useCallback(() => setIsAppLocked(true), []);

  // Send Message to Any Chat (with "__NEXO_IMG__:" image envelope + Web Crypto AES-GCM-256 E2EE + Supabase sync)
  const sendMessageToChat = async (targetChatId, payload) => {
    if (!targetChatId) return;

    const isString = typeof payload === 'string';
    const text = isString ? payload : (payload.text || '');
    const audio_url = !isString ? (payload.audio_url || (payload.mediaType === 'audio' ? (payload.mediaUrl || payload.attachment) : null)) : null;
    const audio_duration = !isString ? (payload.audio_duration || payload.duration || null) : null;
    const rawMediaType = !isString ? (payload.mediaType || null) : null;
    const image = !isString
      ? (payload.image || (rawMediaType === 'image' ? payload.mediaUrl : null) || null)
      : null;
    const is_hd = !isString ? Boolean(payload.is_hd) : false;
    const quote = !isString ? (payload.quote || null) : null;
    const attachment = !isString ? (payload.attachment || payload.fileUrl || payload.url || null) : null;
    const fileUrl = !isString ? (payload.fileUrl || payload.url || payload.attachment || payload.mediaUrl || null) : null;
    const mediaType = !isString ? (rawMediaType || (audio_url ? 'audio' : image ? 'image' : attachment ? 'document' : null)) : null;
    const fileName = !isString ? (payload.fileName || null) : null;
    const fileSize = !isString ? (payload.fileSize || null) : null;
    const fileExt = !isString ? (payload.fileExt || null) : null;
    const mimeType = !isString ? (payload.mimeType || null) : null;
    const rawFile = !isString ? (payload.rawFile || null) : null;
    const poll = !isString ? (payload.poll || null) : null;
    const event = !isString ? (payload.event || null) : null;
    const contactCard = !isString ? (payload.contactCard || null) : null;
    const stickerUrl = !isString ? (payload.stickerUrl || null) : null;
    const youtubeVideo = !isString ? (payload.youtubeVideo || null) : null;
    let locationData = !isString ? (payload.locationData || null) : null;
    if (!locationData && typeof text === 'string' && text.startsWith('__NEXO_LOC__:')) {
      try {
        locationData = JSON.parse(text.slice('__NEXO_LOC__:'.length));
      } catch {}
    }
    const cleanText = locationData ? '' : text;
    const isSticker = !isString ? Boolean(payload.isSticker || stickerUrl) : false;

    const targetChat = chatsRef.current.find((c) => c.id === targetChatId);
    const shouldEncrypt = Boolean(
      targetChat &&
        !targetChat.isSelfChat &&
        !targetChat.isPlacementAlert &&
        targetChatId !== 'bot_nexo_ai' &&
        targetChatId !== 'chat_placement_bot'
    );
    const isUserGroup = Boolean(targetChat && targetChat.isGroup && !isCommunityChannel(targetChat));

    const nowIso = new Date().toISOString();
    const newMsg = {
      id: `m_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      isSender: true,
      senderId: userRef.current?.id || null,
      senderName: userRef.current?.name || 'Nexo Peer',
      senderUsername: userRef.current?.username || '@peer',
      text: cleanText,
      content: cleanText,
      image,
      is_hd,
      quote,
      attachment,
      audio_url,
      audio_duration,
      duration: audio_duration,
      mediaUrl: audio_url || image || attachment || null,
      mediaType,
      mimeType,
      fileName,
      fileSize,
      fileExt,
      poll,
      event,
      locationData,
      contactCard,
      stickerUrl,
      youtubeVideo,
      isSticker,
      isE2EE: shouldEncrypt,
      created_at: nowIso,
      time: new Date(nowIso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
      read: true,
    };

    const msgMs = new Date(nowIso).getTime() || Date.now();
    setChats((prev) =>
      prev.map((c) =>
        c.id === targetChatId
          ? {
              ...c,
              lastMessageTimeMs: Math.max(Number(c.lastMessageTimeMs || 0), msgMs),
              messages: [...c.messages, newMsg],
            }
          : c
      )
    );

    // Client-side E2EE + Structured Image/File/Chunk Envelopes + Deterministic DM / Group Routing
    if (shouldEncrypt && targetChat) {
      try {
        let recipientId = isUserGroup ? null : (targetChat.recipientId || targetChat.id);
        if (!isUserGroup && !isValidUUID(recipientId) && targetChat.handle) {
          try {
            const cleanTarget = normalizeHandle(targetChat.handle);
            const { data } = await supabase
              .from('profiles')
              .select('id')
              .ilike('username', `@${cleanTarget}`)
              .limit(1);
            if (data?.[0]?.id && isValidUUID(data[0].id)) {
              recipientId = data[0].id;
            }
          } catch {}
        }

        const dmRoomId = !isUserGroup
          ? getDmRoomId(userRef.current?.id || userRef.current?.username, recipientId || targetChat.handle)
          : null;
        const senderAvatar = userRef.current?.avatar || userRef.current?.avatar_url || null;
        const groupMeta = isUserGroup
          ? { group_id: targetChat.id, group_name: targetChat.name }
          : {};

        // Multi-part chunking for ANY large HD image or file Base64 Data URL (> 220KB)
        const largeMediaDataUrl =
          (image && String(image).startsWith('data:') && String(image).length > 220000 ? image : null) ||
          (!image && (attachment || audio_url) && String(attachment || audio_url).length > 220000
            ? (attachment || audio_url)
            : null);

        if (largeMediaDataUrl) {
          const totalChunks = Math.ceil(largeMediaDataUrl.length / FILE_CHUNK_SIZE);
          const groupMemberIds = isUserGroup
            ? (targetChat.members || []).map((m) => m.id).filter((pid) => isValidUUID(pid))
            : isValidUUID(recipientId)
            ? [recipientId]
            : [];

          for (let idx = 0; idx < totalChunks; idx++) {
            const chunkSlice = largeMediaDataUrl.slice(idx * FILE_CHUNK_SIZE, (idx + 1) * FILE_CHUNK_SIZE);
            const chunkEnvelope = `__NEXO_CHUNK__:${JSON.stringify({
              fileId: newMsg.id,
              kind: image ? 'image' : mediaType || 'document',
              is_hd: Boolean(is_hd),
              index: idx,
              total: totalChunks,
              name: fileName || (image ? 'Image.jpg' : 'Attachment'),
              size: fileSize || '',
              mime: mimeType || (image ? 'image/jpeg' : 'application/octet-stream'),
              ext: fileExt || (image ? 'JPG' : 'FILE'),
              mediaType: image ? 'image' : mediaType || 'document',
              caption: idx === 0 ? text || '' : '',
              chunk: chunkSlice,
              dmRoomId,
              ...groupMeta,
              sender_id: userRef.current?.id || null,
              sender_name: userRef.current?.name || null,
              sender_username: userRef.current?.username || null,
              sender_avatar: senderAvatar,
              receiver_id: recipientId,
              receiver_username: targetChat.handle || null,
            })}`;

            const chunkWire = {
              id: `${newMsg.id}_c_${idx}`,
              sender_id: userRef.current?.id,
              sender_name: userRef.current?.name,
              sender_username: userRef.current?.username,
              sender_avatar: senderAvatar,
              receiver_id: recipientId,
              receiver_username: targetChat.handle || null,
              dmRoomId,
              ...groupMeta,
              content: chunkEnvelope,
              text: chunkEnvelope,
              status: 'sent',
              created_at: new Date().toISOString(),
            };

            nexoDbChannelRef.current?.send({
              type: 'broadcast',
              event: 'new-message',
              payload: chunkWire,
            });
            realtimeChannelRef.current?.send({
              type: 'broadcast',
              event: 'new-message',
              payload: chunkWire,
            });

            if (isValidUUID(userRef.current?.id)) {
              for (const rid of groupMemberIds) {
                await supabase
                  .from('messages')
                  .insert({
                    id: `${newMsg.id}_c_${idx}_${rid.slice(0, 4)}`,
                    sender_id: userRef.current.id,
                    receiver_id: rid,
                    content: chunkEnvelope,
                    status: 'sent',
                  })
                  .catch(() => {});
              }
            }
          }
          return;
        }

        const peerPubJwk = targetChat.e2eePubJwk || (recipientId ? peerPubKeysRef.current[recipientId] : null) || null;
        const seed = [userRef.current?.id || 'local', recipientId || targetChat.id].sort().join(':');
        const aesKey = await deriveSharedAESKey(myKeysRef.current?.privateJwk, peerPubJwk, seed);
        const encrypted = await encryptMessageText(text || '', aesKey);

        const imgEnvelope = image
          ? `__NEXO_IMG__:${JSON.stringify({
              image_url: image,
              is_hd,
              file_name: fileName || null,
              file_size: fileSize || null,
              caption: text || '',
              dmRoomId,
              ...groupMeta,
              sender_id: userRef.current?.id || null,
              sender_name: userRef.current?.name || null,
              sender_username: userRef.current?.username || null,
              sender_avatar: senderAvatar,
            })}`
          : null;

        const fileEnvelope =
          !image && attachment && String(attachment).startsWith('data:')
            ? `__NEXO_FILE__:${JSON.stringify({
                name: fileName || 'Attachment',
                size: fileSize || '',
                mime: mimeType || 'application/octet-stream',
                ext: fileExt || 'FILE',
                mediaType: mediaType || 'document',
                dataUrl: attachment,
                caption: text || '',
                dmRoomId,
                ...groupMeta,
                sender_id: userRef.current?.id || null,
                sender_name: userRef.current?.name || null,
                sender_username: userRef.current?.username || null,
                sender_avatar: senderAvatar,
              })}`
            : null;

        const e2eeEnvelope =
          imgEnvelope ||
          fileEnvelope ||
          JSON.stringify({
            __e2ee: true,
            alg: 'AES-GCM-256',
            iv: encrypted.iv,
            ciphertext: encrypted.ciphertext,
            text: text || '',
            dmRoomId,
            ...groupMeta,
            sender_name: userRef.current?.name,
            sender_username: userRef.current?.username,
            sender_avatar: senderAvatar,
            audio_url: audio_url || null,
            audio_duration: audio_duration || null,
            is_hd,
            mimeType: mimeType || null,
            fileName: fileName || null,
            fileSize: fileSize || null,
            fileExt: fileExt || null,
            event: event || null,
            locationData: locationData || null,
            youtubeVideo: youtubeVideo || null,
            senderPubJwk: myKeysRef.current?.publicJwk || null,
          });

        const wireLocEnvelope = locationData ? `__NEXO_LOC__:${JSON.stringify(locationData)}` : null;

        const wirePayload = {
          id: newMsg.id,
          sender_id: userRef.current?.id,
          sender_name: userRef.current?.name,
          sender_username: userRef.current?.username,
          sender_avatar: senderAvatar,
          receiver_id: recipientId,
          receiver_name: targetChat.name || null,
          receiver_username: targetChat.handle || null,
          dmRoomId,
          ...groupMeta,
          text: imgEnvelope || fileEnvelope || wireLocEnvelope || cleanText,
          content: wireLocEnvelope || e2eeEnvelope,
          media_url: audio_url || image || attachment || null,
          media_type: mediaType || null,
          mimeType: mimeType || null,
          audio_url: audio_url || null,
          audio_duration: audio_duration || null,
          is_hd,
          fileName: fileName || null,
          fileSize: fileSize || null,
          fileExt: fileExt || null,
          event: event || null,
          locationData: locationData || null,
          youtubeVideo: youtubeVideo || null,
          status: 'sent',
          created_at: newMsg.created_at,
        };

        nexoDbChannelRef.current?.send({
          type: 'broadcast',
          event: 'new-message',
          payload: wirePayload,
        });
        realtimeChannelRef.current?.send({
          type: 'broadcast',
          event: 'new-message',
          payload: wirePayload,
        });

        if (isValidUUID(userRef.current?.id)) {
          if (isUserGroup) {
            const memberUuids = (targetChat.members || [])
              .map((m) => m.id)
              .filter((pid) => isValidUUID(pid));
            for (const rid of memberUuids) {
              await supabase
                .from('messages')
                .insert({
                  id: `${newMsg.id}_${rid.slice(0, 6)}`,
                  sender_id: userRef.current.id,
                  receiver_id: rid,
                  content: e2eeEnvelope,
                  media_url: audio_url || null,
                  media_type: mediaType || null,
                  status: 'sent',
                  created_at: newMsg.created_at,
                })
                .catch(() => {});
            }
          } else if (isValidUUID(recipientId)) {
            await supabase.from('messages').insert({
              id: newMsg.id,
              sender_id: userRef.current.id,
              receiver_id: recipientId,
              content: e2eeEnvelope,
              media_url: audio_url || null,
              media_type: mediaType || null,
              status: 'sent',
              created_at: newMsg.created_at,
            });
          }
        }
      } catch (err) {
        console.warn('E2EE broadcast warning:', err);
      }
    }

    if (targetChatId === 'bot_nexo_ai' && (cleanText.trim() || image || attachment || fileUrl || audio_url || rawFile)) {
      const syncBotMsgToSupabase = (msgObj) => {
        const uid = userRef.current?.id;
        if (!isValidUUID(uid)) return;
        const envelope = `__NEXO_BOT_AI__:${JSON.stringify({
          chat_id: 'bot_nexo_ai',
          id: msgObj.id,
          isSender: Boolean(msgObj.isSender),
          senderName: msgObj.senderName,
          text: msgObj.text || (msgObj.fileName ? `📎 Attached: ${msgObj.fileName}` : ''),
          fileName: msgObj.fileName || null,
          created_at: msgObj.created_at,
        })}`;
        supabase
          .from('messages')
          .insert({
            id: msgObj.id,
            sender_id: uid,
            receiver_id: uid,
            content: envelope,
            status: 'sent',
            created_at: msgObj.created_at,
          })
          .then(() => {})
          .catch(() => {});

        nexoDbChannelRef.current?.send({
          type: 'broadcast',
          event: 'new-message',
          payload: {
            id: msgObj.id,
            sender_id: uid,
            receiver_id: uid,
            content: envelope,
            created_at: msgObj.created_at,
          },
        });
      };

      syncBotMsgToSupabase(newMsg);

      const history = (targetChat?.messages || [])
        .filter((m) => m.id !== 'm_nexo_ai_welcome' && typeof m.text === 'string' && m.text.trim())
        .slice(-10)
        .map((m) => ({
          role: m.isSender ? 'user' : 'model',
          text: m.text,
        }));

      setChats((current) =>
        current.map((c) => (c.id === 'bot_nexo_ai' ? { ...c, typing: true } : c))
      );

      (async () => {
        let replyText = '';
        try {
          let preparedAttachment = null;
          const hasUploadedMedia = Boolean(rawFile || attachment || fileUrl || image || audio_url);
          if (hasUploadedMedia) {
            preparedAttachment = await extractNexoAiAttachment({
              rawFile,
              attachment: attachment || audio_url || null,
              fileUrl: fileUrl || attachment || audio_url || image || null,
              url: fileUrl || attachment || null,
              image,
              mimeType,
              fileName,
              fileExt,
              fileSize,
            });
            if (preparedAttachment) {
              nexoAiLastDocRef.current = preparedAttachment;
            }
          } else if (nexoAiLastDocRef.current) {
            preparedAttachment = nexoAiLastDocRef.current;
          }

          const messageToSend =
            cleanText.trim() ||
            (preparedAttachment
              ? `Analyze ${preparedAttachment.fileName} and explain its contents step by step.`
              : '');

          const res = await fetch('/api/my-bot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: messageToSend,
              history,
              attachment: preparedAttachment,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || `Nexo AI is temporarily busy (HTTP ${res.status}). Please try again.`);
          }
          replyText = (data?.reply || '').trim();
        } catch (err) {
          console.warn('Nexo AI (/api/my-bot) warning:', err);
          replyText = `⚠️ ${err?.message || 'Nexo AI could not respond right now. Please try again in a few seconds.'}`;
        }

        if (!replyText) {
          replyText = 'I received your message, please try asking again!';
        }

        const botReplyIso = new Date().toISOString();
        const botMsg = {
          id: `m_nexo_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          isSender: false,
          senderName: 'Nexo AI (@nexo_ai)',
          text: replyText,
          content: replyText,
          created_at: botReplyIso,
          time: new Date(botReplyIso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
          read: activeChatIdRef.current === 'bot_nexo_ai',
        };

        const botMs = new Date(botReplyIso).getTime() || Date.now();
        setChats((current) =>
          current.map((c) =>
            c.id === 'bot_nexo_ai'
              ? {
                  ...c,
                  typing: false,
                  lastMessageTimeMs: Math.max(Number(c.lastMessageTimeMs || 0), botMs),
                  messages: [...c.messages, botMsg],
                }
              : c
          )
        );
        syncBotMsgToSupabase(botMsg);
      })();
    }

    if (targetChatId === 'chat_placement_bot' && cleanText.trim()) {
      requestDialogflowAI({
        text: cleanText,
        messages: [...(targetChat?.messages || []), newMsg],
      }).then((dfRes) => {
        const botReplyIso = new Date().toISOString();
        const botMsg = {
          id: `m_df_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          isSender: false,
          senderName: 'Placement Bot (@placement_bot)',
          text: dfRes.text,
          dialogflowIntent: {
            intent: dfRes.intent,
            label: dfRes.intentLabel,
            confidencePct: dfRes.confidencePct,
            engine: dfRes.engine,
          },
          quickReplies: dfRes.quickReplies || [],
          created_at: botReplyIso,
          time: new Date(botReplyIso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
          read: activeChatIdRef.current === 'chat_placement_bot',
        };
        const dfMs = new Date(botReplyIso).getTime() || Date.now();
        setChats((current) =>
          current.map((c) =>
            c.id === 'chat_placement_bot'
              ? {
                  ...c,
                  lastMessageTimeMs: Math.max(Number(c.lastMessageTimeMs || 0), dfMs),
                  messages: [...c.messages, botMsg],
                }
              : c
          )
        );
      });
    }

    if (focusMode && targetChat && !targetChat.isSelfChat && !targetChat.isPlacementAlert && targetChat.id !== 'chat_placement_bot' && targetChat.id !== 'bot_nexo_ai') {
      setTimeout(async () => {
        const autoReplyText = await requestAI({
          mode: 'auto_reply',
          messages: [...targetChat.messages, newMsg],
          userStatus: studyStatus,
        });

        const replyMsg = {
          id: `m_reply_${Date.now()}`,
          isSender: false,
          text: `[Study Focus Auto-Reply] ${autoReplyText}`,
          created_at: new Date().toISOString(),
          time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
          read: true,
        };

        setChats((current) =>
          current.map((c) => (c.id === targetChatId ? { ...c, messages: [...c.messages, replyMsg] } : c))
        );
      }, 1200);
    }
  };

  const handleRsvpEvent = (chatId, msgId, choice) => {
    const targetChat = chatsRef.current.find((c) => c.id === chatId);
    const targetMsg = targetChat?.messages?.find((m) => m.id === msgId);
    if (!targetChat || !targetMsg?.event) return;

    const actorId = userRef.current?.id || userRef.current?.username || 'me';
    const prevRsvp = targetMsg.event.rsvp || { going: [], maybe: [], decline: [] };
    const nextRsvp = {
      going: (prevRsvp.going || []).filter((id) => id !== actorId),
      maybe: (prevRsvp.maybe || []).filter((id) => id !== actorId),
      decline: (prevRsvp.decline || []).filter((id) => id !== actorId),
    };
    if (nextRsvp[choice]) nextRsvp[choice].push(actorId);

    setChats((prev) =>
      prev.map((c) =>
        c.id !== chatId
          ? c
          : {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, event: { ...m.event, rsvp: nextRsvp } } : m
              ),
            }
      )
    );

    if (targetChat.isSelfChat || targetChat.isPlacementAlert) return;
    const envelope = `__NEXO_EVENT_RSVP__:${JSON.stringify({ msg_id: msgId, rsvp: nextRsvp })}`;
    const wire = {
      id: `rsvp_${Date.now()}`,
      sender_id: userRef.current?.id,
      content: envelope,
      text: envelope,
      created_at: new Date().toISOString(),
    };
    try {
      nexoDbChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
      realtimeChannelRef.current?.send({ type: 'broadcast', event: 'new-message', payload: wire });
    } catch {}
    showToast(`RSVP updated: ${choice.toUpperCase()}`);
  };

  const handleSendMessage = async (payload) => {
    if (!activeChatId) return;
    await sendMessageToChat(activeChatId, payload);
  };

  const handleSelectChat = (id) => {
    setActiveChatId(id);
    setMobilePane('chat');
    requestNotificationPermission();
    setIncomingToastBanner((curr) => (curr?.chatId === id ? null : curr));
    setChats((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, unreadCount: 0, messages: c.messages.map((m) => ({ ...m, read: true })) }
          : c
      )
    );
    const currentUserId = userRef.current?.id;
    const selectedChat = chatsRef.current.find((c) => c.id === id);
    const peerId = selectedChat?.recipientId || id;
    if (isValidUUID(currentUserId) && isValidUUID(peerId)) {
      supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${currentUserId})`)
        .order('created_at', { ascending: true })
        .limit(100)
        .then(({ data }) => {
          if (Array.isArray(data) && data.length > 0) {
            data.forEach((row) => handleIncomingMessageRecord(row, { isHistorical: true }));
          }
        })
        .catch(() => {});
    }
  };

  // App Lock Passcode Screen (when manually locked via Settings)
  if (isAppLocked) {
    const savedPin = localStorage.getItem('nexo_app_lock_pin') || '1234';
    return <AppLockScreen correctPin={savedPin} onUnlock={() => setIsAppLocked(false)} />;
  }

  return (
    <div className="flex h-[100dvh] w-full max-w-full overflow-x-hidden overflow-y-hidden bg-white dark:bg-[#0b141a] text-[#111b21] dark:text-[#e9edef] font-sans pb-[env(safe-area-inset-bottom)]">
      {/* 1. Desktop Navigation Rail (>= 768px) */}
      <div className="hidden md:flex h-full flex-shrink-0">
        <NavigationRail
          activeTab={activeNavTab}
          setActiveTab={(tab) => {
            setActiveNavTab(tab);
            setIsSettingsOpen(false);
          }}
          unreadTotal={totalUnreadCount}
          user={user}
          onOpenSettings={handleToggleSettings}
          isSettingsOpen={isSettingsOpen}
        />
      </div>

      {/* 2. Main Workspace Layout */}
      {isSettingsOpen ? (
        <div className="flex-1 w-full max-w-full h-[100dvh] flex overflow-x-hidden">
          <div className="w-full max-w-full md:w-[380px] lg:w-[410px] h-full flex-shrink-0 overflow-x-hidden">
            <SettingsDrawer
              user={user}
              chats={chats}
              trustedSenderIds={trustedSenderIds}
              blockedSenderIds={blockedSenderIds}
              activeTab={activeNavTab}
              activeChatId={activeChatId}
              activeChatName={activeChat?.name || ''}
              draftText={draftText}
              onUpdateUser={handleUpdateUser}
              onClose={handleCloseSettings}
              onLogout={handleResetWorkspace}
              onOpenConnectedDevices={handleOpenConnectedDevices}
              onTriggerAppLock={handleTriggerAppLock}
              bubbleAccent={bubbleAccent}
              chatWallpaper={chatWallpaper}
              onChangeTheme={handleChangeTheme}
              themeMode={themeMode}
              onChangeThemeMode={handleChangeThemeMode}
            />
          </div>
          <div className="hidden md:flex flex-1 h-full items-center justify-center bg-white dark:bg-[#0b141a] p-8 text-center text-[#8696a0]">
            <p className="text-[14.5px]">
              Customize chat themes, wallpapers, connected devices, and your B.Tech CSE profile.
            </p>
          </div>
        </div>
      ) : activeNavTab === 'hub' ? (
        <MobileHubView
          user={user}
          chats={chats}
          onSendMessageToChat={sendMessageToChat}
          onSaveToVault={handleSaveSummaryToVault}
          onShowToast={showToast}
          onStartCall={(callData) => setActiveCall(callData)}
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
          initialSubTab={hubSubTab}
          workspaceInitialTab={workspaceInitialTab}
        />
      ) : activeNavTab === 'communities' ? (
        <CommunitiesView
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
          onSelectCommunityGroup={(groupName) => {
            handleStartChatWith({
              name: groupName,
              handle: `@${groupName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
              bio: 'JECRC B.Tech CSE Collaboration Channel',
              isGroup: true,
            });
          }}
        />
      ) : activeNavTab === 'calls' ? (
        <CallsView
          user={user}
          onStartCall={(callData) => setActiveCall(callData)}
          onOpenMeetAndMoM={() => openHubTab('workspace', 'meet')}
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
        />
      ) : activeNavTab === 'workspace' ? (
        <WorkspaceHubView
          user={user}
          chats={chats}
          onSendMessageToChat={sendMessageToChat}
          onSaveToVault={handleSaveSummaryToVault}
          onShowToast={showToast}
          onStartCall={(callData) => setActiveCall(callData)}
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
          initialTab={workspaceInitialTab}
        />
      ) : activeNavTab === 'prep' ? (
        <EdTechPrepView
          chats={chats}
          onSendMessageToChat={sendMessageToChat}
          onSaveToVault={handleSaveSummaryToVault}
          onShowToast={showToast}
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
        />
      ) : activeNavTab === 'youtube' ? (
        <YouTubeHubView
          chats={chats}
          onSendMessageToChat={sendMessageToChat}
          onSaveToVault={handleSaveSummaryToVault}
          onShowToast={showToast}
          onBackToChats={() => {
            setActiveNavTab('chats');
            setMobilePane('list');
          }}
        />
      ) : (
        <div className="flex-1 h-full flex overflow-hidden relative">
          {/* Chat List Pane (Strict Single-Pane on Mobile < 768px) */}
          <div className={`w-full md:w-[360px] lg:w-[390px] h-full flex-shrink-0 ${
            mobilePane === 'chat' ? 'hidden md:flex' : 'flex'
          }`}>
            <Sidebar
              user={user}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              folders={INITIAL_FOLDERS}
              activeFolder={activeFolder}
              setActiveFolder={setActiveFolder}
              chats={filteredChats}
              archivedChats={archivedChats}
              activeChatId={activeChatId}
              onSelectChat={handleSelectChat}
              onNewChat={() => setIsNewChatOpen(true)}
              onNewGroup={() => setIsNewGroupOpen(true)}
              onArchiveChat={handleArchiveChat}
              onUnarchiveChat={handleUnarchiveChat}
              onPinChat={handlePinChat}
              onDeleteChat={handleDeleteChat}
              onShowContactDetails={(contact) => setSelectedContactForDetails(contact)}
              focusMode={focusMode}
              setFocusMode={setFocusMode}
              studyStatus={studyStatus}
              setStudyStatus={setStudyStatus}
              scheduledCount={scheduledQueue.length}
              onOpenScheduledQueue={() => setIsScheduledQueueOpen(true)}
              onOpenConnectedDevices={() => setIsConnectedDevicesOpen(true)}
              onOpenStarredMessages={() => setIsStarredOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onNewCommunity={() => setActiveNavTab('communities')}
              onNewUpdates={() => openHubTab('workspace')}
              onOpenWorkspace={() => openHubTab('workspace')}
              onOpenPrep={() => openHubTab('prep')}
              onOpenYouTube={() => openHubTab('youtube')}
              onQuickCameraCapture={(dataUrl) => {
                const target = activeChatId || 'self_vault';
                sendMessageToChat(target, {
                  image: dataUrl,
                  text: '📷 Camera Capture',
                  mediaType: 'image',
                });
                setActiveChatId(target);
              }}
              onReadAll={handleReadAll}
              onAcceptRequest={handleAcceptRequest}
              onDeclineRequest={handleDeclineRequest}
              onAskPlacementBot={(promptText) => {
                setActiveNavTab('chats');
                setActiveChatId('chat_placement_bot');
                setMobilePane('chat');
                if (promptText) sendMessageToChat('chat_placement_bot', { text: promptText });
              }}
            />
          </div>

          {/* WhatsApp-Style Large Mobile "New Chat" Floating Action Button */}
          {mobilePane !== 'chat' && (
            <button
              type="button"
              onClick={() => setIsNewChatOpen(true)}
              title="New Chat / Invite Friend"
              aria-label="New Chat"
              className="md:hidden fixed bottom-24 right-4 z-30 w-14 h-14 rounded-2xl bg-[#1DAA61] hover:bg-[#199656] text-white shadow-xl flex items-center justify-center cursor-pointer active:scale-95 transition-all"
            >
              <MessageSquarePlus className="w-7 h-7" />
            </button>
          )}

          {/* Active Chat Window (Full 100dvh Single-Pane on Mobile) */}
          <div className={`flex-1 h-[100dvh] overflow-x-hidden min-w-0 ${mobilePane !== 'chat' ? 'hidden md:flex' : 'flex w-full'}`}>
            <ChatWindow
              chat={activeChat}
              onSendMessage={handleSendMessage}
              onEditMessage={handleEditMessage}
              onOpenSummarize={() => setShowSummarizeModal(true)}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              focusMode={focusMode}
              onStartCall={(callData) => setActiveCall(callData)}
              onShowContactDetails={(contact) => setSelectedContactForDetails(contact)}
              onNewChat={() => setIsNewChatOpen(true)}
              onScheduleMessage={handleScheduleMessage}
              onBackToList={() => {
                setMobilePane('list');
                setActiveChatId(null);
              }}
              onPromptDeleteMessage={(msg, cId) => setDeletePrompt({ msg, chatId: cId })}
              onToggleStarMessage={handleToggleStarMessage}
              chatWallpaper={chatWallpaper}
              myPublicJwk={myKeys?.publicJwk || null}
              onOpenMeetAndMoM={() => openHubTab('workspace', 'meet')}
              onClearBotMemory={handleClearBotMemory}
              trustedSenderIds={trustedSenderIds}
              blockedSenderIds={blockedSenderIds}
              onTrustSender={handleTrustSender}
              onBlockSender={handleBlockSender}
              onReportScam={handleReportScam}
              onAddYoutubeComment={handleAddYoutubeComment}
              onRsvpEvent={handleRsvpEvent}
              allChats={chats}
              currentUser={user}
              onQuickActionNavigate={(action) => {
                if (action === 'open_meet') openHubTab('workspace', 'meet');
                else if (action === 'open_prep') openHubTab('prep');
              }}
            />
          </div>

          {/* Chat Info & Group Info Drawer */}
          {selectedContactForDetails && (
            <ContactDetailsDrawer
              contact={chats.find((c) => c.id === selectedContactForDetails.id) || selectedContactForDetails}
              currentUser={user}
              allChats={chats}
              onClose={() => setSelectedContactForDetails(null)}
              onClearChat={handleClearChat}
              onDeleteChat={handleDeleteChat}
              onUpdateGroup={handleUpdateGroup}
              onAddGroupMembers={handleAddGroupMembers}
              onExitGroup={handleExitGroup}
              onOpenSettings={() => {
                setSelectedContactForDetails(null);
                setIsSettingsOpen(true);
              }}
            />
          )}
        </div>
      )}

      {/* 3. Mobile Bottom Navigation Bar */}
      {mobilePane !== 'chat' && !isSettingsOpen && (
        <MobileNavBar
          activeTab={activeNavTab}
          setActiveTab={(tab) => {
            setActiveNavTab(tab);
            setMobilePane('list');
            setIsSettingsOpen(false);
          }}
          unreadTotal={totalUnreadCount}
        />
      )}

      {/* 4. Modals */}
      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onStartChat={handleStartChatWith}
        onOpenNewGroup={() => setIsNewGroupOpen(true)}
        currentUser={user}
      />

      <NewGroupModal
        isOpen={isNewGroupOpen}
        onClose={() => setIsNewGroupOpen(false)}
        currentUser={user}
        chats={chats}
        onCreateGroup={handleCreateGroup}
      />

      <ScheduledQueueModal
        isOpen={isScheduledQueueOpen}
        onClose={() => setIsScheduledQueueOpen(false)}
        queue={scheduledQueue}
        onCancelScheduled={handleCancelScheduled}
        onSendNow={handleSendNowScheduled}
      />

      <StarredMessagesModal
        isOpen={isStarredOpen}
        onClose={() => setIsStarredOpen(false)}
        starredMessages={bookmarkedVault}
        onUnstarMessage={(cId, mId) => handleToggleStarMessage(cId, mId)}
        onUpdateBookmarkCategory={handleUpdateBookmarkCategory}
        onSelectChat={(cId) => {
          setActiveChatId(cId);
          setActiveNavTab('chats');
        }}
        onShowToast={showToast}
      />

      {isConnectedDevicesOpen && (
        <ErrorBoundary compact title="Connected Devices" onReset={() => setIsConnectedDevicesOpen(false)}>
          <ConnectedDevicesModal
            isOpen={isConnectedDevicesOpen}
            onClose={() => setIsConnectedDevicesOpen(false)}
            user={user}
            chats={chats}
            trustedSenderIds={trustedSenderIds}
            blockedSenderIds={blockedSenderIds}
            activeTab={activeNavTab}
            activeChatId={activeChatId}
            activeChatName={activeChat?.name || ''}
            draftText={draftText}
          />
        </ErrorBoundary>
      )}

      <DeleteMessageModal
        isOpen={Boolean(deletePrompt)}
        message={deletePrompt?.msg}
        onClose={() => setDeletePrompt(null)}
        onDeleteForEveryone={handleDeleteForEveryone}
        onDeleteForMe={handleDeleteForMe}
      />

      {incomingCall && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-6 bg-[#111315]/95 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-sm bg-[#1E2228] rounded-3xl p-8 shadow-2xl border border-white/10 flex flex-col items-center text-center">
            <div className="relative mb-5">
              <AvatarIcon
                size="2xl"
                name={incomingCall.caller?.name || incomingCall.caller_name || 'Peer'}
                avatar={incomingCall.caller?.avatar || incomingCall.caller_avatar || null}
              />
              <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#28A745] rounded-full ring-2 ring-[#1E2228] animate-ping" />
            </div>
            <h3 className="text-[22px] font-bold text-white">
              {incomingCall.caller?.name || incomingCall.caller_name || 'Nexo Peer'}
            </h3>
            <p className="text-[13.5px] text-[#28A745] font-semibold mt-0.5">
              {incomingCall.caller?.username || incomingCall.caller_username || '@peer'}
            </p>
            <p className="text-[14px] text-slate-300 mt-2 font-medium">
              {(incomingCall.callType || incomingCall.call_type || incomingCall.type) === 'video' ? 'Incoming Video Call' : 'Incoming Voice Call'}
            </p>
            <div className="flex items-center gap-10 mt-8">
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const cid = incomingCall.call_id || incomingCall.callId;
                    const callerTargetId = incomingCall.caller?.id || incomingCall.caller_id || null;
                    sendDualCallSignal(
                      'call-ended',
                      { signalType: 'call-ended', callId: cid, call_id: cid, senderId: user?.id },
                      { persistToDb: true, targetUuid: callerTargetId }
                    );
                    setIncomingCall(null);
                  }}
                  className="w-16 h-16 rounded-full bg-[#E5252B] hover:bg-[#C81E24] text-white flex items-center justify-center shadow-lg shadow-red-600/30 cursor-pointer active:scale-95 transition-transform"
                  title="Decline"
                  aria-label="Decline"
                >
                  <EndCallIcon />
                </button>
                <span className="text-[12px] font-semibold text-slate-300">Decline</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleAcceptIncomingCall}
                  className="w-16 h-16 rounded-full bg-[#28A745] hover:bg-[#218838] text-white flex items-center justify-center shadow-lg shadow-green-600/30 animate-pulse cursor-pointer active:scale-95 transition-transform"
                  title="Accept"
                  aria-label="Accept"
                >
                  <AcceptCallIcon />
                </button>
                <span className="text-[12px] font-semibold text-slate-300">Accept</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeCall && (
        <CallModal
          call={activeCall}
          currentUser={user}
          onEndCall={handleEndCallWithSummary}
          onSaveCallRecording={handleSaveCallRecording}
          onSendCallSignal={sendDualCallSignal}
        />
      )}

      {/* Join Nexo Chat Onboarding Modal (when opening friend's ?connect= invite link) */}
      {joinInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cleanName = joinNameDraft.trim();
              const cleanRawHandle = joinUsernameDraft.trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '_');
              if (!cleanName || !cleanRawHandle) return;
              const cleanHandle = `@${cleanRawHandle}`;
              const uniqueId = getOrCreateBrowserUserId();
              const nextUser = {
                ...userRef.current,
                id: uniqueId,
                name: cleanName,
                username: cleanHandle,
                avatar: joinAvatarDraft || null,
                avatar_url: joinAvatarDraft || null,
              };
              try {
                localStorage.setItem('nexo_user', JSON.stringify(nextUser));
                localStorage.setItem('nexo_user_profile', JSON.stringify(nextUser));
                localStorage.setItem('nexo_invite_profile_done', '1');
              } catch {}
              handleUpdateUser(nextUser);

              try {
                await supabase.from('profiles').upsert({
                  id: uniqueId,
                  username: cleanHandle,
                  full_name: cleanName,
                  avatar_url: joinAvatarDraft || '',
                  mood: nextUser.bio || 'Nexo E2EE Peer',
                  focus_reply: JSON.stringify({ e2eePubJwk: myKeysRef.current?.publicJwk || null }),
                  updated_at: new Date().toISOString(),
                });
              } catch {}

              const inviter = joinInviteModal.inviterContact;
              nexoDbChannelRef.current?.send({
                type: 'broadcast',
                event: 'peer-connect',
                payload: {
                  peerId: uniqueId,
                  peerName: cleanName,
                  peerHandle: cleanHandle,
                  peerAvatar: joinAvatarDraft || null,
                  publicJwk: myKeysRef.current?.publicJwk || null,
                  inviterHandle: inviter.handle,
                  targetUserId: inviter.recipientId,
                },
              });

              setJoinInviteModal(null);
              handleStartChatWith(inviter);
              showToast(`Joined as ${cleanName} (${cleanHandle})`);
            }}
            className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-[#222e35] space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AvatarIcon size="md" name={joinNameDraft || 'Peer'} avatar={joinAvatarDraft} />
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                    Join Nexo Chat
                  </h3>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] truncate">
                    Connect with {joinInviteModal.inviterContact?.name} ({joinInviteModal.inviterContact?.handle})
                  </p>
                </div>
              </div>
            </div>

            <Suspense fallback={<div className="p-4 text-center text-xs text-[#8696a0]">Loading avatars...</div>}>
              <AvatarStudio
                compact
                selectedAvatar={joinAvatarDraft}
                onSelectAvatar={(dataUrl) => setJoinAvatarDraft(dataUrl)}
              />
            </Suspense>

            <div className="space-y-3">
              <div>
                <label className="text-[11.5px] font-semibold text-[#54656f] dark:text-[#8696a0] uppercase tracking-wider block mb-1">
                  Your Display Name
                </label>
                <input
                  type="text"
                  required
                  value={joinNameDraft}
                  onChange={(e) => setJoinNameDraft(e.target.value)}
                  placeholder="e.g., Rahul Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[14px] text-[#111b21] dark:text-[#e9edef] border border-transparent focus:border-[#00a884] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11.5px] font-semibold text-[#54656f] dark:text-[#8696a0] uppercase tracking-wider block mb-1">
                  Your @username
                </label>
                <input
                  type="text"
                  required
                  value={joinUsernameDraft}
                  onChange={(e) => setJoinUsernameDraft(e.target.value)}
                  placeholder="e.g., rahul_cse"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[14px] text-[#111b21] dark:text-[#e9edef] border border-transparent focus:border-[#00a884] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold text-[14px] shadow-md transition-colors cursor-pointer"
            >
              Start Encrypted Chat
            </button>
          </form>
        </div>
      )}

      {/* Top-Right Clickable In-App Incoming Message Toast Banner */}
      {incomingToastBanner && (
        <button
          type="button"
          onClick={() => {
            handleSelectChat(incomingToastBanner.chatId);
            setActiveNavTab('chats');
            setIncomingToastBanner(null);
          }}
          className="fixed top-4 right-4 z-50 max-w-xs sm:max-w-sm bg-white dark:bg-[#202c33] border border-[#00a884]/40 rounded-2xl p-3.5 shadow-2xl flex items-start gap-3 text-left animate-fadeIn cursor-pointer hover:border-[#00a884] transition-all"
        >
          <div className="w-9 h-9 rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center flex-shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                {incomingToastBanner.senderName}
              </span>
              {incomingToastBanner.senderHandle && (
                <span className="text-[11px] text-[#00a884] font-medium flex-shrink-0">
                  {incomingToastBanner.senderHandle}
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#54656f] dark:text-[#aebac1] line-clamp-2 mt-0.5">
              {incomingToastBanner.text}
            </p>
          </div>
        </button>
      )}

      {showSummarizeModal && activeChat && (
        <SummarizeModal
          chat={activeChat}
          onClose={() => setShowSummarizeModal(false)}
          onSaveToVault={handleSaveSummaryToVault}
        />
      )}

      {loggedOutFromPrimary && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-rose-600 text-white shadow-2xl flex items-center gap-3 animate-fadeIn">
          <div className="text-[13.5px]">
            <span className="font-bold block">Logged out from primary device</span>
            <span>This linked browser session was revoked from Connected Devices.</span>
          </div>
          <button onClick={() => setLoggedOutFromPrimary(false)} className="p-1 hover:bg-white/20 rounded-lg cursor-pointer ml-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {appToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#111b21] dark:bg-white text-white dark:text-[#111b21] text-[13px] font-medium shadow-2xl animate-fadeIn flex items-center gap-2 border border-white/10 dark:border-black/10 pointer-events-none">
          <span>{appToast}</span>
        </div>
      )}
    </div>
  );
}
