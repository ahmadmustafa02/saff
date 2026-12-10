import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { cancelClosingReminder } from '@/features/notifications/prayerNotifications';
import { currentPrayerDayKey, type PrayerName, type PrayerWindow } from '@/features/prayer/times';
import { useNow } from '@/features/prayer/usePrayerDay';
import { useSettings } from '@/features/settings/SettingsProvider';
import { kv } from '@/features/settings/storage';
import { DEV_SENT } from '@/lib/devPreview';
import { localDateKey } from '@/lib/format';
import { supabase } from '@/lib/supabase';

/**
 * My snaps for today, backed by `prayer_logs`. Updates are optimistic: the ring fills
 * immediately and rolls back if the server rejects the snap (e.g. outside the window).
 */
type TodayState = {
  sent: Partial<Record<PrayerName, Date>>;
  /** Today's prayers that were made up after their time (qada), not prayed on time. */
  madeUp: PrayerName[];
  /** Scans saved on this phone that haven't reached the server yet (no internet). */
  pending: PrayerName[];
  /** `queued` means there was no internet: the scan is kept and sent once the phone is online. */
  markSent: (window: PrayerWindow, opts?: { madeUp?: boolean }) => Promise<{ at: Date; queued: boolean }>;
  unmarkSent: (window: PrayerWindow) => Promise<void>;
};

const TodayContext = createContext<TodayState | null>(null);

/** A scan waiting to be sent. Kept on the phone so it survives the app closing. */
type Queued = { prayer: PrayerName; prayer_date: string; window_start: string; window_end: string; sent_at: string; made_up?: boolean };
const QUEUE_KEY = 'saff.offlineScans';
const readQueue = (): Queued[] => {
  try {
    return JSON.parse(kv.get(QUEUE_KEY) ?? '[]') as Queued[];
  } catch {
    return [];
  }
};
const writeQueue = (q: Queued[]) => (q.length ? kv.set(QUEUE_KEY, JSON.stringify(q)) : kv.remove(QUEUE_KEY));

type InsertResult = 'ok' | 'offline' | 'rejected';
/** Postgres errors have a code; a dropped connection doesn't. A duplicate means it's already there. */
async function insertScan(row: Queued): Promise<{ result: InsertResult; at?: Date; message?: string }> {
  const { data, error } = await supabase.from('prayer_logs').insert(row).select('sent_at').single();
  if (!error) return { result: 'ok', at: new Date(data.sent_at as string) };
  if (error.code === '23505') return { result: 'ok', at: new Date(row.sent_at) };
  if (!error.code || /network|fetch|timeout/i.test(error.message)) return { result: 'offline' };
  return { result: 'rejected', message: error.message };
}
const EMPTY: TodayState['sent'] = {};
const NONE: PrayerName[] = [];

