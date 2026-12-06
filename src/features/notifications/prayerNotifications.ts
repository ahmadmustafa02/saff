import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { currentPrayerDayKey, getPrayerWindows, PRAYER_LABEL, type PrayerSettings } from '@/features/prayer/times';
import { isOddLastTenEvening, ramadanDay } from '@/features/ramadan/hijri';
import { formatClockFull, localDateKey } from '@/lib/format';

/**
 * Local prayer reminders (no server needed): one when each prayer opens and one
 * 20 minutes before it closes. Rescheduled on launch, on settings change and on resume.
 */
type NotificationsModule = typeof import('expo-notifications');

let mod: NotificationsModule | null = null;
export function notifications(): NotificationsModule | null {
  if (Platform.OS === 'web') return null;
  if (!mod) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-notifications') as NotificationsModule;
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
  return mod;
}

const CHANNEL = 'prayers';
const CLOSING_REMINDER_MIN = 20;

async function ensureChannel(N: NotificationsModule) {
  if (Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync(CHANNEL, {
    name: 'Prayer times',
    importance: N.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 120, 180],
    lightColor: '#10A36A',
  });
}

/** Android 13+ only shows the permission prompt after a channel exists, so create it first. */
export async function requestNotificationPermission(): Promise<boolean> {
  const N = notifications();
  if (!N) return false;
  await ensureChannel(N);
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await N.requestPermissionsAsync();
  return asked.granted;
}

export type AtRisk = { name: string; streak: number } | null;

/**
 * `sentToday`: prayers already sent today, so their "ends soon" reminder is skipped.
 * `atRisk`: your strongest friend streak, for a "your 🔥 is at risk" nudge after Isha begins.
 */
export type RamadanPrefs = { on: boolean; offset: number };

/** Waking dua, sent with the Fajr reminder. */
const WAKE_DUA = 'Alhamdu lillāhil-ladhī aḥyānā ba‘da mā amātanā wa ilayhin-nushūr. All praise is for Allah who gave us life after death, and to Him is the return. (Bukhari 6312)';

/** Bedtime reminders, one per night in turn. */
const SLEEP_DUAS: { title: string; body: string }[] = [
  { title: 'Before you sleep', body: 'Bismika Allāhumma amūtu wa aḥyā. In Your name, O Allah, I die and I live. (Bukhari 6324)' },
  { title: 'Before you sleep: Ayat al-Kursi', body: 'Recite Ayat al-Kursi in bed and a guardian from Allah stays with you until morning. (Bukhari 2311)' },
  { title: 'Before you sleep: the three Quls', body: 'Recite al-Ikhlas, al-Falaq and an-Nas, blow into your hands and wipe over your body, three times. (Bukhari 5017)' },
  { title: 'Before you sleep: tasbih', body: 'SubhanAllah 33, Alhamdulillah 33, Allahu Akbar 34. Better for you than a servant. (Bukhari 3705)' },
];

/** Bedtime: 10:30 pm, or an hour after Isha begins if that's later (never after 11:30 pm). */
function bedtime(day: Date, ishaStart: Date): Date {
  const at = new Date(day);
  at.setHours(22, 30, 0, 0);
  const late = new Date(day);
  late.setHours(23, 30, 0, 0);
  const afterIsha = new Date(ishaStart.getTime() + 60 * 60000);
  return new Date(Math.min(Math.max(at.getTime(), afterIsha.getTime()), late.getTime()));
}

/** Each scheduling run gets a number; only the newest may add notifications, so an older run can't bring back a cancelled reminder. */
let latestRun = 0;

