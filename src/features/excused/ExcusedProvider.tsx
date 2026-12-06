import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { useSettings } from '@/features/settings/SettingsProvider';
import { localDateKey } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export type PauseKind = 'haid' | 'nifas';

export type Pause = {
  id: number;
  kind: PauseKind;
  start: string;
  /** Last paused day (inclusive); the server sets it to the madhab's maximum. */
  end: string;
};

type ExcusedApi = {
  /** Only sisters see excused mode. */
  available: boolean;
  /** The pause covering today, if any. */
  current: Pause | null;
  /** When the last period ended (for the 15-day purity gap). */
  lastEnded: string | null;
  start: (kind: PauseKind) => Promise<void>;
  end: () => Promise<void>;
};

const ExcusedContext = createContext<ExcusedApi | null>(null);

function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
}

export function dayOfPause(p: Pause, today = localDateKey(new Date())) {
  return daysBetween(p.start, today) + 1;
}

export function pauseLength(p: Pause) {
  return daysBetween(p.start, p.end) + 1;
}

async function fetchPauses(userId: string): Promise<Pause[]> {
  const { data } = await supabase
    .from('pauses')
    .select('id, kind, start_date, end_date')
    .eq('user_id', userId)
    .order('start_date', { ascending: false })
    .limit(5);
  return (data ?? []).map((r) => ({ id: r.id as number, kind: r.kind as PauseKind, start: r.start_date as string, end: r.end_date as string }));
}

/**
 * Private excused mode. The server only stores "paused from X to Y" (no reason);
 * friends see a neutral "Paused". Streaks freeze instead of breaking.
 */
export function ExcusedProvider({ children }: { children: ReactNode }) {
  const { session, profile } = useAuth();
  const { settings } = useSettings();
  const userId = session?.user.id ?? null;
  const available = profile?.gender === 'sister';
  const [pauses, setPauses] = useState<Pause[]>([]);
  const [today, setToday] = useState(() => localDateKey(new Date()));

  const load = useCallback(async () => {
    if (!userId) return;
    setPauses(await fetchPauses(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId || !available) return;
    fetchPauses(userId).then(setPauses);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setToday(localDateKey(new Date()));
      fetchPauses(userId).then(setPauses);
    });
    return () => sub.remove();
  }, [userId, available]);

  const start = useCallback(
    async (kind: PauseKind) => {
      const { error } = await supabase.rpc('start_pause', { kind, madhab: settings.madhab, today: localDateKey(new Date()) });
      if (error) throw new Error(error.message.includes('15 days') ? 'A new period can only start 15 days after the last one ended.' : error.message.includes('already') ? 'You’re already paused.' : 'Couldn’t pause. Try again.');
      await load();
    },
    [settings.madhab, load],
  );

  const end = useCallback(async () => {
    const { error } = await supabase.rpc('end_pause', { today: localDateKey(new Date()) });
    if (error) throw new Error('Couldn’t end the pause. Try again.');
    await load();
  }, [load]);

  const visible = available && userId ? pauses : [];
  const current = visible.find((p) => p.start <= today && p.end >= today) ?? null;
  const lastEnded = visible.find((p) => p.kind === 'haid' && p.end < today)?.end ?? null;

  const value = useMemo(() => ({ available, current, lastEnded, start, end }), [available, current, lastEnded, start, end]);
  return <ExcusedContext.Provider value={value}>{children}</ExcusedContext.Provider>;
}

export function useExcused(): ExcusedApi {
  const ctx = useContext(ExcusedContext);
  if (!ctx) throw new Error('useExcused must be used inside <ExcusedProvider>');
  return ctx;
}
