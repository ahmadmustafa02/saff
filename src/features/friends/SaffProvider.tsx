import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { currentPrayerDayKey, type PrayerName } from '@/features/prayer/times';
import { DEV_FRIENDS } from '@/lib/devPreview';
import { localDateKey } from '@/lib/format';
import { liveTopic, supabase } from '@/lib/supabase';

export type SaffFriend = {
  id: string;
  name: string;
  city: string | null;
  /** Days in a row you both sent all five on time. */
  streak: number;
  username: string | null;
  /** On an excused pause today (friends never see why). */
  paused: boolean;
  /** We've had a full day together before: a 0 streak means the garden is in winter. */
  hadGarden: boolean;
  /** When we became friends (orders gardens: oldest first on a tie). */
  since: Date;
  /** Today's snaps: prayer → time sent. */
  sent: Partial<Record<PrayerName, Date>>;
  /** Of today's prayers, the ones made up after their time (qada). */
  madeUp?: PrayerName[];
};

type Row = {
  friend_id: string;
  display_name: string;
  username: string | null;
  city: string | null;
  streak: number | null;
  paused: boolean | null;
  had_garden: boolean | null;
  since: string;
  sent_today: PrayerName[];
  sent_times: string[];
  made_up_today?: PrayerName[];
};

type SaffApi = {
  friends: SaffFriend[];
  loading: boolean;
  reload: () => Promise<void>;
  /** Adding by @username sends a request (or connects you if they already asked). */
  addFriend: (username: string) => Promise<{ name: string; status: 'requested' | 'friends' | 'already' }>;
  requests: FriendRequest[];
  respond: (userId: string, accept: boolean) => Promise<void>;
  cancelRequest: (userId: string) => Promise<void>;
  addFriendByCode: (code: string) => Promise<SaffFriend['name']>;
  nudge: (friendId: string, prayer: PrayerName, date: Date, message?: string) => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  undoNudge: (friendId: string, prayer: PrayerName, date: Date) => Promise<void>;
};

export type FriendRequest = { userId: string; name: string; username: string | null; incoming: boolean };

const SaffContext = createContext<SaffApi | null>(null);
const NO_FRIENDS: SaffFriend[] = [];
const NO_REQUESTS: FriendRequest[] = [];

