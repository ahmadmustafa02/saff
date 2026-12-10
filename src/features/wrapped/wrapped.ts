import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { ramadanDay } from '@/features/ramadan/hijri';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { localDateKey } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export type WrappedMode = 'year' | 'ramadan';

export type Wrapped = {
  mode: WrappedMode;
  from: Date;
  to: Date;
  /** "2026" or "Ramadan 1448". */
  title: string;
  onTime: number;
  madeUp: number;
  perPrayer: { fajr: number; dhuhr: number; asr: number; maghrib: number; isha: number };
  fullDays: number;
  longestStreak: number;
  /** On-time prayers per day, from..to. */
  days: number[];
  /** On-time prayers per month (year mode). */
  months: { month: Date; n: number }[];
  duasMade: number;
  duasReceived: number;
  nudgesSent: number;
  friends: number;
};

type Row = {
  on_time: number;
  made_up: number;
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  full_days: number;
  longest_streak: number;
  days: number[];
  months: { month: string; n: number }[];
  duas_made: number;
  duas_received: number;
  nudges_sent: number;
  friends: number;
};

const addDays = (d: Date, n: number) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

/** The Ramadan that ends nearest before (or contains) `now`: first and last day, and its Hijri year. */
export function lastRamadan(now: Date, offset = 0): { from: Date; to: Date } | null {
  let d = addDays(now, 0);
  // Walk back to a Ramadan day (at most a year).
  for (let i = 0; i < 400 && ramadanDay(d, offset) === null; i++) d = addDays(d, -1);
  if (ramadanDay(d, offset) === null) return null;
  let from = d;
  while (ramadanDay(addDays(from, -1), offset) !== null) from = addDays(from, -1);
  let to = d;
  while (ramadanDay(addDays(to, 1), offset) !== null) to = addDays(to, 1);
  return { from, to };
}

/**
 * When the recap is "in season": Ramadan from its 27th day until 10 days after Eid, the year
 * from 1 December to 15 January. `null` the rest of the time (it's still open from You).
 */
export function wrappedSeason(now: Date, offset = 0): WrappedMode | null {
  const rd = ramadanDay(now, offset);
  if (rd !== null && rd >= 27) return 'ramadan';
  const r = lastRamadan(addDays(now, -10), offset);
  if (r && rd === null && now >= r.to && addDays(r.to, 11) > now) return 'ramadan';
  const m = now.getMonth();
  if (m === 11 || (m === 0 && now.getDate() <= 15)) return 'year';
  return null;
}

/** The dates a recap covers. Year: this year so far (or all of last year in early January). */
export function wrappedRange(mode: WrappedMode, now: Date, offset = 0): { from: Date; to: Date; title: string } {
  if (mode === 'ramadan') {
    const r = lastRamadan(now, offset) ?? { from: addDays(now, -29), to: now };
    const to = r.to > now ? addDays(now, 0) : r.to;
    const hy = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric' }).format(r.from).replace(/\D/g, '');
    return { from: r.from, to, title: hy ? `Ramadan ${hy}` : 'Ramadan' };
  }
  const year = now.getMonth() === 0 && now.getDate() <= 15 ? now.getFullYear() - 1 : now.getFullYear();
  const end = new Date(year, 11, 31);
  return { from: new Date(year, 0, 1), to: end > now ? addDays(now, 0) : end, title: String(year) };
}

function fromRow(r: Row, mode: WrappedMode, range: { from: Date; to: Date; title: string }): Wrapped {
  return {
    mode,
    ...range,
    onTime: r.on_time,
    madeUp: r.made_up,
    perPrayer: { fajr: r.fajr, dhuhr: r.dhuhr, asr: r.asr, maghrib: r.maghrib, isha: r.isha },
    fullDays: r.full_days,
    longestStreak: r.longest_streak,
    days: r.days,
    months: r.months.map((m) => ({ month: new Date(`${m.month}T00:00:00`), n: m.n })),
    duasMade: r.duas_made,
    duasReceived: r.duas_received,
    nudgesSent: r.nudges_sent,
    friends: r.friends,
  };
}

/** Sample data for the web preview: a believable year that grows steadier over time. */
function devRow(from: Date, to: Date): Row {
  const n = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const days = Array.from({ length: n }, (_, i) => {
    const steady = 0.45 + 0.5 * (i / n);
    return Math.min(5, Math.max(0, Math.round(5 * steady + (rnd() - 0.5) * 3)));
  });
  const onTime = days.reduce((a, b) => a + b, 0);
  const monthMap = new Map<string, number>();
  days.forEach((v, i) => {
    const d = addDays(from, i);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    monthMap.set(k, (monthMap.get(k) ?? 0) + v);
  });
  return {
    on_time: onTime,
    made_up: Math.round(n * 0.4),
    fajr: Math.round(onTime * 0.16),
    dhuhr: Math.round(onTime * 0.21),
    asr: Math.round(onTime * 0.2),
    maghrib: Math.round(onTime * 0.23),
    isha: Math.round(onTime * 0.2),
    full_days: days.filter((v) => v === 5).length,
    longest_streak: Math.min(n, 23),
    days,
    months: [...monthMap].map(([month, v]) => ({ month, n: v })),
    duas_made: 64,
    duas_received: 41,
    nudges_sent: 118,
    friends: 6,
  };
}

const cache = new Map<string, Wrapped | null>();

/** Your year (or Ramadan) in prayers. `null` while loading or when there's nothing yet. */
export function useWrapped(mode: WrappedMode, offset = 0) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const now = new Date();
  const range = wrappedRange(mode, now, offset);
  const key = `${userId}-${mode}-${localDateKey(range.from)}-${localDateKey(range.to)}`;
  const [data, setData] = useState<Wrapped | null>(() =>
    !userId && DEV_PREVIEW ? fromRow(devRow(range.from, range.to), mode, range) : (cache.get(key) ?? null),
  );
  const [loaded, setLoaded] = useState(!userId || cache.has(key));

  useEffect(() => {
    if (!userId || cache.has(key)) return;
    const r = wrappedRange(mode, new Date(), offset);
    supabase.rpc('my_year', { from_day: localDateKey(r.from), to_day: localDateKey(r.to) }).then(({ data: row, error }) => {
      const w = !error && row && (row as Row).on_time + (row as Row).made_up > 0 ? fromRow(row as Row, mode, r) : null;
      cache.set(key, w);
      setData(w);
      setLoaded(true);
    });
  }, [userId, key, mode, offset]);

  return { data, loaded };
}

/** The best month by on-time prayers (year mode). */
export function bestMonth(w: Wrapped) {
  return w.months.reduce<{ month: Date; n: number } | null>((best, m) => (!best || m.n > best.n ? m : best), null);
}

/** Days from..to that are in the range (for share math). */
export const rangeDays = (w: Wrapped) => w.days.length;

/** Warm, never scolding. */
export function yearLine(share: number): string {
  if (share >= 0.9) return 'MashaAllah. A year built on salah.';
  if (share >= 0.7) return 'Most of your prayers, on time. Keep going.';
  if (share >= 0.4) return 'Every prayer you stood for counts.';
  return 'Every return to the mat is a victory.';
}
