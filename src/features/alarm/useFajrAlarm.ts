import { useEffect } from 'react';
import { AppState } from 'react-native';

import { SaffAlarm, alarmSupported } from '../../../modules/saff-alarm';

import { getPrayerWindows, type PrayerSettings } from '@/features/prayer/times';
import { formatClockFull, localDateKey } from '@/lib/format';

const DAYS = 3;

/** The time the alarm rings for a given day, or null if it would fall too late in Fajr. */
export function fajrAlarmTime(day: Date, prayer: PrayerSettings, offsetMin: number): { at: Date; end: Date } | null {
  const fajr = getPrayerWindows(day, prayer).find((w) => w.name === 'fajr');
  if (!fajr) return null;
  const at = new Date(fajr.start.getTime() + offsetMin * 60000);
  // Leave at least 15 minutes to pray before sunrise.
  if (fajr.end.getTime() - at.getTime() < 15 * 60000) return null;
  return { at, end: fajr.end };
}

export function scheduleFajrAlarms(prayer: PrayerSettings, offsetMin: number, fajrSentToday: boolean) {
  if (!alarmSupported) return;
  SaffAlarm.cancelAll();
  const now = Date.now();
  const today = localDateKey(new Date());
  for (let d = 0; d < DAYS; d++) {
    const day = new Date();
    day.setDate(day.getDate() + d);
    const slot = fajrAlarmTime(day, prayer, offsetMin);
    if (!slot || slot.at.getTime() <= now) continue;
    if (fajrSentToday && localDateKey(slot.at) === today) continue;
    SaffAlarm.schedule(
      d + 1,
      slot.at,
      'Fajr · time to pray',
      `Scan your prayer mat to turn this off. Fajr ends at ${formatClockFull(slot.end)}.`,
    );
  }
}

/** Keeps the next few Fajr alarms scheduled while the alarm is switched on. */
export function useFajrAlarm(enabled: boolean, prayer: PrayerSettings, offsetMin: number, fajrSentToday: boolean) {
  useEffect(() => {
    if (!alarmSupported) return;
    if (!enabled) {
      SaffAlarm.cancelAll();
      return;
    }
    scheduleFajrAlarms(prayer, offsetMin, fajrSentToday);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') scheduleFajrAlarms(prayer, offsetMin, fajrSentToday);
    });
    return () => sub.remove();
  }, [enabled, prayer, offsetMin, fajrSentToday]);
}
