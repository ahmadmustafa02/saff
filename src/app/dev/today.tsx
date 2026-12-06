import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { DEFAULT_SETTINGS, getPrayerWindows } from '@/features/prayer/times';
import { PrayerStrip } from '@/features/today/PrayerStrip';
import { SkyCard } from '@/features/today/SkyCard';
import { colors, space } from '@/theme/tokens';

/** Dev-only: the Today sky card and prayer strip in every state, for design checks. */
export default function TodayLab() {
  const insets = useSafeAreaInsets();
  if (!__DEV__) return <Redirect href="/" />;
  const day = new Date();
  day.setHours(12, 0, 0, 0);
  const w = getPrayerWindows(day, DEFAULT_SETTINGS);
  const [fajr, dhuhr, asr, , isha] = w;
  const noon = new Date(dhuhr.start.getTime() + 25 * 60000);
  const morning = new Date(fajr.end.getTime() + 90 * 60000);
  const night = new Date(isha.start.getTime() + 60 * 60000);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
      <Text variant="footnote" color={colors.textSecondary}>Isha prayed, Fajr next (night)</Text>
      <SkyCard now={night} open={isha} next={fajr} sky="night" sent={{ isha: night }} paused={false} />
      <Text variant="footnote" color={colors.textSecondary}>Resting (night)</Text>
      <SkyCard now={night} open={null} next={fajr} sky="night" sent={{}} paused={false} />
      <Text variant="footnote" color={colors.textSecondary}>Open, can snap (noon)</Text>
      <SkyCard now={noon} open={dhuhr} next={asr} sky="morning" sent={{ fajr: fajr.start }} paused={false} />
      <PrayerStrip windows={w} sent={{ fajr: fajr.start }} open={dhuhr} now={noon} />
      <Text variant="footnote" color={colors.textSecondary}>Already prayed (afternoon)</Text>
      <SkyCard now={noon} open={dhuhr} next={asr} sky="afternoon" sent={{ fajr: fajr.start, dhuhr: noon }} paused={false} />
      <Text variant="footnote" color={colors.textSecondary}>Between prayers (morning)</Text>
      <SkyCard now={morning} open={null} next={dhuhr} sky="dawn" sent={{}} paused={false} />
      <Text variant="footnote" color={colors.textSecondary}>Isha (night)</Text>
      <SkyCard now={night} open={isha} next={null} sky="night" sent={{}} paused={false} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: 80 },
});