/** Your saff (friends), today's snaps and pair streaks, kept live with Supabase Realtime. */
export function SaffProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [friends, setFriends] = useState<SaffFriend[]>([]);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [dayKey, setDayKey] = useState(() => currentPrayerDayKey());
  // A new account starts loading again, so Home shows placeholders rather than "empty".
  const [loadedFor, setLoadedFor] = useState<string | null>(userId);
  if (loadedFor !== userId) {
    setLoadedFor(userId);
    setLoading(true);
    setFriends([]);
  }

  const reload = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.rpc('my_saff', { today: dayKey });
    setLoading(false);
    if (error || !data) return;
    setFriends(
      (data as Row[]).map((r) => ({
        id: r.friend_id,
        name: r.display_name || 'Friend',
        username: r.username,
        city: r.city,
        streak: r.streak ?? 0,
        paused: !!r.paused,
        hadGarden: !!r.had_garden,
        since: new Date(r.since),
        sent: Object.fromEntries(r.sent_today.map((p, i) => [p, new Date(r.sent_times[i])])),
        madeUp: r.made_up_today ?? [],
      })),
    );
  }, [userId, dayKey]);

  const loadRequests = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.rpc('my_friend_requests');
    setRequests(
      ((data as { user_id: string; display_name: string; username: string | null; incoming: boolean }[] | null) ?? []).map((r) => ({
        userId: r.user_id,
        name: r.display_name || (r.username ? `@${r.username}` : 'Someone'),
        username: r.username,
        incoming: r.incoming,
      })),
    );
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    // Any snap by me or a friend (RLS limits what we receive) refreshes the list.
    const channel = supabase
      .channel(liveTopic(`saff-${userId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prayer_logs' }, () => reload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_requests' }, () => {
        loadRequests();
        reload();
      })
      // Load once the live channel is ready, so no change can slip between load and subscribe.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          reload();
          loadRequests();
        }
      });
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setDayKey(currentPrayerDayKey());
      reload();
      loadRequests();
    });
    return () => {
      supabase.removeChannel(channel);
      sub.remove();
    };
  }, [userId, reload, loadRequests]);

  const addFriend = useCallback(
    async (username: string) => {
      const { data, error } = await supabase.rpc('add_friend_by_username', { handle: username });
      if (error)
        throw new Error(
          error.message.includes('No one')
            ? 'No one has that username'
            : error.message.includes('That is you')
              ? 'That’s your own username'
              : 'Couldn’t add them. Try again.',
        );
      await Promise.all([reload(), loadRequests()]);
      const row = (data as { display_name: string; status: 'requested' | 'friends' | 'already' }[] | null)?.[0];
      return { name: row?.display_name || `@${username}`, status: row?.status ?? 'requested' };
    },
    [reload, loadRequests],
  );

  const respond = useCallback(
    async (requester: string, accept: boolean) => {
      setRequests((rs) => rs.filter((r) => r.userId !== requester));
      const { error } = await supabase.rpc('respond_friend_request', { requester, accept });
      if (error) {
        await loadRequests();
        throw new Error('Couldn’t update the request. Try again.');
      }
      await reload();
    },
    [reload, loadRequests],
  );

  const cancelRequest = useCallback(
    async (target: string) => {
      if (!userId) return;
      setRequests((rs) => rs.filter((r) => r.userId !== target));
      await supabase.from('friend_requests').delete().match({ from_user: userId, to_user: target });
    },
    [userId],
  );

  const addFriendByCode = useCallback(
    async (code: string) => {
      const { data, error } = await supabase.rpc('add_friend_by_code', { code });
      if (error)
        throw new Error(
          error.message.includes('No one')
            ? 'That code doesn’t match anyone'
            : error.message.includes('your own')
              ? 'That’s your own code'
              : 'Couldn’t add them. Try again.',
        );
      await reload();
      const row = (data as { display_name: string }[] | null)?.[0];
      return row?.display_name || 'Your friend';
    },
    [reload],
  );

  const nudge = useCallback(async (friendId: string, prayer: PrayerName, date: Date, message?: string) => {
    const { error } = await supabase.from('nudges').insert({ to_user: friendId, prayer, prayer_date: localDateKey(date), message: message ?? null });
    if (error) throw new Error(error.message.includes('nudge_cooldown') ? 'You can nudge again in a few minutes' : 'Couldn’t send the nudge');
  }, []);

  const removeFriend = useCallback(
    async (friendId: string) => {
      const { error } = await supabase.rpc('remove_friend', { target: friendId });
      if (error) throw new Error('Couldn’t remove them. Try again.');
      await reload();
    },
    [reload],
  );

  const undoNudge = useCallback(
    async (friendId: string, prayer: PrayerName, date: Date) => {
      if (!userId) return;
      // Only the nudge just sent (there can be earlier ones for the same prayer).
      await supabase
        .from('nudges')
        .delete()
        .match({ from_user: userId, to_user: friendId, prayer, prayer_date: localDateKey(date) })
        .gte('created_at', new Date(Date.now() - 5 * 60 * 1000).toISOString());
    },
    [userId],
  );

  const visible = userId ? friends : DEV_FRIENDS.length ? DEV_FRIENDS : NO_FRIENDS;
  const value = useMemo(
    () => ({
      friends: visible,
      loading,
      reload,
      addFriend,
      addFriendByCode,
      nudge,
      undoNudge,
      removeFriend,
      requests: userId ? requests : NO_REQUESTS,
      respond,
      cancelRequest,
    }),
    [visible, loading, reload, addFriend, addFriendByCode, nudge, undoNudge, removeFriend, userId, requests, respond, cancelRequest],
  );
  return <SaffContext.Provider value={value}>{children}</SaffContext.Provider>;
}

export function useSaff(): SaffApi {
  const ctx = useContext(SaffContext);
  if (!ctx) throw new Error('useSaff must be used inside <SaffProvider>');
  return ctx;
}
