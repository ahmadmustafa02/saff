import { useCallback, useEffect, useState } from 'react';

import { cleanMessage } from '@/features/chat/filter';
import { liveTopic, supabase } from '@/lib/supabase';
import { DEV_CHATS, DEV_PREVIEW, devThread } from '@/lib/devPreview';

export type ChatSummary = {
  friendId: string;
  name: string;
  username: string | null;
  lastBody: string | null;
  lastAt: Date | null;
  lastFromMe: boolean;
  unread: number;
};

export type Message = {
  id: number;
  sender: string;
  recipient: string;
  body: string;
  createdAt: Date;
  readAt: Date | null;
  /** Shown before the server confirms it. */
  pending?: boolean;
};

type ChatRow = {
  friend_id: string;
  display_name: string;
  username: string | null;
  last_body: string | null;
  last_at: string | null;
  last_from_me: boolean;
  unread: number;
};

type MessageRow = { id: number; sender: string; recipient: string; body: string; created_at: string; read_at: string | null };

const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  sender: r.sender,
  recipient: r.recipient,
  body: r.body,
  createdAt: new Date(r.created_at),
  readAt: r.read_at ? new Date(r.read_at) : null,
});

async function fetchChats(): Promise<ChatSummary[]> {
  const { data } = await supabase.rpc('my_chats');
  return ((data as ChatRow[] | null) ?? []).map((r) => ({
    friendId: r.friend_id,
    name: r.display_name || (r.username ? `@${r.username}` : 'Friend'),
    username: r.username,
    lastBody: r.last_body,
    lastAt: r.last_at ? new Date(r.last_at) : null,
    lastFromMe: r.last_from_me,
    unread: r.unread,
  }));
}

/** Every friend with the latest message and unread count, kept live. */
// The last list per account, so coming back to Chat shows it at once instead of loading again.
let lastChats: { userId: string; chats: ChatSummary[] } | null = null;

export function useChatList(userId: string | null) {
  const [chats, setChatsState] = useState<ChatSummary[] | null>(() => (userId && lastChats?.userId === userId ? lastChats.chats : null));

  useEffect(() => {
    if (!userId) return;
    const setChats = (next: ChatSummary[]) => {
      lastChats = { userId, chats: next };
      setChatsState(next);
    };
    const channel = supabase
      .channel(liveTopic(`chats-${userId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        fetchChats().then(setChats);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') fetchChats().then(setChats);
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return DEV_PREVIEW && !userId ? DEV_CHATS : chats;
}

async function fetchThread(me: string, friend: string): Promise<Message[]> {
  const { data } = await supabase
    .from('messages')
    .select('id, sender, recipient, body, created_at, read_at')
    .or(`and(sender.eq.${me},recipient.eq.${friend}),and(sender.eq.${friend},recipient.eq.${me})`)
    .order('created_at', { ascending: false })
    .limit(200);
  return ((data as MessageRow[] | null) ?? []).map(toMessage).reverse();
}

async function markRead(me: string, friend: string) {
  await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('sender', friend).eq('recipient', me).is('read_at', null);
}

/** One conversation, live, with optimistic sending. */
/** Last messages seen per chat, so reopening a chat shows them at once instead of a spinner. */
const threadCache = new Map<string, Message[]>();

export function useThread(me: string | null, friend: string) {
  const [messages, setMessages] = useState<Message[] | null>(() => threadCache.get(friend) ?? null);
  useEffect(() => {
    if (messages) threadCache.set(friend, messages.filter((m) => !m.pending));
  }, [messages, friend]);

  useEffect(() => {
    if (!me) return;
    const refresh = () =>
      fetchThread(me, friend).then((m) => {
        setMessages(m);
        markRead(me, friend).catch(() => {});
      });
    const channel = supabase
      .channel(liveTopic(`thread-${me}-${friend}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        const row = (payload.new ?? payload.old) as Partial<MessageRow>;
        const inThread =
          (row.sender === me && row.recipient === friend) || (row.sender === friend && row.recipient === me) || payload.eventType === 'DELETE';
        if (inThread) refresh();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') refresh();
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, friend]);

  const send = useCallback(
    async (body: string) => {
      if (!me) return;
      const text = cleanMessage(body.trim());
      if (!text) return;
      const temp: Message = { id: -Date.now(), sender: me, recipient: friend, body: text, createdAt: new Date(), readAt: null, pending: true };
      setMessages((m) => [...(m ?? []), temp]);
      const { data, error } = await supabase.from('messages').insert({ recipient: friend, body: text }).select('id, sender, recipient, body, created_at, read_at').single();
      if (error || !data) {
        setMessages((m) => (m ?? []).filter((x) => x.id !== temp.id));
        throw new Error('Couldn’t send. Check your connection.');
      }
      const saved = toMessage(data as MessageRow);
      setMessages((m) => {
        const rest = (m ?? []).filter((x) => x.id !== temp.id && x.id !== saved.id);
        return [...rest, saved];
      });
    },
    [me, friend],
  );

  const remove = useCallback(async (id: number) => {
    setMessages((m) => (m ?? []).filter((x) => x.id !== id));
    await supabase.from('messages').delete().eq('id', id);
  }, []);

  return { messages: DEV_PREVIEW && me === 'me' ? devThread(friend) : messages, send, remove };
}

export async function reportUser(userId: string, reason: string, messageId?: number) {
  const { error } = await supabase.from('reports').insert({ reported: userId, reason, message_id: messageId ?? null });
  if (error) throw new Error('Couldn’t send the report. Try again.');
}

export async function blockUser(userId: string) {
  const { error } = await supabase.rpc('block_user', { target: userId });
  if (error) throw new Error('Couldn’t block them. Try again.');
}

export function formatChatTime(d: Date, now = new Date()) {
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const diffDays = (now.getTime() - d.getTime()) / 86400000;
  if (diffDays < 6) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
