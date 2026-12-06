import { router } from 'expo-router';
import { useEffect } from 'react';

import { useSaff } from '@/features/friends/SaffProvider';
import { pendingMilestone } from '@/features/gardens/milestones';
import { DEV_PREVIEW } from '@/lib/devPreview';

/** On Today: if a garden just reached a new stage, open its celebration once. */
export function useMilestoneCheck(ready: boolean) {
  const { friends } = useSaff();
  useEffect(() => {
    // The web design preview's sample friends would trigger it on every visit.
    if (!ready || DEV_PREVIEW) return;
    const next = pendingMilestone(friends);
    if (!next) return;
    const t = setTimeout(() => router.push({ pathname: '/milestone', params: { id: next.friend.id, day: String(next.day) } }), 900);
    return () => clearTimeout(t);
  }, [ready, friends]);
}
