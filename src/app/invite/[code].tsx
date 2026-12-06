import { Redirect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { parseInvite, pendingInvite } from '@/features/friends/invite';
import { useSettings } from '@/features/settings/SettingsProvider';

/**
 * saff://invite/CODE. Remembers the code and hands over to the right screen for where the
 * person is (sign-up, onboarding or Today); the friend is added once they're in the app.
 */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, profile } = useAuth();
  const { settings } = useSettings();

  const parsed = code ? parseInvite(code) : null;
  if (parsed && parsed !== profile?.invite_code) pendingInvite.set(parsed);

  const target = !session ? '/welcome' : !profile?.username ? '/auth/username' : !settings.onboarded ? '/onboarding' : '/';
  return <Redirect href={target} />;
}
