import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

const exchanges = new Map<string, Promise<void>>();

/**
 * Trade the one-time code from the redirect for a session. The same code can arrive twice
 * (from the browser session and from the app's deep link), so each code is exchanged once.
 */
export function finishOAuth(code: string): Promise<void> {
  let p = exchanges.get(code);
  if (!p) {
    p = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) {
        console.warn('[auth] code exchange failed:', error.message);
        throw new Error('Couldn’t finish signing in with Google. Try again.');
      }
    });
    exchanges.set(code, p);
  }
  return p;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Google sign-in took too long. Try again.')), ms)),
  ]);
}

/**
 * Google sign-in through Supabase in the system browser (works in Expo Go and real builds).
 * Returns false if the person closed the browser.
 */
export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) throw new Error('Couldn’t open Google sign-in. Try again.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;

  const url = new URL(result.url);
  const code = url.searchParams.get('code');
  if (!code) {
    const reason = url.searchParams.get('error_description');
    console.warn('[auth] Google redirect had no code:', result.url);
    throw new Error(reason ? `Google sign-in failed: ${reason}` : 'Google sign-in was cancelled.');
  }
  await withTimeout(finishOAuth(code), 20000);
  return true;
}
