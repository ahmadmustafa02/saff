import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { currentPrayerDayKey } from '@/features/prayer/times';
import { useToday } from '@/features/today/TodayProvider';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { supabase } from '@/lib/supabase';

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayBefore = (k: string) => {
  const d = new Date(`${k}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return key(d);
};

/**
 * Your own streak, for your own garden: days in a row you prayed all five, with the same rules as
 * a friend streak. Four of five still counts (one missed prayer a day is forgiven), excused days pause it, and today only
 * adds once it's complete; it never breaks the streak while it's still going.
 */
// The last answer per account, shared by every screen, so a tab opened later shows it at once.
let last: { userId: string; state: { streak: number; hadGarden: boolean } } | null = null;

export function useMyStreak() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const { sent } = useToday();
  const sentToday = Object.keys(sent).length;
  const [state, setState] = useState<{ streak: number; hadGarden: boolean } | null>(() => (userId && last?.userId === userId ? last.state : null));

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    (async () => {
      const since = new Date();
      since.setDate(since.getDate() - 400);
      const [{ data: logs }, { data: pauses }] = await Promise.all([
        supabase.from('prayer_logs').select('prayer_date').eq('user_id', userId).gte('prayer_date', key(since)),
        supabase.from('pauses').select('start_date, end_date').eq('user_id', userId),
      ]);
      if (stale || !logs) return;
      const counts = new Map<string, number>();
      for (const r of logs) counts.set(r.prayer_date as string, (counts.get(r.prayer_date as string) ?? 0) + 1);
      const paused = (d: string) => (pauses ?? []).some((p) => d >= (p.start_date as string) && d <= (p.end_date as string));

      const today = currentPrayerDayKey();
      let streak = 0;
      // Today counts only when it's done; otherwise start from yesterday.
      let d = (counts.get(today) ?? 0) >= 4 ? today : dayBefore(today);
      for (let i = 0; i < 400; i++, d = dayBefore(d)) {
        const n = counts.get(d) ?? 0;
        if (n >= 4) streak++;
        else if (paused(d)) continue;
        else break;
      }
      const hadGarden = [...counts.values()].some((n) => n >= 5);
      last = { userId, state: { streak, hadGarden } };
      setState(last.state);
    })();
    return () => {
      stale = true;
    };
    // Re-count when today's ticks change.
  }, [userId, sentToday]);

  return DEV_PREVIEW && !userId ? { streak: 41, hadGarden: true } : state;
}
