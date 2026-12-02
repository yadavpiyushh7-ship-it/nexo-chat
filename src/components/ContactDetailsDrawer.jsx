import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Bell,
  Trash2,
  Image as ImageIcon,
  FileText,
  Lock,
  Users,
  UserPlus,
  Pencil,
  Check,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';
import AvatarIcon from './AvatarIcon';
import AdminIntegrationsPanel from './AdminIntegrationsPanel';
import { supabase } from '../lib/supabase';

const normalizeHandle = (h) => String(h || '').trim().replace(/^@+/, '').toLowerCase();

export default function ContactDetailsDrawer({
  contact,
  currentUser,
  allChats = [],
  onClose,
  onClearChat,
  onDeleteChat,
  onUpdateGroup,
  onAddGroupMembers,
  onExitGroup,
  onOpenSettings,
}) {
  const [activeMediaTab, setActiveMediaTab] = useState('media');
  const [isMuted, setIsMuted] = useState(false);

  // Group Editing State
  const [isEditingGroup, setIsEditingGroup] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState(contact?.name || '');
  const [descDraft, setDescDraft] = useState(contact?.bio || '');

  // Add Members Picker State
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [pickedIds, setPickedIds] = useState([]);
  const [directoryPeers, setDirectoryPeers] = useState([]);

  useEffect(() => {
    setSubjectDraft(contact?.name || '');
    setDescDraft(contact?.bio || '');
    setIsEditingGroup(false);
    setShowAddMembers(false);
    setPickedIds([]);
  }, [contact?.id, contact?.name, contact?.bio]);

  useEffect(() => {
    if (!showAddMembers) return;
    let mounted = true;
    const load = async () => {
      const merged = [];
      try {
        const { data } = await supabase.from('users').select('id, username, name, avatar_url').limit(50);
        if (Array.isArray(data)) {
          data.forEach((u) =>
            merged.push({
              id: u.id,
              name: u.name || u.username?.replace('@', '') || 'Nexo Peer',
              handle: u.username?.startsWith('@') ? u.username : `@${u.username || 'peer'}`,
              avatar: u.avatar_url || null,
            })
          );
        }
      } catch {}
      try {
        const { data } = await supabase.from('profiles').select('id, username, full_name, avatar_url').limit(50);
        if (Array.isArray(data)) {
          data.forEach((p) =>
            merged.push({
              id: p.id,
              name: p.full_name || p.username?.replace('@', '') || 'Nexo Peer',
              handle: p.username?.startsWith('@') ? p.username : `@${p.username || 'peer'}`,
              avatar: p.avatar_url || null,
            })
          );
        }
      } catch {}
      if (mounted) setDirectoryPeers(merged);
    };
    load();
    return () => {
      mounted = false;
    };
  }, [showAddMembers]);

  const groupMembers = useMemo(() => {
    if (!contact?.isGroup) return [];
    const me = {
      id: currentUser?.id || 'me',
      name: currentUser?.name || 'You',
      handle: currentUser?.username || '@you',
      avatar: currentUser?.avatar || currentUser?.avatar_url || null,
      isMe: true,
    };
    const existing = Array.isArray(contact.members) ? contact.members : [];
    const seen = new Set([me.id, normalizeHandle(me.handle)].filter(Boolean));
    const list = [me];
    existing.forEach((m) => {
      const k = normalizeHandle(m.handle) || m.id;
      if (!seen.has(k) && !seen.has(m.id)) {
        seen.add(k);
        seen.add(m.id);
        list.push(m);
      }
    });
    return list;
  }, [contact, currentUser]);

  const adminIds = useMemo(() => {
    const rawAdmins = Array.isArray(contact?.admins) && contact.admins.length > 0
      ? contact.admins
      : [contact?.creatorId || currentUser?.id || 'me'];
    return new Set(rawAdmins);
  }, [contact, currentUser?.id]);

  const amAdmin = Boolean(
    adminIds.has(currentUser?.id) ||
      adminIds.has('me') ||
      !contact?.creatorId ||
      contact?.creatorId === currentUser?.id
  );

  const candidateNewMembers = useMemo(() => {
    const existingHandles = new Set(groupMembers.map((m) => normalizeHandle(m.handle)));
    const existingIds = new Set(groupMembers.map((m) => m.id));
    const map = new Map();

    allChats.forEach((c) => {
      if (c.isSelfChat || c.isGroup || c.isCommunity || c.id === 'chat_placement_bot' || c.id === 'bot_nexo_ai') return;
      const pid = c.recipientId || c.id;
      const h = normalizeHandle(c.handle);
      if (existingIds.has(pid) || (h && existingHandles.has(h))) return;
      map.set(h || pid, { id: pid, name: c.name, handle: c.handle || `@${pid}`, avatar: c.avatar || null });
    });

    directoryPeers.forEach((p) => {
      const h = normalizeHandle(p.handle);
      if (existingIds.has(p.id) || (h && existingHandles.has(h))) return;
      if (!map.has(h || p.id)) map.set(h || p.id, p);
    });

    const q = memberSearch.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q)
    );
  }, [allChats, directoryPeers, groupMembers, memberSearch]);

  const sharedItems = useMemo(() => {
    const msgs = Array.isArray(contact?.messages) ? contact.messages : [];
    return {
      media: msgs.filter((m) => Boolean(m.image)),
      docs: msgs.filter((m) => !m.image && (m.fileName || m.attachment || m.mediaType === 'document')),
      links: msgs.filter((m) => /https?:\/\//i.test(m.text || '')),
    };
  }, [contact?.messages]);

  if (!contact) return null;

  const isGroup = Boolean(contact.isGroup);

  const handleSaveGroupMeta = (e) => {
    e?.preventDefault();
    if (!subjectDraft.trim()) return;
    onUpdateGroup?.(contact.id, {
      name: subjectDraft.trim(),
      bio: descDraft.trim(),
    });
    setIsEditingGroup(false);
  };

  const handleConfirmAddMembers = () => {
    const chosen = candidateNewMembers.filter((m) => pickedIds.includes(m.id));
    if (chosen.length > 0) {
      onAddGroupMembers?.(contact.id, chosen);
    }
    setPickedIds([]);
    setShowAddMembers(false);
  };

  return (
    <aside className="w-full sm:w-[360px] md:w-[390px] h-full bg-white dark:bg-[#111b21] border-l border-[#d1d7db] dark:border-[#222e35] flex flex-col z-20 flex-shrink-0 animate-fadeIn select-none font-sans">
      {/* Header */}
      <div className="h-[60px] px-4 bg-[#f0f2f5] dark:bg-[#111b21] border-b border-[#d1d7db]/80 dark:border-[#222e35] flex items-center justify-between flex-shrink-0">
        <h3 className="text-[16px] font-bold text-[#111b21] dark:text-[#e9edef]">
          {isGroup ? 'Group Info' : 'Contact Info'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#d1d7db]/40 dark:divide-[#2a3942]/50">
        {/* Avatar + Name + Member Count / Status */}
        <div className="p-6 flex flex-col items-center text-center relative">
          {isGroup && amAdmin && !isEditingGroup && (
            <button
              type="button"
              onClick={() => setIsEditingGroup(true)}
              title="Edit group name & description"
              className="absolute top-4 right-4 p-2 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1] hover:text-[#00a884] cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}

          <div className="relative mb-3">
            <AvatarIcon
              size="xl"
              isGroup={isGroup}
              isNexoAi={
                contact.id === 'bot_nexo_ai' ||
                Boolean(contact.isNexoAi) ||
                String(contact.username || contact.handle || '').trim().toLowerCase().replace(/^@/, '') === 'nexo_ai' ||
                String(contact.name || '').includes('Nexo AI')
              }
              chatId={contact.id}
              username={contact.username || contact.handle}
              name={contact.name}
              avatar={
                contact.id === 'bot_nexo_ai' ||
                String(contact.username || contact.handle || '').trim().toLowerCase().replace(/^@/, '') === 'nexo_ai' ||
                String(contact.name || '').includes('Nexo AI')
                  ? null
                  : (contact.avatar || contact.avatar_url)
              }
              showOnline={!isGroup && contact.online}
              online={!isGroup && contact.online}
            />
          </div>

          {isEditingGroup ? (
            <form onSubmit={handleSaveGroupMeta} className="w-full space-y-2.5 mt-1">
              <input
                type="text"
                required
                value={subjectDraft}
                onChange={(e) => setSubjectDraft(e.target.value)}
                placeholder="Group subject"
                className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[14.5px] font-semibold text-[#111b21] dark:text-white border border-[#00a884] focus:outline-none"
              />
              <textarea
                rows={2}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                placeholder="Group description..."
                className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] text-[#111b21] dark:text-white border border-transparent focus:border-[#00a884] focus:outline-none resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingGroup(false)}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-[#667781] hover:bg-black/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#00a884] text-white text-[12px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <h2 className="text-[19px] font-bold text-[#111b21] dark:text-white">
                {contact.name}
              </h2>
              {isGroup ? (
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-numeric px-2.5 py-0.5 rounded-full bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366] text-[12px] font-bold">
                    {groupMembers.length} {groupMembers.length === 1 ? 'member' : 'members'}
                  </span>
                </div>
              ) : (
                <>
                  <p className="text-[13px] text-[#00a884] font-semibold mt-0.5">
                    {contact.handle || '@contact'}
                  </p>
                  <p className="text-[12px] text-[#667781] dark:text-[#8696a0] mt-1">
                    {contact.online ? 'Active now' : contact.lastSeen || 'Offline'}
                  </p>
                </>
              )}
            </>
          )}
        </div>

        {/* Description / About */}
        <div className="p-4 space-y-1">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0]">
            {isGroup ? 'Group Description' : 'About'}
          </span>
          <p className="text-[14px] text-[#111b21] dark:text-[#e9edef] leading-relaxed select-text">
            {contact.bio || (isGroup ? 'Nexo Encrypted Group Chat' : 'B.Tech CSE Placement Hub')}
          </p>
        </div>

        {/* Full Group Members List + Add Members */}
        {isGroup && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00a884]" />
                <span className="font-numeric text-[12px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0]">
                  {groupMembers.length} Members
                </span>
              </div>
              {amAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddMembers((v) => !v)}
                  className="px-2.5 py-1 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Members</span>
                </button>
              )}
            </div>

            {showAddMembers && (
              <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-[#00a884]/30 space-y-2.5 animate-fadeIn">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#667781]" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Find Nexo user..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#111b21] text-[12.5px] text-[#111b21] dark:text-white focus:outline-none"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {candidateNewMembers.length === 0 ? (
                    <p className="text-[12px] text-[#667781] dark:text-[#8696a0] text-center py-2">
                      All available contacts are already in this group.
                    </p>
                  ) : (
                    candidateNewMembers.map((peer) => {
                      const checked = pickedIds.includes(peer.id);
                      return (
                        <button
                          key={peer.id}
                          type="button"
                          onClick={() =>
                            setPickedIds((prev) =>
                              prev.includes(peer.id) ? prev.filter((x) => x !== peer.id) : [...prev, peer.id]
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-lg hover:bg-white/70 dark:hover:bg-[#111b21] flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <AvatarIcon size="sm" name={peer.name} avatar={peer.avatar} />
                            <div className="min-w-0">
                              <span className="text-[13px] font-semibold block truncate text-[#111b21] dark:text-white">
                                {peer.name}
                              </span>
                              <span className="text-[11px] text-[#00a884] truncate block">
                                {peer.handle}
                              </span>
                            </div>
                          </div>
                          <div
                            className={`w-4.5 h-4.5 rounded border flex items-center justify-center ${
                              checked ? 'bg-[#00a884] border-[#00a884] text-white' : 'border-[#8696a0]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMembers(false);
                      setPickedIds([]);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold text-[#667781] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={pickedIds.length === 0}
                    onClick={handleConfirmAddMembers}
                    className="px-3 py-1 rounded-lg bg-[#00a884] disabled:opacity-40 text-white text-[11.5px] font-bold cursor-pointer"
                  >
                    Add Selected ({pickedIds.length})
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {groupMembers.map((member) => {
                const isAdminMember = adminIds.has(member.id) || (member.isMe && amAdmin);
                return (
                  <div
                    key={member.id || member.handle}
                    className="flex items-center justify-between gap-2.5 py-1.5 px-2 rounded-xl hover:bg-[#f0f2f5] dark:hover:bg-[#202c33]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarIcon size="sm" name={member.name} avatar={member.avatar} />
                      <div className="min-w-0">
                        <span className="text-[13.5px] font-semibold text-[#111b21] dark:text-[#e9edef] block truncate">
                          {member.isMe ? `${member.name} (You)` : member.name}
                        </span>
                        <span className="text-[11.5px] text-[#667781] dark:text-[#8696a0] block truncate">
                          {member.handle}
                        </span>
                      </div>
                    </div>
                    {isAdminMember && (
                      <span className="px-2 py-0.5 rounded-full bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366] text-[10.5px] font-bold flex items-center gap-1 flex-shrink-0">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Group Admin</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Admin SDK Directory & Cloud API Integrations (Groups & Communities) */}
        {(isGroup || contact.isCommunity || contact.isPlacementAlert) && (
          <AdminIntegrationsPanel
            currentUser={currentUser}
            members={groupMembers}
            admins={contact.admins || (contact.creatorId ? [contact.creatorId] : [])}
          />
        )}

        {/* Shared Media / Docs / Links */}
        <div className="p-4 space-y-3">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] block">
            Shared Media, Links & Docs
          </span>

          <div className="flex items-center gap-1 bg-[#f0f2f5] dark:bg-[#202c33] p-1 rounded-xl">
            {['media', 'links', 'docs'].map((tabId) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveMediaTab(tabId)}
                className={`flex-1 py-1 text-[12px] font-medium rounded-lg capitalize transition-all cursor-pointer ${
                  activeMediaTab === tabId
                    ? 'bg-white dark:bg-[#111b21] text-[#00a884] shadow-xs font-semibold'
                    : 'text-[#667781] dark:text-[#8696a0]'
                }`}
              >
                {tabId}
              </button>
            ))}
          </div>

          {activeMediaTab === 'media' && (
            sharedItems.media.length > 0 ? (
              <div className="grid grid-cols-3 gap-1.5">
                {sharedItems.media.slice(-9).map((m) => (
                  <img
                    key={m.id}
                    src={m.image}
                    alt="Shared media"
                    className="aspect-square w-full rounded-lg object-cover border border-black/5"
                  />
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-center text-[#8696a0] text-[12.5px]">
                <ImageIcon className="w-5 h-5 mx-auto mb-1 text-[#00a884]" />
                <span>Shared photos appear here</span>
              </div>
            )
          )}

          {activeMediaTab === 'links' && (
            <div className="space-y-1.5 text-[12px] max-h-36 overflow-y-auto">
              {sharedItems.links.length === 0 ? (
                <p className="text-[#8696a0] text-center py-3">No shared links yet</p>
              ) : (
                sharedItems.links.slice(-5).map((m) => (
                  <div key={m.id} className="p-2.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] truncate select-text">
                    {m.text}
                  </div>
                ))
              )}
            </div>
          )}

          {activeMediaTab === 'docs' && (
            <div className="space-y-1.5 text-[12px] max-h-36 overflow-y-auto">
              {sharedItems.docs.length === 0 ? (
                <p className="text-[#8696a0] text-center py-3">No shared documents yet</p>
              ) : (
                sharedItems.docs.slice(-6).map((m) => (
                  <div key={m.id} className="p-2.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#00a884] flex-shrink-0" />
                    <span className="text-[#111b21] dark:text-white truncate">{m.fileName || 'Document'}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Notifications & Consolidated Settings Shortcut */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-[#54656f] dark:text-[#8696a0]" />
              <span className="text-[14px] text-[#111b21] dark:text-[#e9edef]">
                Mute Notifications
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isMuted}
                onChange={(e) => setIsMuted(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-300 dark:bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#00a884]"></div>
            </label>
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onOpenSettings();
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:opacity-90 text-[12.5px] font-semibold text-[#00a884] text-left flex items-center justify-between cursor-pointer"
            >
              <span>Customize Wallpaper & Bubble Theme in Settings</span>
              <span>→</span>
            </button>
          )}

          <div className="flex items-center gap-2.5 text-[12.5px] text-[#667781] dark:text-[#8696a0]">
            <Lock className="w-4 h-4 text-[#00a884]" />
            <span>Messages & files are end-to-end encrypted.</span>
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 space-y-2">
          <button
            type="button"
            onClick={() => onClearChat(contact.id)}
            className="w-full py-2.5 px-3 rounded-xl bg-[#f0f2f5] hover:bg-[#e9edef] dark:bg-[#202c33] dark:hover:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span>Clear Chat History</span>
          </button>

          {isGroup ? (
            <button
              type="button"
              onClick={() => {
                onExitGroup?.(contact.id);
                onClose?.();
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Exit Group</span>
            </button>
          ) : !contact.isSelfChat ? (
            <button
              type="button"
              onClick={() => {
                onDeleteChat(contact.id);
                onClose();
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Delete Chat</span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
