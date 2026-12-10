import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { localDateKey } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export type SaffWeek = {
  /** You plus your friends. */
  members: number;
  /** Prayers that could have been prayed (paused days left out). */
  possible: number;
  onTime: number;
  madeUp: number;
  /** Days on which everyone in the saff prayed all five. */
  fullDays: number;
  /** On-time share per prayer, 0..1. */
  perPrayer: { fajr: number; dhuhr: number; asr: number; maghrib: number; isha: number };
  mine: { onTime: number; possible: number };
  /** The 7 days covered: from..to (the last full week, ending yesterday). */
  from: Date;
  to: Date;
};

type Row = {
  members: number;
  possible: number;
  on_time: number;
  made_up: number;
  full_days: number;
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  fajr_possible: number;
  my_on_time: number;
  my_possible: number;
};

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

function fromRow(r: Row, today: Date): SaffWeek {
  const per = (n: number) => (r.fajr_possible ? n / r.fajr_possible : 0);
  return {
    members: r.members,
    possible: r.possible,
    onTime: r.on_time,
    madeUp: r.made_up,
    fullDays: r.full_days,
    perPrayer: { fajr: per(r.fajr), dhuhr: per(r.dhuhr), asr: per(r.asr), maghrib: per(r.maghrib), isha: per(r.isha) },
    mine: { onTime: r.my_on_time, possible: r.my_possible },
    from: addDays(today, -7),
    to: addDays(today, -1),
  };
}

const DEV_ROW: Row = { members: 4, possible: 140, on_time: 121, made_up: 6, full_days: 3, fajr: 21, dhuhr: 26, asr: 25, maghrib: 27, isha: 22, fajr_possible: 28, my_on_time: 32, my_possible: 35 };

let cache: { key: string; week: SaffWeek | null } | null = null;

/** The last 7 full days for you and your saff together. `null` while loading or if there's nothing yet. */
export function useSaffWeek() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const today = new Date();
  const key = `${userId}-${localDateKey(today)}`;
  const [week, setWeek] = useState<SaffWeek | null>(() =>
    !userId && DEV_PREVIEW ? fromRow(DEV_ROW, today) : cache?.key === key ? cache.week : null,
  );
  const [loaded, setLoaded] = useState(!userId || cache?.key === key);

  useEffect(() => {
    if (!userId || cache?.key === key) return;
    const day = new Date();
    supabase.rpc('saff_week', { today: localDateKey(day) }).then(({ data, error }) => {
      const row = !error ? ((data as Row[] | null)?.[0] ?? null) : null;
      const w = row && row.possible > 0 && row.members > 1 ? fromRow(row, day) : null;
      cache = { key, week: w };
      setWeek(w);
      setLoaded(true);
    });
  }, [userId, key]);

  return { week, loaded };
}

export const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);

/** "1 – 7 Dec" or "28 Nov – 4 Dec". */
export function weekRange(from: Date, to: Date): string {
  const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric' });
  const full = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return from.getMonth() === to.getMonth() ? `${day(from)} – ${full(to)}` : `${full(from)} – ${full(to)}`;
}

/** A warm line for the week, never a scolding one. */
export function recapLine(percent: number): string {
  if (percent >= 90) return 'MashaAllah, a saff standing strong';
  if (percent >= 75) return 'Side by side, most of the way';
  if (percent >= 50) return 'Every prayer together counts';
  return 'A new week, a fresh start together';
}
