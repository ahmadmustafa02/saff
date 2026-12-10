import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { hasBadWords } from '@/features/chat/filter';
import { kv } from '@/features/settings/storage';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { liveTopic, supabase } from '@/lib/supabase';

export type DuaRequest = {
  id: number;
  userId: string;
  name: string;
  body: string;
  createdAt: Date;
  answeredAt: Date | null;
  /** How many friends made dua. */
  count: number;
  madeByMe: boolean;
  /** Who made dua: only filled in on your own requests. */
  madeBy: string[];
  mine: boolean;
};

type Row = {
  id: number;
  user_id: string;
  display_name: string;
  body: string;
  created_at: string;
  answered_at: string | null;
  dua_count: number;
  made_by_me: boolean;
  made_by: string[] | null;
};

export const DUA_MAX = 140;

/** Quick starts for the ask sheet. */
export const DUA_PRESETS = [
  { emoji: '📚', label: 'Exams', text: 'Please make dua for my exams' },
  { emoji: '🤍', label: 'Health', text: 'Please make dua for my health' },
  { emoji: '🏡', label: 'Family', text: 'Please make dua for my family' },
  { emoji: '💼', label: 'Work', text: 'Please make dua for my job search' },
  { emoji: '✈️', label: 'Travel', text: 'Please make dua for my safe travel' },
  { emoji: '🌙', label: 'Iman', text: 'Please make dua that Allah keeps me steadfast' },
] as const;

const ago = (min: number) => new Date(Date.now() - min * 60000);

/** Web dev preview only, so the cards can be checked without an account. */
const DEV_DUAS: DuaRequest[] = DEV_PREVIEW
  ? [
      { id: -1, userId: 'me', name: 'You', body: 'Please make dua for my driving test on Thursday', createdAt: ago(180), answeredAt: null, count: 2, madeByMe: false, madeBy: ['Maryam', 'Yusuf'], mine: true },
      { id: -2, userId: 'dev-maryam', name: 'Maryam', body: 'My nani is in hospital. Please make dua for her shifa 🤍', createdAt: ago(40), answeredAt: null, count: 3, madeByMe: false, madeBy: [], mine: false },
      { id: -3, userId: 'dev-yusuf', name: 'Yusuf', body: 'Please make dua for my exams this week', createdAt: ago(600), answeredAt: null, count: 5, madeByMe: true, madeBy: [], mine: false },
    ]
  : [];

const KIND = 'Please keep it kind. This goes to your whole saff.';

const errorText = (message: string) =>
  message.includes('dua_limit') ? 'You can have 3 open requests at a time' : message.includes('dua_words') ? KIND : 'Couldn’t send. Try again.';

/** Requests you hid or reported stay hidden on this phone. */
const HIDDEN_KEY = 'saff.duas.hidden';
const readHidden = (): number[] => {
  try {
    return JSON.parse(kv.get(HIDDEN_KEY) ?? '[]') as number[];
  } catch {
    return [];
  }
};

