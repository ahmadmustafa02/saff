import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { getPrayerWindows, type PrayerSettings, type PrayerWindow } from '@/features/prayer/times';
import { formatClockFull, formatCountdown } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';

import { isOddLastTenEvening, ramadanDay } from './hijri';

/**
 * Shown on Today during Ramadan only: suhoor ends at Fajr, iftar is at Maghrib,
 * with a live countdown to whichever comes next.
 */
export function RamadanCard({ now, windows, prayer, offset }: { now: Date; windows: PrayerWindow[]; prayer: PrayerSettings; offset: number }) {
  const day = ramadanDay(now, offset);
  if (day === null) return null;

  const fajr = windows.find((w) => w.name === 'fajr')?.start ?? null;
  const maghrib = windows.find((w) => w.name === 'maghrib')?.start ?? null;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextFajr = getPrayerWindows(tomorrow, prayer).find((w) => w.name === 'fajr')?.start ?? null;
  const suhoorEnd = fajr && fajr > now ? fajr : nextFajr;
  const fasting = !!(fajr && maghrib && now >= fajr && now < maghrib);
  const target = fasting ? maghrib : suhoorEnd;
  const oddNight = isOddLastTenEvening(now, offset);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.moon}>
          <Icon name="moon" size={18} color="#FFFFFF" />
        </View>
        <View style={styles.flex1}>
          <Text variant="footnote" weight="600" color={colors.accentStrong}>
            RAMADAN · DAY {day}
          </Text>
          <Text variant="headline">
            {target ? `${fasting ? 'Iftar' : 'Suhoor ends'} in ${formatCountdown(target.getTime() - now.getTime())}` : 'Ramadan Mubarak'}
          </Text>
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.cell}>
          <Text variant="caption" color={colors.textSecondary}>
            Suhoor ends
          </Text>
          <Text variant="title2" tabular>
            {suhoorEnd ? formatClockFull(suhoorEnd) : '—'}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text variant="caption" color={colors.textSecondary}>
            Iftar
          </Text>
          <Text variant="title2" tabular>
            {maghrib ? formatClockFull(maghrib) : '—'}
          </Text>
        </View>
      </View>
      {oddNight ? (
        <Text variant="footnote" color={colors.textSecondary}>
          Tonight is the {oddNight}th night. Seek Laylatul Qadr in the odd nights of the last ten. (Sahih al-Bukhari 2017)
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  moon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1D2944', alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1 },
  row: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, gap: 2 },
});
