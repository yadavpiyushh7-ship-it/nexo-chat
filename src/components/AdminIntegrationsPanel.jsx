import React, { useEffect, useState, useMemo } from 'react';
import { ShieldCheck, Cloud, Search, Smartphone, CheckCircle2 } from 'lucide-react';
import { useGoogleAuth, fetchAdminDirectoryAudit } from '../lib/googleApis';
import { getGoogleMapsApiKey } from '../utils/mapsAndCaldav';

/**
 * Shared Admin SDK Directory Audit & Connected Google Cloud APIs Health Panel.
 * Used inside Group/Community Info and Connected Devices.
 */
export default function AdminIntegrationsPanel({
  currentUser,
  members = [],
  admins = [],
  showPlayStatus = false,
}) {
  const { token: googleToken } = useGoogleAuth();
  const [audit, setAudit] = useState({ source: 'Tap to inspect directory', isWorkspaceAdmin: false, users: [] });
  const [dirSearch, setDirSearch] = useState('');
  const [auditExpanded, setAuditExpanded] = useState(false);

  const safeUserId = currentUser?.id || '';
  const safeUserName = currentUser?.name || '';
  const safeUserUsername = currentUser?.username || '';
  const membersKey = useMemo(
    () =>
      (Array.isArray(members) ? members : [])
        .map((m) => `${m?.id || ''}:${m?.handle || m?.username || ''}:${m?.name || ''}`)
        .join('|'),
    [members]
  );
  const adminsKey = useMemo(
    () => (Array.isArray(admins) ? admins.join('|') : ''),
    [admins]
  );

  // Lazily load Admin SDK Audit directory ONLY when the user taps into it or searches
  const shouldLoadAudit = auditExpanded || dirSearch.trim().length > 0;

  useEffect(() => {
    if (!shouldLoadAudit) return undefined;
    let mounted = true;
    const stableUser = safeUserId
      ? { id: safeUserId, name: safeUserName, username: safeUserUsername }
      : null;

    fetchAdminDirectoryAudit({
      accessToken: googleToken,
      currentUser: stableUser,
      members,
      admins,
    }).then((res) => {
      if (!mounted || !res) return;
      setAudit((prev) => {
        if (
          prev.source === res.source &&
          prev.isWorkspaceAdmin === res.isWorkspaceAdmin &&
          prev.users.length === (res.users?.length || 0)
        ) {
          return prev;
        }
        return res;
      });
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldLoadAudit, googleToken, safeUserId, safeUserName, safeUserUsername, membersKey, adminsKey]);

  const mapsKeySet = Boolean(getGoogleMapsApiKey());

  const apiBadges = useMemo(
    () => [
      { name: 'Maps JS', status: mapsKeySet ? 'Live Key' : 'OSM Ready', ok: true },
      { name: 'Roads', status: mapsKeySet ? 'Snapping On' : 'GPS Fallback', ok: true },
      { name: 'CalDAV', status: '.ics + Sync', ok: true },
      { name: 'Dialogflow', status: 'NLU Router', ok: true },
      { name: 'Admin SDK', status: audit.isWorkspaceAdmin ? 'Workspace' : 'Directory', ok: true },
      { name: 'Meet & Gmail', status: googleToken ? 'Connected' : 'OAuth Ready', ok: Boolean(googleToken) },
    ],
    [mapsKeySet, audit.isWorkspaceAdmin, googleToken]
  );

  const filteredUsers = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    if (!q) return audit.users;
    return audit.users.filter(
      (u) =>
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
    );
  }, [audit.users, dirSearch]);

  const roleBadgeClass = (role) => {
    if (role === 'Admin') return 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366]';
    if (role === 'Coordinator') return 'bg-[#0055ff]/15 text-[#0055ff] dark:text-sky-300';
    return 'bg-[#f0f2f5] dark:bg-[#202c33] text-[#667781] dark:text-[#8696a0]';
  };

  return (
    <div className="p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Cloud className="w-4 h-4 text-[#0055ff] flex-shrink-0" />
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] break-words whitespace-normal">
            Admin & API Integrations
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAuditExpanded((v) => !v)}
          className="text-[11px] font-semibold text-[#00a884] hover:underline cursor-pointer text-left break-words whitespace-normal"
        >
          {shouldLoadAudit ? audit.source : 'Inspect Admin SDK Audit'}
        </button>
      </div>

      {/* Cloud APIs Health Badges (1 column on small mobile, 2 columns >= sm) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {apiBadges.map((api) => (
          <div
            key={api.name}
            className="px-2.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between gap-2 min-w-0"
          >
            <span className="text-[12px] font-semibold text-[#111b21] dark:text-[#e9edef] break-words whitespace-normal">
              {api.name}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 ${
                api.ok
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {api.status}
            </span>
          </div>
        ))}
      </div>

      {/* Member Directory Search & Lazy Admin SDK Audit */}
      <div className="space-y-2 pt-1">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8696a0]" />
          <input
            type="text"
            value={dirSearch}
            onFocus={() => setAuditExpanded(true)}
            onChange={(e) => {
              setAuditExpanded(true);
              setDirSearch(e.target.value);
            }}
            placeholder="Audit directory members or roles..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-[12px] text-[#111b21] dark:text-white focus:outline-none"
          />
        </div>

        {shouldLoadAudit && (
          <div className="max-h-36 overflow-y-auto space-y-1">
            {filteredUsers.length === 0 ? (
              <p className="text-[11.5px] text-[#8696a0] text-center py-2">
                No matching directory entries.
              </p>
            ) : (
              filteredUsers.map((entry) => (
                <div
                  key={entry.id || entry.email}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#f0f2f5]/70 dark:bg-[#202c33]/70"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[#111b21] dark:text-white truncate">
                      {entry.name}
                    </p>
                    <p className="text-[10.5px] text-[#667781] dark:text-[#8696a0] truncate">
                      {entry.email}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 flex-shrink-0 ${roleBadgeClass(entry.role)}`}>
                    <ShieldCheck className="w-2.5 h-2.5" />
                    <span>{entry.role}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {showPlayStatus && (
        <div className="p-3 rounded-xl bg-gradient-to-r from-[#0055ff]/10 to-[#00a884]/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 rounded-lg bg-white dark:bg-[#111b21] text-[#00a884] flex-shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h5 className="text-[12.5px] font-bold text-[#111b21] dark:text-white break-words whitespace-normal">
                Mobile & Play Release
              </h5>
              <p className="text-[11px] text-[#667781] dark:text-[#8696a0] break-words whitespace-normal">
                Android & iOS Companion • Play Track & PWA Sync Ready
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex-shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            <span>Ready</span>
          </span>
        </div>
      )}
    </div>
  );
}
