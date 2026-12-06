import { useEffect } from 'react';

import { useToast } from '@/components/Toast';
import { pendingInvite } from '@/features/friends/invite';
import { useSaff } from '@/features/friends/SaffProvider';

/** Adds the friend from an invite link opened before sign-up, once the person reaches Today. */
export function usePendingInvite() {
  const { addFriendByCode } = useSaff();
  const toast = useToast();

  useEffect(() => {
    const code = pendingInvite.get();
    if (!code) return;
    pendingInvite.clear();
    addFriendByCode(code)
      .then((name) => toast.show({ message: `${name} is in your saff` }))
      .catch((e: Error) => toast.show({ message: e.message }));
  }, [addFriendByCode, toast]);
}
