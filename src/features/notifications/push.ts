import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { notifications } from '@/features/notifications/prayerNotifications';
import { supabase } from '@/lib/supabase';

/**
 * Push from friends (nudges, "Ali prayed Asr", messages). The server sends through Expo's
 * push service using the token stored in `push_tokens`.
 */
let currentToken: string | null = null;

async function ensureChannels() {
  const N = notifications();
  if (!N || Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync('saff', {
    name: 'Friends and nudges',
    importance: N.AndroidImportance.HIGH,
    vibrationPattern: [0, 120, 80, 120],
    lightColor: '#10A36A',
  });
  await N.setNotificationChannelAsync('messages', {
    name: 'Messages',
    importance: N.AndroidImportance.HIGH,
    vibrationPattern: [0, 80],
    lightColor: '#10A36A',
  });
}

async function register(): Promise<void> {
  const N = notifications();
  if (!N) return;
  await ensureChannels();
  const perm = await N.getPermissionsAsync();
  if (!perm.granted) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  // Needs Firebase (google-services.json) in the build on Android; until then this throws quietly.
  const { data: token } = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  currentToken = token;
  await supabase.from('push_tokens').upsert({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android', updated_at: new Date().toISOString() });
}

/** Register this device for push while signed in and notifications are allowed. */
export function usePushRegistration(userId: string | null, notificationsOn: boolean) {
  useEffect(() => {
    if (!userId || !notificationsOn) return;
    register().catch(() => {});
  }, [userId, notificationsOn]);
}

/** Forget this device's token before signing out, so the next person doesn't get your pushes. */
export async function unregisterPush(): Promise<void> {
  if (!currentToken) return;
  await supabase.from('push_tokens').delete().eq('token', currentToken);
  currentToken = null;
}

function hrefFrom(url: unknown): Href | null {
  if (typeof url !== 'string' || !url.startsWith('saff://')) return null;
  const path = url.replace('saff://', '/');
  return path as Href;
}

/** Tapping a notification opens the right screen (the camera, a chat). */
export function useNotificationRouting(ready: boolean) {
  useEffect(() => {
    const N = notifications();
    if (!N || !ready) return;
    const go = (data: Record<string, unknown> | undefined) => {
      const href = hrefFrom(data?.url);
      if (href) router.push(href);
    };
    N.getLastNotificationResponseAsync()
      .then((r) => {
        if (r) go(r.notification.request.content.data as Record<string, unknown>);
      })
      .catch(() => {});
    const sub = N.addNotificationResponseReceivedListener((r) => go(r.notification.request.content.data as Record<string, unknown>));
    return () => sub.remove();
  }, [ready]);
}
