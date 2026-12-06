import { router } from 'expo-router';

import { useToast } from '@/components/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { primeAvatar } from '@/features/avatar/avatarStore';
import { defaultAvatar, readAvatar } from '@/features/avatar/model';

/** Build or change your avatar. */
export default function AvatarScreen() {
  const { profile, updateProfile } = useAuth();
  const toast = useToast();
  const kind = profile?.gender === 'sister' ? 'sister' : 'brother';
  const initial = readAvatar(profile?.avatar) ?? defaultAvatar(kind);

  return (
    <AvatarEditor
      initial={initial}
      allowKind={!profile?.gender}
      onClose={() => router.back()}
      onSave={async (a) => {
        try {
          await updateProfile({ avatar: a });
          if (profile) primeAvatar(profile.id, a);
          toast.show({ message: 'Avatar saved' });
          router.back();
        } catch {
          toast.show({ message: 'Couldn’t save your avatar. Try again.' });
        }
      }}
    />
  );
}
