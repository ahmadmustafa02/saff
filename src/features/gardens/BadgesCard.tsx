import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { kv } from '@/features/settings/storage';
import { colors } from '@/theme/tokens';

const BEST_KEY = 'saff.bestStreak';

/** One keepsake per garden stage. Private: only you see these. */
export const BADGES = [
  { day: 3, name: 'First sprout', title: 'A first sprout', body: 'Three days of all five. Something small has started, and it stays yours.', src: require('@/assets/images/clay/badge-crescent.png') },
  { day: 7, name: 'One week', title: 'One whole week', body: 'Seven days of all five. A week of showing up, one prayer at a time.', src: require('@/assets/images/clay/badge-sunrise.png') },
  { day: 30, name: 'Thirty days', title: 'Thirty days strong', body: 'A month of all five. This is who you are now.', src: require('@/assets/images/clay/badge-flame.png') },
  { day: 40, name: 'In blossom', title: 'It’s blossoming', body: 'Forty days of all five. Your garden is in bloom, and this stays yours.', src: require('@/assets/images/clay/badge-blossom.png') },
  { day: 100, name: '100 days', title: 'A hundred days', body: 'One hundred days of all five. Lanterns lit all the way down the path.', src: require('@/assets/images/clay/badge-lanterns.png') },
  { day: 365, name: 'A full year', title: 'A full year', body: 'A whole year of all five. May Allah accept every one of them.', src: require('@/assets/images/clay/badge-star.png') },
] as const;

/** Keepsakes for your own streak. Once earned they stay, even if the streak later resets. */
export function BadgesCard({ streak }: { streak: number }) {
  const best = Math.max(streak, Number(kv.get(BEST_KEY) ?? 0));

  useEffect(() => {
    if (streak > Number(kv.get(BEST_KEY) ?? 0)) kv.set(BEST_KEY, String(streak));
  }, [streak]);

  const earned = BADGES.filter((b) => best >= b.day).length;
  const nextUp = BADGES.find((b) => best < b.day);

  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.sec} weight="600">
          Keepsakes
        </Text>
        <Text variant="footnote" weight="500" color={colors.textSecondary} tabular>
          {earned} of {BADGES.length}
        </Text>
      </View>
      <Card style={styles.card}>
        <View style={styles.grid}>
          {BADGES.map((b) => {
            const on = best >= b.day;
            return (
              <PressableScale
                key={b.day}
                disabled={!on}
                pressedScale={0.94}
                onPress={() => router.push({ pathname: '/milestone', params: { badge: String(b.day) } })}
                accessibilityRole={on ? 'button' : undefined}
                accessibilityLabel={`${b.name}, ${on ? 'earned' : `at ${b.day} days`}`}
                style={styles.cell}>
                <View style={!on && styles.locked}>
                  <Image source={b.src} style={styles.badge} contentFit="contain" />
                </View>
                <Text style={styles.name} weight="600" color={on ? colors.text : colors.textSecondary} numberOfLines={1}>
                  {b.name}
                </Text>
              </PressableScale>
            );
          })}
        </View>
        {nextUp ? (
          <Text variant="footnote" color={colors.textSecondary} align="center">
            {nextUp.day - streak} {nextUp.day - streak === 1 ? 'day' : 'days'} to “{nextUp.name}”
          </Text>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginHorizontal: 6, marginBottom: 8 },
  sec: { fontSize: 17, lineHeight: 22 },
  card: { borderRadius: 26, paddingVertical: 16, paddingHorizontal: 8, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  cell: { width: '33.33%', alignItems: 'center', paddingHorizontal: 2 },
  badge: { width: 74, height: 74, marginBottom: 4 },
  locked: { opacity: 0.3, filter: 'grayscale(1)' },
  name: { fontSize: 12.5, lineHeight: 16 },
});
