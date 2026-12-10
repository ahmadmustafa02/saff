import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { pct, useSaffWeek } from '@/features/recap/recap';

/** Today, Friday to Sunday: a small night-sky card that opens the weekly saff recap. */
export function RecapTeaser() {
  const { week } = useSaffWeek();
  if (!week) return null;
  const percent = pct(week.onTime, week.possible);
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`Your saff's week: ${percent}% on time. Open the recap`} pressedScale={0.98} onPress={() => router.push('/recap')} style={styles.card}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 340 92">
        <Defs>
          <LinearGradient id="teaserSky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0F2B33" />
            <Stop offset="1" stopColor="#235C55" />
          </LinearGradient>
        </Defs>
        <Rect width={340} height={92} fill="url(#teaserSky)" />
        <Circle cx={36} cy={20} r={1.2} fill="#FFF6DA" />
        <Circle cx={190} cy={14} r={1} fill="#FFF6DA" />
        <Circle cx={250} cy={30} r={1.1} fill="#FFF6DA" />
        <Path d="M262 92 V70 C262 58 274 51 286 48 C298 51 310 58 310 70 V92 Z M248 92 V60 L251 54 L254 60 V92 Z M318 92 V60 L321 54 L324 60 V92 Z" fill="#0E2A2C" opacity={0.7} />
      </Svg>
      <View style={styles.num}>
        <Text style={styles.big} weight="800" color="#FFFFFF" tabular>
          {percent}
          <Text style={styles.pct} weight="800" color="#F7C64F">
            %
          </Text>
        </Text>
      </View>
      <View style={styles.flex}>
        <Text variant="subhead" weight="800" color="#FFFFFF">
          Your saff’s week
        </Text>
        <Text variant="footnote" weight="600" color="#B9CFC9" numberOfLines={1}>
          On time, together · Tap to share
        </Text>
      </View>
      <Icon name="chevron" size={16} color="#CFE0DA" strokeWidth={2.4} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 84,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(15,43,51,0.08), 0 10px 26px rgba(15,43,51,0.18)',
  },
  num: { minWidth: 64 },
  big: { fontSize: 34, lineHeight: 40, letterSpacing: -1, fontFamily: 'Nunito_900Black' },
  pct: { fontSize: 20, lineHeight: 24 },
  flex: { flex: 1, minWidth: 0, gap: 1 },
});
