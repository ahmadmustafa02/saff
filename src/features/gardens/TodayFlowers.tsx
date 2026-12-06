import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Butterfly, Noor } from '@/components/clay/ClayScene';
import { Text } from '@/components/ui/Text';
import { PRAYER_LABEL, type PrayerName, type PrayerWindow } from '@/features/prayer/times';
import { colors, radius, shadow, space } from '@/theme/tokens';

const PINK = require('@/assets/images/clay/flowers-pink.png');
const DAISY = require('@/assets/images/clay/flowers-daisy.png');
const SAPLING = require('@/assets/images/clay/sapling.png');

/**
 * Today's flowerbed: every prayer you scan plants one flower. Five flowers bring the butterflies,
 * and that is the day your garden grows.
 */
export function TodayFlowers({ windows, sent }: { windows: PrayerWindow[]; sent: Partial<Record<PrayerName, Date>> }) {
  const done = windows.filter((w) => sent[w.name]).length;
  const line =
    done === 5
      ? 'All five in bloom. Your garden grew today.'
      : done === 4
        ? 'Four flowers keep your streak. One more makes it grow.'
        : done === 0
          ? 'Each prayer you scan plants a flower here.'
          : `${5 - done} more to fill today’s flowerbed.`;

  return (
    <View style={styles.card} accessibilityLabel={`${done} of 5 flowers planted today`}>
      <View style={styles.head}>
        <View style={styles.copy}>
          <Text variant="headline" weight="700">
            Today’s flowers
          </Text>
          <Text variant="footnote" color={colors.textSecondary}>
            {line}
          </Text>
        </View>
        <Noor pose={done === 5 ? 'cheer' : done > 0 ? 'flower' : 'idle'} height={72} />
      </View>
      <View style={styles.bed}>
        {windows.map((w, i) => {
          const on = !!sent[w.name];
          return (
            <View key={w.name} style={styles.col}>
              <View style={styles.plot}>
                {on ? (
                  <Animated.View entering={ZoomIn.springify().damping(14).delay(i * 60)}>
                    <Image source={i % 2 ? DAISY : PINK} style={styles.flower} contentFit="contain" />
                  </Animated.View>
                ) : (
                  <Image source={SAPLING} style={styles.sprout} contentFit="contain" />
                )}
              </View>
              <Text variant="caption" weight={on ? '700' : '500'} color={on ? colors.accentStrong : colors.textSecondary}>
                {PRAYER_LABEL[w.name]}
              </Text>
            </View>
          );
        })}
        {done === 5 ? (
          <>
            <Butterfly kind="warm" size={26} style={{ left: '12%', top: -6 }} />
            <Butterfly kind="cool" size={22} delay={700} style={{ left: '62%', top: 4 }} />
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface, boxShadow: shadow.card, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: { flex: 1, gap: 2 },
  bed: { flexDirection: 'row', borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: '#E9F4E1', paddingVertical: space.md },
  col: { flex: 1, alignItems: 'center', gap: 4 },
  plot: { height: 52, justifyContent: 'flex-end', alignItems: 'center' },
  flower: { width: 50, height: 50 },
  sprout: { width: 26, height: 34, opacity: 0.35 },
});
