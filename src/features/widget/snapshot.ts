import { Platform } from 'react-native';

import type { PrayerName, PrayerSettings } from '@/features/prayer/times';
import { kv } from '@/features/settings/storage';

/**
 * What the home-screen widget needs, saved on the phone by the app. The widget runs without the
 * app open (and offline), so it works out prayer times itself from these settings.
 */
export type WidgetSnapshot = {
  prayer: PrayerSettings;
  city: string;
  /** The prayer day (YYYY-MM-DD) the ticks below belong to. */
  day: string;
  sent: PrayerName[];
  /** Of `sent`, the ones made up after their time (shown gold). */
  madeUp?: PrayerName[];
  friends: { name: string; prayed: PrayerName[]; paused: boolean }[];
};

const KEY = 'saff.widget';

export function readSnapshot(): WidgetSnapshot | null {
  try {
    const raw = kv.get(KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

let last = '';
/** Save the snapshot and redraw any widgets on the home screen (Android only). */
export function saveSnapshot(s: WidgetSnapshot) {
  const json = JSON.stringify(s);
  if (json === last) return;
  last = json;
  kv.set(KEY, json);
  if (Platform.OS !== 'android') return;
  // Loaded lazily so web and iOS never touch the native widget module.
  import('./refresh').then((m) => m.refreshWidgets()).catch(() => {});
}
