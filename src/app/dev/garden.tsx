import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/ui/Choice';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { LivingGarden } from '@/features/gardens/living/LivingGarden';
import { STAGES } from '@/features/gardens/stages';
import type { SkyPeriod } from '@/features/prayer/times';
import { colors, radius, space } from '@/theme/tokens';

const PERIODS: SkyPeriod[] = ['dawn', 'morning', 'afternoon', 'sunset', 'night'];

/** Dev-only lab for the living garden: every stage and time of day. Not in release builds. */
export default function GardenLab() {
  const params = useLocalSearchParams<{ days?: string; period?: SkyPeriod; grow?: string; winter?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [days, setDays] = useState(Number(params.days ?? 45));
  const [period, setPeriod] = useState<SkyPeriod>(params.period ?? 'morning');
  const [seed, setSeed] = useState('friendship-1');
  if (!__DEV__) return <Redirect href="/" />;
  const w = Math.min(width, 480) - space.lg * 2;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
      <PressableScale accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.back}>
        <Text variant="subhead" weight="600" color={colors.accentStrong}>
          ‹ Back to the app
        </Text>
      </PressableScale>
      <Text variant="title">Garden lab</Text>
      <View style={styles.art}>
        <LivingGarden key={`${seed}-${days}`} seed={seed} days={days} period={period} width={w} height={w * 0.95} growIn={params.grow === '1'} winter={params.winter === '1'} />
      </View>
      <Text variant="footnote" color={colors.textSecondary}>
        Day {days}. Tap the tree for a gust, drag to bend it.
      </Text>
      <View style={styles.row}>
        {[0, 2, 5, 15, 30, 45, 120, 400].map((d) => (
          <Choice key={d} label={`${d}d`} selected={days === d} onPress={() => setDays(d)} />
        ))}
      </View>
      <View style={styles.row}>
        {PERIODS.map((p) => (
          <Choice key={p} label={p} selected={period === p} onPress={() => setPeriod(p)} />
        ))}
      </View>
      <View style={styles.row}>
        {['friendship-1', 'friendship-2', 'friendship-3'].map((s) => (
          <Choice key={s} label={s.replace('friendship-', 'tree ')} selected={seed === s} onPress={() => setSeed(s)} />
        ))}
      </View>
      <Text variant="caption" color={colors.textSecondary}>
        Stages: {STAGES.map((s) => `${s.name} ${s.day}d`).join(' · ')}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, alignItems: 'stretch' },
  art: { borderRadius: radius.xl, overflow: 'hidden', alignSelf: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  back: { alignSelf: 'flex-start', paddingVertical: space.sm },
});
