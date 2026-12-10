import { useCallback, useState } from 'react';

import { kv } from '@/features/settings/storage';
import { localDateKey } from '@/lib/format';

/** The five fard prayers, plus Witr for those who count it (Hanafi: wajib). */
export const QADA_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'] as const;
export type QadaPrayer = (typeof QADA_PRAYERS)[number];
export type Counts = Record<QadaPrayer, number>;

export const QADA_LABEL: Record<QadaPrayer, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
  witr: 'Witr',
};

export type QadaState = {
  /** Prayers owed when you started (you can edit this later). */
  owed: Counts;
  /** Made up so far. */
  made: Counts;
  witr: boolean;
  /** Days' worth of prayers to make up each day (1 = one of each). */
  goal: number;
  /** Made up per day: date key → count, for "today" and the pace. */
  log: Record<string, number>;
  startedAt: string;
};

const KEY = 'saff.qada';
const ZERO: Counts = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 };

/** Prayers that count for this person: Witr only when they track it. */
export const activePrayers = (s: Pick<QadaState, 'witr'>) => QADA_PRAYERS.filter((p) => p !== 'witr' || s.witr);

const read = (): QadaState | null => {
  try {
    const raw = kv.get(KEY);
    return raw ? (JSON.parse(raw) as QadaState) : null;
  } catch {
    return null;
  }
};

/**
 * The Qada tracker, kept only on this phone: how many old prayers you owe is between you and
 * Allah, so it never goes to the server.
 */
export function useQada() {
  const [state, setState] = useState<QadaState | null>(read);

  const save = useCallback((next: QadaState | null) => {
    setState(next);
    if (next) kv.set(KEY, JSON.stringify(next));
    else kv.remove(KEY);
  }, []);

  const start = useCallback(
    (owed: Counts, witr: boolean, goal = 1) =>
      save({ owed: { ...owed, witr: witr ? owed.witr : 0 }, made: { ...ZERO }, witr, goal, log: {}, startedAt: new Date().toISOString() }),
    [save],
  );

  /** +n (or -n to undo) for some prayers, today. */
  const add = useCallback(
    (prayers: QadaPrayer[], n = 1) => {
      setState((s) => {
        if (!s) return s;
        const made = { ...s.made };
        let changed = 0;
        for (const p of prayers) {
          const next = Math.max(0, Math.min(s.owed[p], made[p] + n));
          changed += next - made[p];
          made[p] = next;
        }
        const today = localDateKey(new Date());
        const log = { ...s.log, [today]: Math.max(0, (s.log[today] ?? 0) + changed) };
        const next = { ...s, made, log };
        kv.set(KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const update = useCallback(
    (patch: Partial<Pick<QadaState, 'owed' | 'goal' | 'witr'>>) => {
      if (!state) return;
      const owed = patch.owed ?? state.owed;
      // Never more made up than owed after an edit.
      const made = Object.fromEntries(QADA_PRAYERS.map((p) => [p, Math.min(state.made[p], owed[p])])) as Counts;
      save({ ...state, ...patch, owed, made });
    },
    [state, save],
  );

  const reset = useCallback(() => save(null), [save]);

  return { state, start, add, update, reset };
}

export function totals(s: QadaState) {
  const ps = activePrayers(s);
  const owed = ps.reduce((n, p) => n + s.owed[p], 0);
  const made = ps.reduce((n, p) => n + s.made[p], 0);
  const left = owed - made;
  const perDay = Math.max(1, s.goal) * ps.length;
  const days = Math.ceil(left / perDay);
  const finish = new Date();
  finish.setDate(finish.getDate() + days);
  const today = s.log[localDateKey(new Date())] ?? 0;
  return { owed, made, left, perDay, days, finish, today, share: owed ? made / owed : 0 };
}

/**
 * Estimate from how long someone didn't pray. Each day misses every prayer (times the share
 * they think they missed), minus period days for sisters, who don't owe those prayers.
 */
export function estimate({
  years,
  months,
  share,
  periodDays,
}: {
  years: number;
  months: number;
  /** 0..1: how many of the prayers back then were missed. */
  share: number;
  /** Average period days a month (sisters), else 0. */
  periodDays: number;
}): number {
  const days = years * 365 + months * 30.4;
  const counted = days * (1 - Math.min(15, periodDays) / 30.4);
  return Math.round(counted * share);
}

/** "2 years, 3 months" style finish distance. */
export function farLabel(days: number): string {
  if (days <= 0) return 'today';
  if (days < 45) return `${days} ${days === 1 ? 'day' : 'days'}`;
  const months = Math.round(days / 30.4);
  if (months < 18) return `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} years, ${m} months` : `${y} years`;
}
