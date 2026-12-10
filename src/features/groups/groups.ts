import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { cleanMessage } from '@/features/chat/filter';
import { currentPrayerDayKey, type PrayerName } from '@/features/prayer/times';
import { liveTopic, supabase } from '@/lib/supabase';
import { DEV_GROUPS, DEV_PREVIEW } from '@/lib/devPreview';

export type GroupSummary = {
  id: string;
  name: string;
  inviteCode: string;
  members: number;
  doneToday: number;
  streak: number;
  isAdmin: boolean;
};

export type GroupMember = {
  id: string;
  name: string;
  username: string | null;
  isAdmin: boolean;
  paused: boolean;
  sent: PrayerName[];
};

export type GroupMessage = {
  id: number;
  sender: string;
  body: string;
  createdAt: Date;
  pending?: boolean;
};

type GroupRow = {
  group_id: string;
  name: string;
  invite_code: string;
  members: number;
  done_today: number;
  streak: number;
  is_admin: boolean;
};

async function fetchGroups(): Promise<GroupSummary[] | null> {
  const { data, error } = await supabase.rpc('my_groups', {
    today: currentPrayerDayKey(),
  });
  if (error) return null;
  return ((data as GroupRow[] | null) ?? []).map((r) => ({
    id: r.group_id,
    name: r.name,
    inviteCode: r.invite_code,
    members: r.members,
    doneToday: r.done_today,
    streak: r.streak,
    isAdmin: r.is_admin,
  }));
}

/*
 * One shared list of my groups for every screen, so creating, joining, leaving or being added
 * shows up everywhere at once. It belongs to one account and is cleared when the account changes.
 */
let owner: string | null = null;
let cached: GroupSummary[] | null = null;
let fetchId = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function claim(userId: string | null) {
  if (owner === userId) return;
  owner = userId;
  cached = null;
  fetchId++;
}

/** Fetches my groups again and updates every screen showing them. */
export async function refreshGroups() {
  const forUser = owner;
  const id = ++fetchId;
  const next = await fetchGroups();
  if (next && id === fetchId && forUser === owner) {
    cached = next;
    emit();
  }
}

/** Shows a change straight away while the server catches up. */
function patchGroups(fn: (list: GroupSummary[]) => GroupSummary[]) {
  if (!cached) return;
  cached = fn(cached);
  emit();
}

let live: { userId: string; users: number; stop: () => void } | null = null;

function startLive(userId: string) {
  if (live?.userId === userId) {
    live.users += 1;
    return;
  }
  live?.stop();
  const channel = supabase
    .channel(liveTopic(`groups-${userId}`))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'prayer_logs' }, () => refreshGroups())
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'group_members',
        filter: `user_id=eq.${userId}`,
      },
      () => refreshGroups(),
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') refreshGroups();
    });
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') refreshGroups();
  });
  live = {
    userId,
    users: 1,
    stop: () => {
      supabase.removeChannel(channel);
      sub.remove();
    },
  };
}

