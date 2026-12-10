import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { HADITH } from '@/features/today/hadith';

const INK = '#2B2416';
const SUB = '#7A6A4C';
const GOLD = '#B98A3E';

/** Same hadith all day, a new one each morning (counted in local days). */
export function hadithFor(now: Date) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  return HADITH[((day % HADITH.length) + HADITH.length) % HADITH.length];
}

/** Today: the hadith of the day, on warm parchment under a masjid arch. */
export function HadithCard({ now }: { now: Date }) {
  const h = hadithFor(now);
  const share = () => Share.share({ message: `${h.text}\n\n(${h.source})\n\nShared from Saff` }).catch(() => {});

  return (
    <View style={styles.card}>
      <View style={styles.arch} aria-hidden>
        <Arch />
      </View>
      <View style={styles.top}>
        <View style={styles.chip}>
          <Text style={styles.chipText} weight="800" color={GOLD}>
            HADITH OF THE DAY
          </Text>
        </View>
      </View>
      <Animated.View key={h.source} entering={FadeIn.duration(300)} style={styles.copy}>
        <Text style={styles.title} weight="800" color={INK}>
          {h.title}
        </Text>
        <Text style={styles.text} weight="600" color={INK}>
          {h.text}
        </Text>
      </Animated.View>
      <View style={styles.footer}>
        <Text variant="footnote" weight="700" color={SUB} style={styles.flex} numberOfLines={2}>
          {h.source}
        </Text>
        <PressableScale accessibilityRole="button" accessibilityLabel="Share this hadith" hitSlop={8} onPress={share} style={styles.share}>
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Text variant="footnote" weight="800" color={GOLD}>
            Share
          </Text>
        </PressableScale>
      </View>
    </View>
  );
}

/** A soft pointed masjid arch with a crescent, drawn behind the text. */
function Arch() {
  return (
    <Svg width={132} height={150} viewBox="0 0 132 150">
      <Defs>
        <LinearGradient id="hadithArch" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F3DFB3" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#F3DFB3" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d="M10 150 V70 C10 38 40 16 66 4 C92 16 122 38 122 70 V150 Z" fill="url(#hadithArch)" />
      <Path d="M26 150 V74 C26 50 48 32 66 23 C84 32 106 50 106 74 V150" stroke="#EBCF94" strokeWidth={2} fill="none" />
      <Circle cx={66} cy={58} r={9} fill="#E9C77F" />
      <Circle cx={70} cy={55} r={8} fill="#FBF4E4" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 12,
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: '#FBF4E4',
    borderWidth: 1,
    borderColor: '#F0E2C2',
    boxShadow: '0 1px 2px rgba(60,40,10,0.04), 0 10px 26px rgba(60,40,10,0.07)',
    overflow: 'hidden',
  },
  arch: { position: 'absolute', right: -10, top: -4, opacity: 0.85 },
  top: { flexDirection: 'row' },
  chip: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  chipText: { fontSize: 11, lineHeight: 14, letterSpacing: 0.8 },
  copy: { gap: 6, paddingRight: 8 },
  title: { fontSize: 19, lineHeight: 24, letterSpacing: -0.3, maxWidth: '72%' },
  text: { fontSize: 16.5, lineHeight: 24, letterSpacing: -0.1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  flex: { flex: 1, minWidth: 0 },
  share: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#FFFFFF' },
});
