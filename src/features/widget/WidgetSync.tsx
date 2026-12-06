import { useEffect } from 'react';

import { useSaff } from '@/features/friends/SaffProvider';
import { PRAYERS, currentPrayerDayKey } from '@/features/prayer/times';
import { useSettings } from '@/features/settings/SettingsProvider';
import { useToday } from '@/features/today/TodayProvider';

import { saveSnapshot } from './snapshot';

/** Keeps the home-screen widget's snapshot in step with the app: settings, your ticks, your saff. */
export function WidgetSync() {
  const { prayer, settings } = useSettings();
  const { sent, madeUp } = useToday();
  const { friends } = useSaff();
  useEffect(() => {
    saveSnapshot({
      prayer,
      city: settings.city,
      day: currentPrayerDayKey(),
      sent: PRAYERS.filter((p) => sent[p]),
      madeUp,
      friends: friends.map((f) => ({ name: f.name, paused: f.paused, prayed: PRAYERS.filter((p) => f.sent[p]) })),
    });
  }, [prayer, settings.city, sent, madeUp, friends]);
  return null;
}