function stopLive(userId: string) {
  if (live?.userId !== userId) return;
  live.users -= 1;
  if (live.users <= 0) {
    live.stop();
    live = null;
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** My groups, kept live. Null while loading. */
export function useGroups(userId: string | null) {
  const groups = useSyncExternalStore(subscribe, () => (owner === userId ? cached : null));

  useEffect(() => {
    claim(userId);
    if (!userId) return;
    startLive(userId);
    refreshGroups();
    return () => stopLive(userId);
  }, [userId]);

  return { groups: DEV_PREVIEW && !userId ? DEV_GROUPS : groups, reload: refreshGroups };
}

const KNOWN = /(No group has that code|This group is full|Only admins[^"]*|A group needs at least one admin)/;
const reason = (error: { message?: string } | null, fallback: string) => error?.message?.match(KNOWN)?.[1] ?? fallback;

/** Creates a group with me as admin and adds the friends I picked. */
export async function createGroup(name: string, memberIds: string[] = []): Promise<string> {
  const { data, error } = await supabase.rpc('create_group', {
    group_name: name.trim(),
    member_ids: memberIds,
  });
  const row = (Array.isArray(data) ? data[0] : data) as { id?: string } | null;
  if (error || !row?.id) throw new Error('Couldn’t create the group. Try again.');
  await refreshGroups();
  return row.id;
}

export async function joinGroup(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_group', { code });
  const row = (Array.isArray(data) ? data[0] : data) as { id?: string } | null;
  if (error || !row?.id) throw new Error(reason(error, 'Couldn’t join. Try again.'));
  await refreshGroups();
  return row.id;
}

export async function leaveGroup(groupId: string) {
  const { error } = await supabase.rpc('leave_group', { g: groupId });
  if (error) throw new Error('Couldn’t leave the group. Try again.');
  patchGroups((list) => list.filter((g) => g.id !== groupId));
  refreshGroups();
}

export async function addGroupMembers(groupId: string, memberIds: string[]): Promise<number> {
  const { data, error } = await supabase.rpc('add_group_members', {
    g: groupId,
    member_ids: memberIds,
  });
  if (error) throw new Error(reason(error, 'Couldn’t add them. Try again.'));
  refreshGroups();
  reloadGroupMembers(groupId);
  return (data as number | null) ?? 0;
}

export async function removeGroupMember(groupId: string, userId: string) {
  const { error } = await supabase.rpc('remove_group_member', {
    g: groupId,
    target: userId,
  });
  if (error) throw new Error(reason(error, 'Couldn’t remove them. Try again.'));
  refreshGroups();
  reloadGroupMembers(groupId);
}

export async function setGroupAdmin(groupId: string, userId: string, makeAdmin: boolean) {
  const { error } = await supabase.rpc('set_group_admin', {
    g: groupId,
    target: userId,
    make_admin: makeAdmin,
  });
  if (error) throw new Error(reason(error, 'Couldn’t change that. Try again.'));
  refreshGroups();
  reloadGroupMembers(groupId);
}

export async function renameGroup(groupId: string, name: string) {
  const { error } = await supabase.rpc('rename_group', {
    g: groupId,
    new_name: name.trim(),
  });
  if (error) throw new Error(reason(error, 'Couldn’t rename the group. Try again.'));
  patchGroups((list) => list.map((g) => (g.id === groupId ? { ...g, name: name.trim() } : g)));
}

type MemberRow = {
  user_id: string;
  display_name: string;
  username: string | null;
  is_admin: boolean;
  paused: boolean;
  sent_today: PrayerName[];
};

const reloaders = new Map<string, () => void>();
/** Reloads a group's member list now (after adding, removing or changing an admin). */
export function reloadGroupMembers(groupId: string) {
  reloaders.get(groupId)?.();
}

// Last known members per group, so reopening a group shows its saff at once instead of popping in.
const membersCache = new Map<string, GroupMember[]>();

/** Who in the group has prayed what today, kept live. */
export function useGroupToday(groupId: string, userId: string | null) {
  const [members, setMembers] = useState<GroupMember[] | null>(() => membersCache.get(groupId) ?? null);

  useEffect(() => {
    if (!userId) return;
    const load = () =>
      supabase.rpc('group_today', { g: groupId, today: currentPrayerDayKey() }).then(({ data, error }) => {
        if (error) return;
        const list = ((data as MemberRow[] | null) ?? []).map((r) => ({
          id: r.user_id,
          name: r.display_name || (r.username ? `@${r.username}` : 'Member'),
          username: r.username,
          isAdmin: r.is_admin,
          paused: r.paused,
          sent: r.sent_today ?? [],
        }));
        membersCache.set(groupId, list);
        setMembers(list);
      });
    // Load straight away; the live channel below only refreshes it.
    load();
    const channel = supabase
      .channel(liveTopic(`group-today-${groupId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prayer_logs' }, () => load())
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
          filter: `group_id=eq.${groupId}`,
        },
        () => load(),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') load();
      });
    reloaders.set(groupId, load);
    return () => {
      if (reloaders.get(groupId) === load) reloaders.delete(groupId);
      supabase.removeChannel(channel);
    };
  }, [groupId, userId]);

  return members;
}

type MessageRow = {
  id: number;
  sender: string;
  body: string;
  created_at: string;
};

/** Group chat, live, with optimistic sending. */
/** Last messages seen per group chat, so reopening it shows them at once instead of a spinner. */
const groupThreadCache = new Map<string, GroupMessage[]>();

export function useGroupThread(groupId: string, me: string | null) {
  const [messages, setMessages] = useState<GroupMessage[] | null>(() => groupThreadCache.get(groupId) ?? null);
  useEffect(() => {
    if (messages) groupThreadCache.set(groupId, messages.filter((m) => !m.pending));
  }, [messages, groupId]);

  useEffect(() => {
    if (!me) return;
    const load = () =>
      supabase
        .from('group_messages')
        .select('id, sender, body, created_at')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(200)
        .then(({ data }) => {
          setMessages(
            ((data as MessageRow[] | null) ?? [])
              .map((r) => ({
                id: r.id,
                sender: r.sender,
                body: r.body,
                createdAt: new Date(r.created_at),
              }))
              .reverse(),
          );
        });
    const channel = supabase
      .channel(liveTopic(`group-chat-${groupId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${groupId}`,
        },
        () => load(),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') load();
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, me]);

  const send = useCallback(
    async (body: string) => {
      if (!me) return;
      const text = cleanMessage(body.trim());
      if (!text) return;
      const temp: GroupMessage = {
        id: -Date.now(),
        sender: me,
        body: text,
        createdAt: new Date(),
        pending: true,
      };
      setMessages((m) => [...(m ?? []), temp]);
      const { data, error } = await supabase.from('group_messages').insert({ group_id: groupId, body: text }).select('id, sender, body, created_at').single();
      if (error || !data) {
        setMessages((m) => (m ?? []).filter((x) => x.id !== temp.id));
        throw new Error('Couldn’t send. Check your connection.');
      }
      const r = data as MessageRow;
      setMessages((m) => [
        ...(m ?? []).filter((x) => x.id !== temp.id && x.id !== r.id),
        {
          id: r.id,
          sender: r.sender,
          body: r.body,
          createdAt: new Date(r.created_at),
        },
      ]);
    },
    [groupId, me],
  );

  const remove = useCallback(async (id: number) => {
    setMessages((m) => (m ?? []).filter((x) => x.id !== id));
    await supabase.from('group_messages').delete().eq('id', id);
  }, []);

  return { messages, send, remove };
}

export function groupInviteMessage(name: string, code: string) {
  return `Join our group “${name}” on Saff so we keep our five prayers together. In Saff, go to Chat → Join with a code and enter ${code}.`;
}

/** The latest message in a group's chat, for the preview on the group screen. Live. */
export function useGroupLastMessage(groupId: string, me: string | null) {
  const [last, setLast] = useState<GroupMessage | null | undefined>(undefined);
  useEffect(() => {
    if (!me) return;
    const load = () =>
      supabase
        .from('group_messages')
        .select('id, sender, body, created_at')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(1)
        .then(({ data }) => {
          const r = (data as MessageRow[] | null)?.[0];
          setLast(r ? { id: r.id, sender: r.sender, body: r.body, createdAt: new Date(r.created_at) } : null);
        });
    load();
    const channel = supabase
      .channel(liveTopic(`group-last-${groupId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_messages', filter: `group_id=eq.${groupId}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, me]);
  return last;
}

/** Gently nudge everyone in the group who hasn't prayed this prayer yet. Returns how many were sent. */
export async function nudgeMembers(ids: string[], prayer: PrayerName, prayerDate: string): Promise<number> {
  const results = await Promise.all(ids.map((to) => supabase.from('nudges').insert({ to_user: to, prayer, prayer_date: prayerDate })));
  const sent = results.filter((r) => !r.error).length;
  if (sent === 0 && results.some((r) => r.error?.message.includes('nudge_cooldown'))) throw new Error('You nudged them a moment ago');
  if (sent === 0 && ids.length > 0) throw new Error('Couldn’t send the nudges');
  return sent;
}