/** Dua requests from you and your saff, kept live. */
export function useDuas() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [duas, setDuas] = useState<DuaRequest[]>(DEV_DUAS);
  const [loaded, setLoaded] = useState(!userId);
  const [hidden, setHidden] = useState<number[]>(readHidden);

  const reload = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.rpc('my_duas');
    setLoaded(true);
    if (error || !data) return;
    setDuas(
      (data as Row[]).map((r) => ({
        id: r.id,
        userId: r.user_id,
        name: r.display_name,
        body: r.body,
        createdAt: new Date(r.created_at),
        answeredAt: r.answered_at ? new Date(r.answered_at) : null,
        count: r.dua_count,
        madeByMe: r.made_by_me,
        madeBy: r.made_by ?? [],
        mine: r.user_id === userId,
      })),
    );
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(liveTopic(`duas-${userId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dua_requests' }, () => reload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dua_made' }, () => reload())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reload();
      });
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reload());
    return () => {
      supabase.removeChannel(channel);
      sub.remove();
    };
  }, [userId, reload]);

  const patch = useCallback((id: number, f: (d: DuaRequest) => DuaRequest | null) => {
    setDuas((ds) =>
      ds.flatMap((d) => {
        if (d.id !== id) return [d];
        const next = f(d);
        return next ? [next] : [];
      }),
    );
  }, []);

  const ask = useCallback(
    async (text: string) => {
      const body = text.trim().slice(0, DUA_MAX);
      if (hasBadWords(body)) throw new Error(KIND);
      if (!userId) {
        setDuas((ds) => [{ id: -Date.now(), userId: 'me', name: 'You', body, createdAt: new Date(), answeredAt: null, count: 0, madeByMe: false, madeBy: [], mine: true }, ...ds]);
        return;
      }
      const { error } = await supabase.from('dua_requests').insert({ body });
      if (error) throw new Error(errorText(error.message));
      await reload();
    },
    [userId, reload],
  );

  const makeDua = useCallback(
    async (id: number) => {
      patch(id, (d) => ({ ...d, madeByMe: true, count: d.count + 1 }));
      if (!userId) return;
      const { error } = await supabase.from('dua_made').insert({ request_id: id });
      if (error && !error.message.includes('duplicate')) {
        patch(id, (d) => ({ ...d, madeByMe: false, count: Math.max(0, d.count - 1) }));
        throw new Error('Couldn’t save. Try again.');
      }
    },
    [userId, patch],
  );

  const undoDua = useCallback(
    async (id: number) => {
      patch(id, (d) => ({ ...d, madeByMe: false, count: Math.max(0, d.count - 1) }));
      if (!userId) return;
      await supabase.from('dua_made').delete().match({ request_id: id, user_id: userId });
    },
    [userId, patch],
  );

  const answer = useCallback(
    async (id: number) => {
      patch(id, (d) => ({ ...d, answeredAt: new Date() }));
      if (!userId) return;
      const { error } = await supabase.rpc('answer_dua', { request: id });
      if (error) {
        await reload();
        throw new Error('Couldn’t save. Try again.');
      }
    },
    [userId, reload, patch],
  );

  const remove = useCallback(
    async (id: number) => {
      patch(id, () => null);
      if (!userId) return;
      const { error } = await supabase.from('dua_requests').delete().eq('id', id);
      if (error) {
        await reload();
        throw new Error('Couldn’t remove it. Try again.');
      }
    },
    [userId, reload, patch],
  );

  const hide = useCallback((id: number) => {
    setHidden((h) => {
      const next = [...h.filter((x) => x !== id), id].slice(-200);
      kv.set(HIDDEN_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  /** Report a friend's request to Saff and hide it here. */
  const report = useCallback(
    async (d: DuaRequest) => {
      hide(d.id);
      if (!userId) return;
      const { error } = await supabase.from('reports').insert({ reported: d.userId, reason: `Dua request: ${d.body}`.slice(0, 500), dua_id: d.id });
      if (error) throw new Error('Couldn’t send the report. Try again.');
    },
    [userId, hide],
  );

  const visible = duas.filter((d) => !hidden.includes(d.id));
  return { duas: visible, loaded, ask, makeDua, undoDua, answer, remove, hide, report };
}

/** "Dua requests" notifications toggle. Read on its own so an older database never breaks the profile. */
export function useDuaNotify() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!userId) return;
    supabase
      .from('profiles')
      .select('notify_duas')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data && typeof data.notify_duas === 'boolean') setOn(data.notify_duas);
      });
  }, [userId]);
  const set = useCallback(
    async (value: boolean) => {
      setOn(value);
      if (!userId) return;
      const { error } = await supabase.from('profiles').update({ notify_duas: value }).eq('id', userId);
      if (error) {
        setOn(!value);
        throw new Error('Couldn’t save');
      }
    },
    [userId],
  );
  return [on, set] as const;
}

/** "Just now", "40 min ago", "3 h ago", "2 days ago". */
export function timeAgo(d: Date, now = new Date()): string {
  const min = Math.max(0, Math.round((now.getTime() - d.getTime()) / 60000));
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}
