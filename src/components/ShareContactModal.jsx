import React, { useState, useEffect, useMemo } from 'react';
import { User, X, AtSign, Search, Check, Users } from 'lucide-react';
import AvatarIcon from './AvatarIcon';
import { supabase } from '../lib/supabase';
import { useGoogleAuth, fetchGoogleContacts } from '../lib/googleApis';

const normalizeHandle = (h) => String(h || '').trim().replace(/^@+/, '').toLowerCase();

export default function ShareContactModal({
  isOpen,
  onClose,
  onSubmit,
  allChats = [],
  currentUser = null,
}) {
  const { token: googleToken } = useGoogleAuth();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [directoryContacts, setDirectoryContacts] = useState([]);
  const [googleContacts, setGoogleContacts] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;

    supabase
      .from('users')
      .select('id, name, full_name, username, handle, avatar, avatar_url, bio')
      .limit(60)
      .then(({ data }) => {
        if (mounted && Array.isArray(data)) {
          setDirectoryContacts(data);
        }
      })
      .catch(() => {});

    if (googleToken) {
      fetchGoogleContacts(googleToken)
        .then((list) => {
          if (mounted && Array.isArray(list)) setGoogleContacts(list);
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, [isOpen, googleToken]);

  const combinedContacts = useMemo(() => {
    const map = new Map();
    const myNorm = normalizeHandle(currentUser?.username);

    const pushEntry = (entry) => {
      if (!entry?.name) return;
      const rawHandle = entry.handle || `@${entry.name.toLowerCase().replace(/[^a-z0-9_]+/g, '_')}`;
      const norm = normalizeHandle(rawHandle);
      if (!norm || (myNorm && norm === myNorm) || (currentUser?.id && entry.id === currentUser.id)) return;
      const existing = map.get(norm);
      if (!existing) {
        map.set(norm, {
          id: entry.id || norm,
          name: entry.name,
          handle: rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`,
          avatar: entry.avatar || null,
          source: entry.source,
        });
      } else if (!existing.avatar && entry.avatar) {
        map.set(norm, { ...existing, avatar: entry.avatar });
      }
    };

    // 1. Active 1-to-1 Nexo chats (excluding self-vault and groups)
    (allChats || []).forEach((c) => {
      if (!c || c.isSelfChat || c.isGroup || c.isCommunity || c.isPlacementAlert) return;
      pushEntry({
        id: c.recipientId || c.id,
        name: c.name,
        handle: c.handle,
        avatar: c.avatar || c.avatar_url || null,
        source: 'Nexo Chat',
      });
    });

    // 2. Registered users from Supabase public.users
    directoryContacts.forEach((u) => {
      pushEntry({
        id: u.id,
        name: u.full_name || u.name || u.username,
        handle: u.username || u.handle,
        avatar: u.avatar_url || u.avatar || null,
        source: 'Nexo Directory',
      });
    });

    // 3. Synced Google Contacts (if connected)
    googleContacts.forEach((g) => {
      pushEntry({
        id: g.id,
        name: g.full_name || g.email,
        handle: g.username,
        avatar: g.photo || null,
        source: 'Google Contact',
      });
    });

    return Array.from(map.values());
  }, [allChats, directoryContacts, googleContacts, currentUser]);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return combinedContacts;
    return combinedContacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q)
    );
  }, [combinedContacts, contactSearch]);

  if (!isOpen) return null;

  const handleSelectContact = (contact) => {
    setSelectedId(contact.id);
    setName(contact.name);
    setHandle(contact.handle);
    setSelectedAvatar(contact.avatar || null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanHandle = handle.trim()
      ? (handle.trim().startsWith('@') ? handle.trim() : `@${handle.trim()}`)
      : `@${name.trim().toLowerCase().replace(/\s+/g, '_')}`;

    onSubmit({
      name: name.trim(),
      phoneOrHandle: cleanHandle,
      avatar: selectedAvatar || null,
    });
    setName('');
    setHandle('');
    setSelectedAvatar(null);
    setSelectedId('');
    setContactSearch('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
      <div className="w-full max-w-md max-h-[90vh] bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db]/80 dark:border-[#2a3942]/80 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 text-[#029eb4]">
            <User className="w-5 h-5" />
            <h3 className="text-[16px] font-bold text-[#111b21] dark:text-white">
              Share Peer @username Card
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Your Nexo Contacts Auto-Populated Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#029eb4]" />
                <span>Your Nexo Contacts ({filteredContacts.length})</span>
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8696a0]" />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search contacts by name or @username..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[12.5px] text-[#111b21] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#029eb4]"
              />
            </div>

            <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
              {filteredContacts.length === 0 ? (
                <p className="text-[12px] text-[#8696a0] text-center py-3">
                  No saved Nexo contacts matching your search. Enter details manually below.
                </p>
              ) : (
                filteredContacts.map((c) => {
                  const isPicked = selectedId === c.id || (handle && normalizeHandle(handle) === normalizeHandle(c.handle));
                  return (
                    <button
                      key={`${c.id}_${c.handle}`}
                      type="button"
                      onClick={() => handleSelectContact(c)}
                      className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer ${
                        isPicked
                          ? 'bg-[#029eb4]/10 border-[#029eb4]'
                          : 'bg-[#f0f2f5]/60 dark:bg-[#202c33]/70 border-transparent hover:border-[#029eb4]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarIcon size="sm" name={c.name} avatar={c.avatar} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-[#111b21] dark:text-white truncate">
                              {c.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[9.5px] font-semibold text-[#667781] dark:text-[#8696a0]">
                              {c.source}
                            </span>
                          </div>
                          <span className="text-[11.5px] text-[#029eb4] font-medium block truncate">
                            {c.handle}
                          </span>
                        </div>
                      </div>
                      {isPicked && (
                        <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center flex-shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="border-t border-slate-200/80 dark:border-white/10 pt-3 space-y-3">
            <div>
              <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                Peer Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSelectedId('');
                }}
                placeholder="e.g. Placement Bot"
                className="w-full px-3.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-[#029eb4] focus:bg-white dark:focus:bg-[#111b21] text-[13.5px] text-[#111b21] dark:text-white focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                Unique @username Handle
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8696a0]" />
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value);
                    setSelectedId('');
                  }}
                  placeholder="@placement_bot"
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-[#029eb4] focus:bg-white dark:focus:bg-[#111b21] text-[13.5px] text-[#111b21] dark:text-white focus:outline-none transition-all"
                />
              </div>
              <span className="text-[11px] text-[#8696a0] mt-1 block">
                Privacy-first sharing — personal phone numbers stay hidden.
              </span>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200/80 dark:border-white/5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[13px] text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-5 py-2 rounded-xl bg-[#029eb4] hover:bg-[#02889b] active:scale-95 text-white font-bold text-[13px] shadow-md shadow-[#029eb4]/25 disabled:opacity-40 cursor-pointer transition-all"
            >
              Share Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