export function TodayProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [sent, setSent] = useState<TodayState['sent']>({});
  const [madeUp, setMadeUp] = useState<PrayerName[]>([]);
  // The prayer day (Fajr to Fajr): checked every half minute so the ticks roll over at Fajr.
  const { prayer } = useSettings();
  const tick = useNow(30000);
  const dayKey = currentPrayerDayKey(tick);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    supabase
      .from('prayer_logs')
      .select('prayer, sent_at, made_up')
      .eq('user_id', userId)
      .eq('prayer_date', dayKey)
      .then(({ data }) => {
        if (!data || stale) return;
        const fromServer = Object.fromEntries(data.map((r) => [r.prayer as PrayerName, new Date(r.sent_at as string)]));
        // Scans still waiting to be sent keep their tick.
        const waiting = Object.fromEntries(
          readQueue()
            .filter((q) => q.prayer_date === dayKey)
            .map((q) => [q.prayer, new Date(q.sent_at)]),
        );
        setSent({ ...waiting, ...fromServer });
        setMadeUp([
          ...data.filter((r) => r.made_up).map((r) => r.prayer as PrayerName),
          ...readQueue()
            .filter((q) => q.prayer_date === dayKey && q.made_up)
            .map((q) => q.prayer),
        ]);
      });
    return () => {
      stale = true;
    };
  }, [userId, dayKey, prayer]);

  const [pending, setPending] = useState<PrayerName[]>(() => readQueue().map((q) => q.prayer));
  const flushing = useRef(false);

  /** Try to send any scans kept while offline. */
  const flush = useCallback(async () => {
    if (flushing.current || !userId) return;
    const queue = readQueue();
    if (!queue.length) return;
    flushing.current = true;
    const left: Queued[] = [];
    for (const row of queue) {
      const r = await insertScan(row);
      if (r.result === 'offline') left.push(row);
      else if (r.result === 'ok' && row.prayer_date === dayKey && r.at) setSent((s) => ({ ...s, [row.prayer]: r.at }));
      // Rejected (too old, window check): drop it; the tick goes away on the next fetch.
    }
    writeQueue(left);
    setPending(left.map((q) => q.prayer));
    flushing.current = false;
  }, [userId, dayKey]);

  // Retry every half minute and whenever the app comes back to the front.
  useEffect(() => {
    const first = setTimeout(flush, 0);
    const timer = setInterval(flush, 30000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && flush());
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, [flush]);

  const markSent = useCallback(async (w: PrayerWindow, opts?: { madeUp?: boolean }) => {
    const optimistic = new Date();
    const made = !!opts?.madeUp;
    setSent((s) => ({ ...s, [w.name]: optimistic }));
    if (made) setMadeUp((m) => (m.includes(w.name) ? m : [...m, w.name]));
    const row: Queued = {
      prayer: w.name,
      prayer_date: localDateKey(w.start),
      window_start: w.start.toISOString(),
      window_end: w.end.toISOString(),
      sent_at: optimistic.toISOString(),
      ...(made ? { made_up: true } : null),
    };
    const r = await insertScan(row);
    if (r.result === 'offline') {
      // No internet: keep the tick and the real scan time, send it later.
      const queue = [...readQueue().filter((q) => !(q.prayer === row.prayer && q.prayer_date === row.prayer_date)), row];
      writeQueue(queue);
      setPending(queue.map((q) => q.prayer));
      cancelClosingReminder(w.start, w.name).catch(() => {});
      return { at: optimistic, queued: true };
    }
    if (r.result === 'rejected') {
      setSent((s) => {
        const next = { ...s };
        delete next[w.name];
        return next;
      });
      if (made) setMadeUp((m) => m.filter((p) => p !== w.name));
      if (made) throw new Error('Couldn’t save your make-up. Try again.');
      throw new Error(r.message?.includes('check') ? 'This prayer’s window has closed.' : 'Couldn’t send your scan. Try again.');
    }
    cancelClosingReminder(w.start, w.name).catch(() => {});
    const at = r.at ?? optimistic;
    setSent((s) => ({ ...s, [w.name]: at }));
    return { at, queued: false };
  }, []);

  const unmarkSent = useCallback(
    async (w: PrayerWindow) => {
      setMadeUp((m) => m.filter((p) => p !== w.name));
      setSent((s) => {
        const next = { ...s };
        delete next[w.name];
        return next;
      });
      if (userId)
        await supabase
          .from('prayer_logs')
          .delete()
          .match({ user_id: userId, prayer: w.name, prayer_date: localDateKey(w.start) });
    },
    [userId],
  );

  // Signed out: show nothing, without a reset render.
  const visible = userId ? sent : (DEV_SENT ?? EMPTY);
  const visibleMadeUp = userId ? madeUp : NONE;
  const value = useMemo(
    () => ({ sent: visible, madeUp: visibleMadeUp, pending, markSent, unmarkSent }),
    [visible, visibleMadeUp, pending, markSent, unmarkSent],
  );
  return <TodayContext.Provider value={value}>{children}</TodayContext.Provider>;
}

export function useToday(): TodayState {
  const ctx = useContext(TodayContext);
  if (!ctx) throw new Error('useToday must be used inside <TodayProvider>');
  return ctx;
}