export async function schedulePrayerNotifications(
  prayer: PrayerSettings,
  sentToday: string[] = [],
  atRisk: AtRisk = null,
  ramadan: RamadanPrefs = { on: false, offset: 0 },
  duas = false,
  days = 2,
): Promise<void> {
  const run = ++latestRun;
  const N = notifications();
  if (!N) return;
  const perm = await N.getPermissionsAsync();
  if (!perm.granted || run !== latestRun) return;
  await ensureChannel(N);
  await N.cancelAllScheduledNotificationsAsync();
  const schedule = async (req: Parameters<NotificationsModule['scheduleNotificationAsync']>[0]) => {
    if (run !== latestRun) return;
    await N.scheduleNotificationAsync(req);
  };

  const now = Date.now();
  const base = new Date();
  for (let d = 0; d < days; d++) {
    const day = new Date(base);
    day.setDate(base.getDate() + d);
    for (const w of getPrayerWindows(day, prayer)) {
      const label = PRAYER_LABEL[w.name];
      if (w.start.getTime() > now) {
        await schedule({
          content:
            ramadan.on && w.name === 'maghrib' && ramadanDay(w.start, ramadan.offset) !== null
              ? { title: 'It’s time for iftar', body: 'Maghrib is open. Break your fast, then scan your mat.' }
              : duas && w.name === 'fajr'
                ? { title: 'Fajr is open. Rise and pray', body: `${WAKE_DUA}\nSend your scan before ${formatClockFull(w.end)}.` }
                : { title: `${label} is open`, body: `Send your scan before ${formatClockFull(w.end)}. Your saff is waiting.` },
          trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: w.start, channelId: CHANNEL },
        });
      }
      const closing = w.end.getTime() - CLOSING_REMINDER_MIN * 60000;
      const alreadySent = localDateKey(w.start) === currentPrayerDayKey() && sentToday.includes(w.name);
      if (ramadan.on && ramadanDay(w.start, ramadan.offset) !== null) {
        // Suhoor ends at Fajr: a heads-up 30 minutes before.
        if (w.name === 'fajr') {
          const at = w.start.getTime() - 30 * 60000;
          if (at > now) {
            await schedule({
              content: { title: 'Suhoor ends in 30 minutes', body: `Fajr begins at ${formatClockFull(w.start)}. Eat, drink, and make your intention.` },
              trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL },
            });
          }
        }
        // Laylatul Qadr: odd nights of the last ten, at Isha.
        const night = isOddLastTenEvening(w.start, ramadan.offset);
        if (w.name === 'isha' && night && w.start.getTime() > now) {
          await schedule({
            content: { title: `Tonight is the ${night}th night`, body: 'Seek Laylatul Qadr in the odd nights of the last ten. (Sahih al-Bukhari 2017)' },
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: w.start, channelId: CHANNEL },
          });
        }
      }
      if (duas && w.name === 'isha') {
        const at = bedtime(day, w.start);
        if (at.getTime() > now) {
          const dayNumber = Math.floor(at.getTime() / 86400000);
          await schedule({
            content: SLEEP_DUAS[dayNumber % SLEEP_DUAS.length],
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
          });
        }
      }
      // Streak at risk: 90 minutes into Isha, only if Isha itself hasn't been sent.
      if (d === 0 && w.name === 'isha' && atRisk && atRisk.streak > 0 && sentToday.length < 5 && !sentToday.includes('isha')) {
        const at = w.start.getTime() + 90 * 60000;
        if (at > now && at < w.end.getTime()) {
          await schedule({
            content: {
              title: `Your 🔥 ${atRisk.streak} with ${atRisk.name} is at risk`,
              body: `You’ve sent ${sentToday.length} of 5 today. There’s still time for Isha.`,
            },
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL },
          });
        }
      }
      if (!alreadySent && closing > now && closing > w.start.getTime()) {
        await schedule({
          identifier: closingId(w.start, w.name),
          content: { title: `${label} ends in ${CLOSING_REMINDER_MIN} minutes`, body: 'Still time to pray and keep your streak.' },
          trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(closing), channelId: CHANNEL },
        });
      }
    }
  }
}

function closingId(start: Date, name: string) {
  return `closing-${localDateKey(start)}-${name}`;
}

/** Already prayed: drop the "ends in 20 minutes" reminder for that prayer. */
export async function cancelClosingReminder(start: Date, name: string): Promise<void> {
  const N = notifications();
  if (N) await N.cancelScheduledNotificationAsync(closingId(start, name)).catch(() => {});
}

export async function cancelPrayerNotifications(): Promise<void> {
  latestRun++;
  const N = notifications();
  if (N) await N.cancelAllScheduledNotificationsAsync();
}

/** Keeps the next two days of reminders scheduled while the user has them switched on. */
export function usePrayerNotifications(
  enabled: boolean,
  prayer: PrayerSettings,
  sentToday: string,
  riskName: string | null,
  riskStreak: number,
  ramadanOn: boolean,
  hijriOffset: number,
  duas: boolean,
) {
  useEffect(() => {
    if (!enabled) {
      cancelPrayerNotifications().catch(() => {});
      return;
    }
    const sent = sentToday ? sentToday.split(',') : [];
    const risk = riskName ? { name: riskName, streak: riskStreak } : null;
    const ramadan = { on: ramadanOn, offset: hijriOffset };
    schedulePrayerNotifications(prayer, sent, risk, ramadan, duas).catch(() => {});
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedulePrayerNotifications(prayer, sent, risk, ramadan, duas).catch(() => {});
    });
    return () => sub.remove();
  }, [enabled, prayer, sentToday, riskName, riskStreak, ramadanOn, hijriOffset, duas]);
}
