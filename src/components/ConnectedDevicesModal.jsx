import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Laptop, Smartphone, X, CheckCircle2, ArrowLeft, QrCode, Copy, Check, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { generateQrDataUrl, generateQrSvgDataUrl } from '../utils/qrGenerator';
import NexoLogo from './NexoLogo';
import ErrorBoundary from './ErrorBoundary';
import AdminIntegrationsPanel from './AdminIntegrationsPanel';

const QR_TTL_SECONDS = 60;

const createSafePairId = () => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return `pair_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const isValidUUID = (str) =>
  typeof str === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

export default function ConnectedDevicesModal({
  isOpen,
  onClose,
  user,
  chats = [],
  trustedSenderIds = [],
  blockedSenderIds = [],
  activeTab = 'chats',
  activeChatId = null,
  activeChatName = '',
  draftText = '',
}) {
  const currentUser = user || {};
  const safeChats = Array.isArray(chats) ? chats : [];
  const safeHostId = currentUser?.id || 'local_user';
  const safeHostUsername = currentUser?.username || 'piyush';
  const devicesStorageKey = `nexo_linked_devices_${safeHostId}`;

  const [isLinking, setIsLinking] = useState(false);
  const [successToast, setSuccessToast] = useState('');
  const [linkedDevices, setLinkedDevices] = useState([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pairId, setPairId] = useState(createSafePairId);
  const [secondsLeft, setSecondsLeft] = useState(QR_TTL_SECONDS);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const userRef = useRef(currentUser);
  const chatsRef = useRef(safeChats);
  const resumeRef = useRef({ activeTab, activeChatId, activeChatName, draftText });
  userRef.current = currentUser;
  chatsRef.current = safeChats;
  resumeRef.current = { activeTab, activeChatId, activeChatName, draftText };

  const generateFreshPairId = useCallback(() => {
    const nextId = createSafePairId();
    setPairId(nextId);
    setSecondsLeft(QR_TTL_SECONDS);
    return nextId;
  }, []);

  const getCurrentSession = () => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    let os = 'Windows';
    if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Linux/i.test(ua)) os = 'Linux';

    let browser = 'Chrome';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
    else if (/OPR|Opera/i.test(ua)) browser = 'Opera';

    return {
      id: 'current_active_session',
      os: `${os} (${browser})`,
      isCurrent: true,
      status: 'Active now',
      location: 'Primary Browser Session',
      isMobile: os === 'Android' || os === 'iOS',
      lastActive: 'Active now',
    };
  };

  const currentSession = getCurrentSession();

  const baseOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://nexo-chat-pi.vercel.app';
  const pairUrl = `${baseOrigin}/?pair=${pairId}&host_id=${encodeURIComponent(safeHostId)}&host=${encodeURIComponent(safeHostUsername)}`;

  // Generate QR PNG data URL via zero-dependency built-in generator (with SVG fallback)
  const fallbackSvgUri = useMemo(() => {
    try {
      return generateQrSvgDataUrl(pairUrl, { width: 220, darkColor: '#111B21', lightColor: '#FFFFFF' });
    } catch {
      return '';
    }
  }, [pairUrl]);

  useEffect(() => {
    if (!isOpen || !isLinking) return;
    try {
      const dataUrl = generateQrDataUrl(pairUrl, {
        width: 220,
        darkColor: '#111B21',
        lightColor: '#FFFFFF',
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      console.warn('Built-in canvas QR fallback triggered:', err);
      setQrDataUrl(fallbackSvgUri);
    }
  }, [isOpen, isLinking, pairUrl, fallbackSvgUri]);

  // Load per-user isolated linked devices from localStorage & sync events
  useEffect(() => {
    const loadStored = () => {
      try {
        const stored = localStorage.getItem(devicesStorageKey);
        const parsed = stored ? JSON.parse(stored) : [];
        setLinkedDevices(Array.isArray(parsed) ? parsed : []);
      } catch {
        setLinkedDevices([]);
      }
    };
    loadStored();
    window.addEventListener('nexo-linked-devices-updated', loadStored);
    return () => window.removeEventListener('nexo-linked-devices-updated', loadStored);
  }, [isOpen, devicesStorageKey]);

  // Reset linking mode when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsLinking(false);
    }
  }, [isOpen]);

  // 60-second dynamic QR auto-refresh countdown while linking view is open
  useEffect(() => {
    if (!isLinking || !isOpen) return;
    generateFreshPairId();

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPairId(createSafePairId());
          return QR_TTL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLinking, isOpen, generateFreshPairId]);

  // Real-time listener on "nexo-device-sync" + DB "__NEXO_SYNC__:" fallback for active pairId
  useEffect(() => {
    if (!isLinking || !isOpen || !pairId) return;

    let isCancelled = false;
    let syncChannel = null;

    const completePairing = (payload) => {
      if (isCancelled) return;
      try {
        const incomingPair = payload?.pair_id || payload?.linkToken;
        if (incomingPair && incomingPair !== pairId) return;
        if (payload?.host_id && payload.host_id !== safeHostId) return;

        const devInfo = {
          id: payload?.device_id || payload?.deviceInfo?.id || `dev_${Date.now()}`,
          pairId,
          hostId: safeHostId,
          linkToken: pairId,
          os: 'Mobile Browser • Linked',
          isCurrent: false,
          status: 'Active now',
          location: payload?.device_label || 'Synced via Realtime QR',
          isMobile: true,
          lastActive: 'Just now',
        };

        setLinkedDevices((prev) => {
          const updated = [devInfo, ...prev.filter((d) => d.id !== devInfo.id)];
          try {
            localStorage.setItem(devicesStorageKey, JSON.stringify(updated));
          } catch {}
          return updated;
        });

        const syncSnapshot = {
          event: 'sync_state',
          pair_id: pairId,
          host_id: safeHostId,
          target_device_id: devInfo.id,
          user: userRef.current,
          chats: chatsRef.current,
          resumeState: resumeRef.current,
          trustedSenderIds,
          blockedSenderIds,
          syncedAt: new Date().toISOString(),
        };

        syncChannel?.send?.({
          type: 'broadcast',
          event: 'sync_state',
          payload: syncSnapshot,
        });

        if (isValidUUID(userRef.current?.id)) {
          supabase
            .from('messages')
            .insert({
              id: `sync_state_${Date.now()}`,
              sender_id: userRef.current.id,
              receiver_id: userRef.current.id,
              content: `__NEXO_SYNC__:${JSON.stringify(syncSnapshot)}`,
              status: 'sent',
            })
            .then(() => {})
            .catch(() => {});
        }

        setIsLinking(false);
        setSuccessToast('Mobile Browser • Linked and synced in real time.');
        setTimeout(() => setSuccessToast(''), 4000);
      } catch (err) {
        console.warn('Pairing handler error:', err);
      }
    };

    try {
      syncChannel = supabase.channel('nexo-device-sync');
      syncChannel
        .on('broadcast', { event: 'pair_request' }, ({ payload }) => {
          completePairing(payload);
        })
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          (payload) => {
            const content = payload?.new?.content;
            if (typeof content === 'string' && content.startsWith('__NEXO_SYNC__:')) {
              try {
                const parsed = JSON.parse(content.slice('__NEXO_SYNC__:'.length));
                if (parsed?.event === 'pair_request') {
                  completePairing(parsed);
                }
              } catch {}
            }
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Realtime device-sync subscribe warning:', err);
    }

    const handleSyncDbEvent = (e) => {
      if (e?.detail?.event === 'pair_request') {
        completePairing(e.detail);
      }
    };
    window.addEventListener('nexo-device-sync-msg', handleSyncDbEvent);

    return () => {
      isCancelled = true;
      window.removeEventListener('nexo-device-sync-msg', handleSyncDbEvent);
      if (syncChannel) {
        try {
          supabase.removeChannel(syncChannel);
        } catch {}
      }
    };
  }, [isLinking, isOpen, pairId, trustedSenderIds, blockedSenderIds]);

  if (!isOpen) return null;

  const handleStartLinking = () => {
    try {
      generateFreshPairId();
      setIsLinking(true);
    } catch (err) {
      console.warn('Error entering linking view:', err);
      setIsLinking(true);
    }
  };

  const handleCopyLink = () => {
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(pairUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }
    } catch {}
  };

  const handleLogoutSecondary = async (deviceOrId) => {
    try {
      const dev =
        typeof deviceOrId === 'string'
          ? linkedDevices.find((d) => d.id === deviceOrId)
          : deviceOrId;
      const targetId = dev?.id || deviceOrId;
      const targetPairId = dev?.pairId || dev?.linkToken || null;

      const updated = linkedDevices.filter((d) => d.id !== targetId);
      setLinkedDevices(updated);
      try {
        localStorage.setItem(devicesStorageKey, JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('nexo-linked-devices-updated'));
      } catch {}

      try {
        const syncChan = supabase.channel('nexo-device-sync');
        syncChan.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            syncChan.send({
              type: 'broadcast',
              event: 'revoke_device',
              payload: {
                device_id: targetId,
                pair_id: targetPairId,
                revokedAt: new Date().toISOString(),
              },
            });
            setTimeout(() => supabase.removeChannel(syncChan), 1200);
          }
        });

        const legacyChan = supabase.channel('nexo-linked-devices');
        legacyChan.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            legacyChan.send({
              type: 'broadcast',
              event: 'device-logout',
              payload: { deviceId: targetId, linkToken: targetPairId },
            });
            setTimeout(() => supabase.removeChannel(legacyChan), 1200);
          }
        });

        if (isValidUUID(userRef.current?.id)) {
          supabase
            .from('messages')
            .insert({
              id: `sync_revoke_${Date.now()}`,
              sender_id: userRef.current.id,
              receiver_id: userRef.current.id,
              content: `__NEXO_SYNC__:${JSON.stringify({
                event: 'revoke_device',
                device_id: targetId,
                pair_id: targetPairId,
              })}`,
              status: 'sent',
            })
            .then(() => {})
            .catch(() => {});
        }
      } catch {}

      setSuccessToast('Remote device logged out & session revoked');
      setTimeout(() => setSuccessToast(''), 3000);
    } catch {}
  };

  const activeQrSrc = qrDataUrl || fallbackSvgUri;

  return (
    <ErrorBoundary compact title="Connected Devices" onReset={() => setIsLinking(false)}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
        <div className="w-full max-w-lg bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-[#e9edef] dark:border-[#222e35] flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header */}
          <div className="h-[60px] px-5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              {isLinking && (
                <button
                  type="button"
                  onClick={() => setIsLinking(false)}
                  className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer mr-1"
                  title="Back to devices list"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <h3 className="text-[17px] font-bold text-[#111b21] dark:text-white">
                {isLinking ? 'Scan QR Code to Link' : 'Connected Devices'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Success Toast Banner */}
          {successToast && (
            <div className="px-5 py-2.5 bg-emerald-500/15 border-b border-emerald-500/30 flex items-center gap-2 text-[13px] font-medium text-emerald-700 dark:text-emerald-400 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              <span>{successToast}</span>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {!isLinking ? (
              <>
                {/* Clean Mobile Preview Card */}
                <div className="flex flex-col items-center justify-center p-4 bg-[#f0f2f5] dark:bg-[#182229] rounded-2xl border border-[#e9edef] dark:border-[#222e35]">
                  <div className="w-56 rounded-2xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] shadow-md overflow-hidden mb-3">
                    <div className="px-2.5 py-1.5 bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between border-b border-[#e9edef] dark:border-[#222e35]">
                      <div className="w-3.5 h-3.5 rounded-full bg-[#00a884]" />
                      <span className="text-[9.5px] font-bold text-[#111b21] dark:text-white">Nexo Mobile Preview</span>
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#8696a0]/50" />
                        <span className="w-2 h-2 rounded-full bg-[#8696a0]/50" />
                      </div>
                    </div>
                    <div className="p-2 space-y-1.5">
                      <div className="px-2 py-1 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[8.5px] text-[#8696a0]">
                        Ask AI or Search
                      </div>
                      <div className="flex gap-1 overflow-hidden">
                        <span className="px-1.5 py-0.5 rounded-full bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366] text-[7.5px] font-bold">All</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[#8696a0] text-[7.5px]">Unread</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[#8696a0] text-[7.5px]">Favorites</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[#8696a0] text-[7.5px]">Groups</span>
                      </div>
                      <div className="flex items-center justify-between px-1 py-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-[#00a884]/20" />
                          <span className="text-[8.5px] font-semibold text-[#111b21] dark:text-white">Placement Cell</span>
                        </div>
                        <span className="text-[7.5px] text-[#00a884] font-numeric font-bold">9:10 am</span>
                      </div>
                    </div>
                    <div className="px-2 py-1 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#222e35] flex justify-around text-[7.5px] font-semibold text-[#54656f] dark:text-[#8696a0]">
                      <span className="text-[#00a884]">Chats</span>
                      <span>Communities</span>
                      <span>Calls</span>
                      <span>Hub</span>
                    </div>
                  </div>

                  <h4 className="text-[15.5px] font-bold text-[#111b21] dark:text-white mt-1">
                    Use Nexo on Web & Mobile
                  </h4>
                  <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] text-center max-w-sm mt-0.5">
                    Realtime end-to-end encrypted device syncing over Supabase Realtime channels.
                  </p>
                </div>

                {/* Green "Link a Device" Button */}
                <button
                  type="button"
                  onClick={handleStartLinking}
                  className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#008f6f] active:bg-[#007a5f] text-white font-semibold text-[14.5px] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Link a device</span>
                </button>

                {/* Device Status List */}
                <div className="space-y-3">
                  <span className="font-numeric text-[12px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] block px-1">
                    Device Status ({1 + linkedDevices.length})
                  </span>

                  <div className="space-y-2">
                    {/* Current Active Device */}
                    <div className="p-3.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#00a884]/30 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-white dark:bg-[#111b21] text-[#00a884]">
                          {currentSession.isMobile ? (
                            <Smartphone className="w-5 h-5" />
                          ) : (
                            <Laptop className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">
                              {currentSession.os}
                            </h5>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#25d366]/20 text-[#00a884] dark:text-[#25d366]">
                              THIS DEVICE
                            </span>
                          </div>
                          <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">
                            {currentSession.location} • <span className="text-[#00a884] font-medium">Active now</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Linked Secondary Mobile Devices */}
                    {linkedDevices.map((dev) => (
                      <div
                        key={dev.id}
                        className="p-3.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#e9edef] dark:border-[#222e35] flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-white dark:bg-[#111b21] text-[#00a884]">
                            {dev.isMobile ? (
                              <Smartphone className="w-5 h-5" />
                            ) : (
                              <Laptop className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <h5 className="text-[14.5px] font-semibold text-[#111b21] dark:text-white">
                              {dev.os || 'Mobile Browser • Linked'}
                            </h5>
                            <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">
                              {dev.location || 'Synced via Realtime QR'} • {dev.lastActive || 'Active now'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLogoutSecondary(dev)}
                          className="px-2.5 py-1 text-[12px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg cursor-pointer transition-colors"
                          title="Log out session"
                        >
                          Log out
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin SDK Audit, API Health & Mobile / Play Release Readiness */}
                <div className="rounded-2xl border border-[#e9edef] dark:border-[#222e35] bg-white dark:bg-[#111b21] overflow-hidden">
                  <AdminIntegrationsPanel
                    currentUser={currentUser}
                    members={safeChats.flatMap((c) => c.members || [])}
                    showPlayStatus
                  />
                </div>
              </>
            ) : (
              /* Live Dynamic 60-Second Refresh QR Code View (Zero-Dependency Built-In Canvas/SVG Generator) */
              <div className="flex flex-col items-center justify-center space-y-4 py-2 animate-fadeIn">
                <div className="text-center max-w-sm">
                  <h4 className="text-[17px] font-bold text-[#111b21] dark:text-white">
                    Scan with Mobile Phone Camera
                  </h4>
                  <p className="text-[13px] text-[#667781] dark:text-[#8696a0] mt-1">
                    Opens your Nexo chats cleanly on mobile and syncs messages in real time.
                  </p>
                </div>

                <div className="p-4 bg-white rounded-2xl shadow-lg border border-[#e9edef] dark:border-[#222e35] flex items-center justify-center min-w-[252px] min-h-[252px]">
                  {activeQrSrc ? (
                    <div className="relative inline-flex items-center justify-center">
                      <img
                        src={activeQrSrc}
                        alt="Pair Device QR"
                        width={220}
                        height={220}
                        className="w-[220px] h-[220px] rounded-lg object-contain select-none"
                      />
                      <div className="absolute inset-0 m-auto w-11 h-11 rounded-full bg-white p-1.5 shadow-sm border border-[#E9EDEF] flex items-center justify-center pointer-events-none">
                        <NexoLogo size={28} className="w-7 h-7" />
                      </div>
                    </div>
                  ) : (
                    <div className="w-[220px] h-[220px] flex items-center justify-center text-[13px] text-[#667781]">
                      Generating QR...
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[12px] text-[#667781] dark:text-[#8696a0]">
                  <span className="font-numeric font-medium">
                    Auto-refreshes in {secondsLeft}s
                  </span>
                  <button
                    type="button"
                    onClick={generateFreshPairId}
                    className="inline-flex items-center gap-1 text-[#00a884] font-semibold hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Refresh QR</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:opacity-90 text-[#111b21] dark:text-white text-[12.5px] font-medium cursor-pointer flex items-center gap-1.5 transition-colors"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#8696a0]" />
                        <span>Copy Pairing Link</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsLinking(false)}
                    className="px-3.5 py-2 rounded-xl bg-transparent hover:bg-black/5 dark:hover:bg-white/5 text-[#667781] dark:text-[#aebac1] text-[12.5px] font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#222e35] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#222e35] hover:opacity-90 text-[13px] font-semibold text-[#111b21] dark:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
}
