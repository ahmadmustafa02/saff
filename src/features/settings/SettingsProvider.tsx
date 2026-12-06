import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS, rememberPrayerSettings, type CalculationMethodName, type PrayerSettings } from '@/features/prayer/times';

import { kv } from './storage';

export type Gender = 'brother' | 'sister';

export type Settings = {
  onboarded: boolean;
  name: string;
  /** Only used to offer the private excused mode to sisters. */
  gender: Gender | null;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  method: CalculationMethodName;
  madhab: 'hanafi' | 'shafi';
  notifications: boolean;
  /** Fajr alarm that keeps ringing until the mat is snapped (Android). */
  fajrAlarm: boolean;
  /** Minutes after Fajr begins that the alarm rings. */
  fajrAlarmOffset: number;
  /** Suhoor, iftar and Laylatul Qadr reminders during Ramadan. */
  ramadanReminders: boolean;
  /** Waking dua with the Fajr reminder, and a bedtime dua each night. */
  duaReminders: boolean;
  /** Days to shift the Hijri date to match local moon sighting (−1…+1). */
  hijriOffset: number;
};

export const DEFAULT_USER_SETTINGS: Settings = {
  onboarded: false,
  name: '',
  gender: null,
  city: 'Lahore',
  country: 'Pakistan',
  latitude: DEFAULT_SETTINGS.latitude,
  longitude: DEFAULT_SETTINGS.longitude,
  method: DEFAULT_SETTINGS.method,
  madhab: DEFAULT_SETTINGS.madhab,
  notifications: false,
  fajrAlarm: false,
  fajrAlarmOffset: 0,
  ramadanReminders: true,
  duaReminders: true,
  hijriOffset: 0,
};

const KEY = 'saff.settings.v1';

function load(): Settings {
  const raw = kv.get(KEY);
  if (!raw) return DEFAULT_USER_SETTINGS;
  try {
    return { ...DEFAULT_USER_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

type SettingsApi = {
  settings: Settings;
  /** The subset prayer-time maths needs; stable identity while those fields don't change. */
  prayer: PrayerSettings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
};

const SettingsContext = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      kv.set(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    kv.remove(KEY);
    setSettings(DEFAULT_USER_SETTINGS);
  }, []);

  const { latitude, longitude, method, madhab } = settings;
  const prayer = useMemo<PrayerSettings>(() => ({ latitude, longitude, method, madhab }), [latitude, longitude, method, madhab]);
  rememberPrayerSettings(prayer);

  const value = useMemo(() => ({ settings, prayer, update, reset }), [settings, prayer, update, reset]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsApi {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
