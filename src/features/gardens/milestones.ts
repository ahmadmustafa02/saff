import { kv } from '@/features/settings/storage';

import type { SaffFriend } from '@/features/friends/SaffProvider';

/** Days that get a celebration: every new garden stage. */
export const MILESTONES = [3, 7, 30, 40, 100, 365] as const;

const key = (friendId: string) => `saff.milestone.${friendId}`;

function reached(streak: number) {
  let m = 0;
  for (const d of MILESTONES) if (streak >= d) m = d;
  return m;
}

/** The first friendship that reached a milestone we haven't celebrated yet. */
export function pendingMilestone(friends: SaffFriend[]): { friend: SaffFriend; day: number } | null {
  for (const f of friends) {
    const m = reached(f.streak);
    if (!m) continue;
    const seen = Number(kv.get(key(f.id)) ?? 0);
    if (m > seen) return { friend: f, day: m };
  }
  return null;
}

export function markMilestoneSeen(friendId: string, day: number) {
  kv.set(key(friendId), String(day));
}

export const MILESTONE_COPY: Record<number, { title: string; body: string }> = {
  3: { title: 'A sprout!', body: 'Three days of all five, together. Something is growing.' },
  7: { title: 'A sapling', body: 'A full week side by side. Your garden has roots now.' },
  30: { title: 'A real tree', body: 'Thirty days. That’s a habit you built together.' },
  40: { title: 'It’s blossoming', body: 'Forty days of praying together. Your garden is in bloom.' },
  100: { title: 'A whole garden', body: 'One hundred days. New trees are growing around yours.' },
  365: { title: 'An orchard', body: 'A full year of praying side by side. MashaAllah.' },
};
