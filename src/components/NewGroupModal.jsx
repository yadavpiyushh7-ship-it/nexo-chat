import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, ArrowRight, Check, Users, Camera } from 'lucide-react';
import AvatarIcon from './AvatarIcon';
import AvatarStudio from './AvatarStudio';
import { supabase } from '../lib/supabase';

const normalizeHandle = (h) => String(h || '').trim().replace(/^@+/, '').toLowerCase();

export default function NewGroupModal({ isOpen, onClose, currentUser, chats = [], onCreateGroup }) {
  const [step, setStep] = useState(1); // 1 = Select Members, 2 = Group Subject & Icon
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [groupAvatar, setGroupAvatar] = useState(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [remotePeers, setRemotePeers] = useState([]);

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setSearch('');
      setSelectedIds([]);
      setGroupName('');
      setGroupAvatar(null);
      setShowAvatarPicker(false);
      return;
    }

    let mounted = true;
    const loadPeers = async () => {
      const merged = [];
      try {
        const { data: usersData } = await supabase
          .from('users')
          .select('id, username, name, avatar_url')
          .limit(50);
        if (Array.isArray(usersData)) {
          usersData.forEach((u) => {
            merged.push({
              id: u.id,
              name: u.name || u.username?.replace('@', '') || 'Nexo Peer',
              handle: u.username?.startsWith('@') ? u.username : `@${u.username || 'peer'}`,
              avatar: u.avatar_url || null,
            });
          });
        }
      } catch {}

      try {
        const { data: profData } = await supabase
          .from('profiles')
          .select('id, username, full_name, avatar_url')
          .limit(50);
        if (Array.isArray(profData)) {
          profData.forEach((p) => {
            merged.push({
              id: p.id,
              name: p.full_name || p.username?.replace('@', '') || 'Nexo Peer',
              handle: p.username?.startsWith('@') ? p.username : `@${p.username || 'peer'}`,
              avatar: p.avatar_url || null,
            });
          });
        }
      } catch {}

      if (mounted) setRemotePeers(merged);
    };

    loadPeers();
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  const contacts = useMemo(() => {
    const map = new Map();
    const myNorm = normalizeHandle(currentUser?.username);

    chats.forEach((c) => {
      if (c.isSelfChat || c.isGroup || c.isCommunity || c.id === 'chat_placement_bot' || c.id === 'bot_nexo_ai') return;
      const peerId = c.recipientId || c.id;
      const handleNorm = normalizeHandle(c.handle);
      if (peerId === currentUser?.id || (myNorm && handleNorm === myNorm)) return;
      const key = handleNorm || peerId;
      map.set(key, {
        id: peerId,
        name: c.name,
        handle: c.handle || `@${peerId.slice(0, 6)}`,
        avatar: c.avatar || null,
      });
    });

    remotePeers.forEach((p) => {
      const handleNorm = normalizeHandle(p.handle);
      if (p.id === currentUser?.id || (myNorm && handleNorm === myNorm)) return;
      const key = handleNorm || p.id;
      const existing = map.get(key);
      map.set(key, {
        id: p.id || existing?.id,
        name: existing?.name || p.name,
        handle: existing?.handle || p.handle,
        avatar: p.avatar || existing?.avatar || null,
      });
    });

    return Array.from(map.values());
  }, [chats, remotePeers, currentUser?.id, currentUser?.username]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q)
    );
  }, [contacts, search]);

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedIds.includes(c.id)),
    [contacts, selectedIds]
  );

  if (!isOpen) return null;

  const toggleMember = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirmCreate = (e) => {
    e?.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed) return;
    onCreateGroup?.({
      name: trimmed,
      avatar: groupAvatar || null,
      members: selectedContacts,
    });
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
      <div className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-[#e9edef] dark:border-[#222e35] flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="h-[60px] px-5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#111b21] dark:text-white leading-tight">
                {step === 1 ? 'Add Group Members' : 'New Group'}
              </h3>
              <p className="text-[11.5px] text-[#667781] dark:text-[#8696a0]">
                {step === 1
                  ? `${selectedIds.length} selected`
                  : `Step 2 of 2 • ${selectedContacts.length + 1} participants`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 1 ? (
          <>
            {/* Selected Members Chips */}
            {selectedContacts.length > 0 && (
              <div className="px-4 py-2.5 border-b border-[#e9edef] dark:border-[#222e35] flex flex-wrap gap-1.5 max-h-24 overflow-y-auto bg-[#f0f2f5]/50 dark:bg-[#182229]">
                {selectedContacts.map((member) => (
                  <span
                    key={member.id}
                    className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] text-[12px] font-medium"
                  >
                    <AvatarIcon size="xs" name={member.name} avatar={member.avatar} />
                    <span className="truncate max-w-[110px]">{member.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleMember(member.id)}
                      className="hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search Bar */}
            <div className="p-3 border-b border-[#e9edef] dark:border-[#222e35]">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#667781]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search contacts or @username..."
                  className="w-full pl-9 pr-3 py-2 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[13.5px] text-[#111b21] dark:text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
                />
              </div>
            </div>

            {/* Contacts Checkbox List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#e9edef]/60 dark:divide-[#222e35]">
              {filteredContacts.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[#667781] dark:text-[#8696a0]">
                  No peers found yet. You can still continue to create a group and share messages.
                </div>
              ) : (
                filteredContacts.map((peer) => {
                  const checked = selectedIds.includes(peer.id);
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => toggleMember(peer.id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarIcon size="md" name={peer.name} avatar={peer.avatar} />
                        <div className="min-w-0">
                          <h4 className="text-[14.5px] font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
                            {peer.name}
                          </h4>
                          <p className="text-[12px] text-[#00a884] font-medium truncate">
                            {peer.handle}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#00a884] border-[#00a884] text-white'
                            : 'border-[#8696a0]/50 bg-transparent'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#222e35] flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[13.5px] font-semibold flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleConfirmCreate} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Group Icon Preview + Picker Toggle */}
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker(!showAvatarPicker)}
                  className="relative group cursor-pointer"
                  title="Choose Group Icon"
                >
                  <AvatarIcon
                    size="2xl"
                    isGroup
                    name={groupName || 'Group'}
                    avatar={groupAvatar}
                  />
                  <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#00a884] text-white flex items-center justify-center shadow border-2 border-white dark:border-[#111b21]">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>
                <span className="text-[11.5px] text-[#667781] dark:text-[#8696a0]">
                  Tap icon to pick a custom group avatar
                </span>
              </div>

              {showAvatarPicker && (
                <AvatarStudio
                  compact
                  selectedAvatar={groupAvatar}
                  onSelectAvatar={(url) => setGroupAvatar(url)}
                />
              )}

              <div>
                <label className="block text-[12px] font-semibold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] mb-1.5">
                  Group Subject
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Capstone Squad, DSA Study Group..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[14px] text-[#111b21] dark:text-white border border-transparent focus:border-[#00a884] focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-1.5">
                <span className="text-[11.5px] font-semibold text-[#667781] dark:text-[#8696a0] block">
                  Participants ({selectedContacts.length + 1})
                </span>
                <p className="text-[12.5px] text-[#111b21] dark:text-[#e9edef] leading-relaxed">
                  You{selectedContacts.length > 0 ? `, ${selectedContacts.map((m) => m.name).join(', ')}` : ''}
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#222e35] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={!groupName.trim()}
                className="px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white text-[13.5px] font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Create Group</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
