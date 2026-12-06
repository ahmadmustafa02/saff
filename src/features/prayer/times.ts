import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const PRAYERS: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const PRAYER_LABEL: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export type CalculationMethodName = keyof typeof CalculationMethod;

export type PrayerSettings = {
  latitude: number;
  longitude: number;
  method: CalculationMethodName;
  madhab: 'hanafi' | 'shafi';
};

/** A prayer's window: a snap only counts between `start` and `end`. */
export type PrayerWindow = {
  name: PrayerName;
  start: Date;
  end: Date;
};

/** Default until onboarding asks for location: Lahore, University of Karachi method, Hanafi Asr. */
export const DEFAULT_SETTINGS: PrayerSettings = {
  latitude: 31.5204,
  longitude: 74.3587,
  method: 'Karachi',
  madhab: 'hanafi',
};

function times(date: Date, s: PrayerSettings): PrayerTimes {
  const params = CalculationMethod[s.method]();
  params.madhab = s.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return new PrayerTimes(new Coordinates(s.latitude, s.longitude), date, params);
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * The five windows for the calendar day of `date`.
 * Fajr ends at sunrise; Isha runs until the next day's Fajr.
 */
export function getPrayerWindows(date: Date, s: PrayerSettings): PrayerWindow[] {
  const today = times(date, s);
  const tomorrow = times(addDays(date, 1), s);
  return [
    { name: 'fajr', start: today.fajr, end: today.sunrise },
    { name: 'dhuhr', start: today.dhuhr, end: today.asr },
    { name: 'asr', start: today.asr, end: today.maghrib },
    { name: 'maghrib', start: today.maghrib, end: today.isha },
    { name: 'isha', start: today.isha, end: tomorrow.fajr },
  ];
}

/** Last night's Isha, which is still open after midnight until today's Fajr. */
export function getPreviousIsha(date: Date, s: PrayerSettings): PrayerWindow {
  const yesterday = times(addDays(date, -1), s);
  const today = times(date, s);
  return { name: 'isha', start: yesterday.isha, end: today.fajr };
}

/**
 * The prayer day `now` belongs to. It starts at Fajr, not midnight: from midnight until Fajr
 * you're still in the previous day's Isha, so that day's prayers (and ticks) stay on screen.
 */
export function prayerDayOf(now: Date, s: PrayerSettings): Date {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now < times(day, s).fajr) day.setDate(day.getDate() - 1);
  return day;
}

let latest: PrayerSettings | null = null;
/** Kept up to date by the settings provider, so data code can find today's prayer day without a hook. */
export function rememberPrayerSettings(s: PrayerSettings) {
  latest = s;
}

/** Today's prayer day as YYYY-MM-DD (the calendar date until settings load). */
export function currentPrayerDayKey(now = new Date()): string {
  const d = latest ? prayerDayOf(now, latest) : now;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function findOpenWindow(windows: PrayerWindow[], now: Date): PrayerWindow | null {
  return windows.find((w) => now >= w.start && now < w.end) ?? null;
}

export function findNextWindow(windows: PrayerWindow[], now: Date): PrayerWindow | null {
  return windows.find((w) => w.start > now) ?? null;
}

/** Part of the day, used to paint the sky. */
export type SkyPeriod = 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'night';

export function skyPeriodFor(open: PrayerWindow | null, now: Date, windows: PrayerWindow[]): SkyPeriod {
  if (open) {
    switch (open.name) {
      case 'fajr':
        return 'dawn';
      case 'dhuhr':
        return 'morning';
      case 'asr':
        return 'afternoon';
      case 'maghrib':
        return 'sunset';
      case 'isha':
        return 'night';
    }
  }
  // Between sunrise and Dhuhr there is no prayer window: it's morning. Before Fajr it's night.
  return now < windows[0].start ? 'night' : 'morning';
}
