import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { useSettings } from '@/features/settings/SettingsProvider';

import { findNextWindow, findOpenWindow, getPrayerWindows, prayerDayOf, skyPeriodFor } from './times';

/** Re-renders every `intervalMs` with the current time. Works anywhere, including providers. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Like `useNow`, for screens: ticks only while the screen is in view. Tabs stay mounted, and a
 * hidden screen re-rendering every second slows the whole app.
 */
export function useScreenNow(intervalMs = 1000): Date {
  const focused = useIsFocused();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!focused) return;
    const first = setTimeout(() => setNow(new Date()), 0); // catch up on return
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs, focused]);
  return now;
}

/**
 * The prayer day's windows for the user's saved location and method, plus what's open now.
 * The day runs Fajr to Fajr, so after midnight you still see the evening's prayers and Isha.
 * Screens without a live countdown can pass a longer `intervalMs`.
 */
export function usePrayerDay(intervalMs = 1000) {
  const { prayer } = useSettings();
  const now = useScreenNow(intervalMs);
  const dayKey = prayerDayOf(now, prayer).toDateString();

  const windows = useMemo(() => getPrayerWindows(new Date(dayKey), prayer), [dayKey, prayer]);
  const tomorrow = useMemo(() => {
    const d = new Date(dayKey);
    d.setDate(d.getDate() + 1);
    return getPrayerWindows(d, prayer);
  }, [dayKey, prayer]);

  const open = findOpenWindow(windows, now);
  const next = findNextWindow(windows, now) ?? findNextWindow(tomorrow, now);
  const sky = skyPeriodFor(open, now, windows);

  return { now, dayKey, windows, open, next, sky };
}
