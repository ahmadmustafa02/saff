import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { AvatarConfig } from '@/features/avatar/model';
import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  gender: 'brother' | 'sister' | null;
  city: string | null;
  invite_code: string;
  notify_friend_prayers: boolean;
  notify_nudges: boolean;
  notify_messages: boolean;
  /** Setup finished on some device; signing in again skips onboarding. */
  onboarded: boolean;
  /** Built avatar recipe (validate with readAvatar before drawing). */
  avatar: AvatarConfig | null;
};

type AuthApi = {
  /** False until the stored session has been read once. */
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'username' | 'display_name' | 'gender' | 'city' | 'notify_friend_prayers' | 'notify_nudges' | 'notify_messages' | 'onboarded' | 'avatar'>>) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthApi | null>(null);

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, gender, city, invite_code, notify_friend_prayers, notify_nudges, notify_messages, onboarded, avatar')
    .eq('id', userId)
    .maybeSingle();
  return (data as Profile | null) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session) setProfile(await fetchProfile(data.session.user.id));
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) return setProfile(null);
      // Never call Supabase inside this callback: it runs while the auth lock is held,
      // so a query here can stall sign-in. Defer it to the next tick.
      setTimeout(() => {
        fetchProfile(next.user.id).then((p) => alive && setProfile(p));
      }, 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session) setProfile(await fetchProfile(session.user.id));
  }, [session]);

  const updateProfile = useCallback<AuthApi['updateProfile']>(
    async (patch) => {
      if (!session) return;
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', session.user.id)
        .select('id, username, display_name, gender, city, invite_code, notify_friend_prayers, notify_nudges, notify_messages, onboarded, avatar')
        .single();
      if (error) throw error;
      setProfile(data as Profile);
    },
    [session],
  );

  const signOut = useCallback(async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    await (require('@/features/notifications/push') as typeof import('@/features/notifications/push')).unregisterPush().catch(() => {});
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ ready, session, profile, refreshProfile, updateProfile, signOut }),
    [ready, session, profile, refreshProfile, updateProfile, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Plain-language versions of Supabase auth errors. */
export function friendlyAuthError(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid login')) return 'Email or password is incorrect.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'That email already has an account. Sign in instead.';
  if (m.includes('email not confirmed')) return 'Confirm your email first. We sent you a code.';
  if (m.includes('password') && m.includes('characters')) return 'Use at least 8 characters for your password.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('token') && (m.includes('expired') || m.includes('invalid'))) return 'That code is wrong or expired. Request a new one.';
  if (m.includes('network') || m.includes('fetch')) return 'No connection. Check your internet and try again.';
  return message || 'Something went wrong. Try again.';
}
