import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { PRAYER_LABEL, type PrayerName } from '@/features/prayer/times';
import { CheckBadge, StarBurst } from '@/features/tasbih/Celebration';
import { motion } from '@/theme/tokens';

const TASBIH = require('@/assets/images/clay/icon-tasbih.png');
const CRESCENT = require('@/assets/images/clay/icon-crescent.png');

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Sahih Muslim 597: 33 × three, then the tahlil completes the hundred. */
const STAGES = [
  {
    arabic: 'سُبْحَانَ ٱللَّٰهِ',
    latin: 'SubhanAllah',
    meaning: 'Glory be to Allah',
    count: 33,
  },
  {
    arabic: 'ٱلْحَمْدُ لِلَّٰهِ',
    latin: 'Alhamdulillah',
    meaning: 'All praise is for Allah',
    count: 33,
  },
  {
    arabic: 'ٱللَّٰهُ أَكْبَرُ',
    latin: 'Allahu Akbar',
    meaning: 'Allah is the Greatest',
    count: 33,
  },
  {
    arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ ٱلْمُلْكُ وَلَهُ ٱلْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    latin: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir',
    meaning:
      'None has the right to be worshipped but Allah alone, without partner. His is the dominion and His is the praise, and He has power over all things.',
    count: 1,
  },
] as const;

/** Short, factual lines shown as each phrase is completed. */
const CHEERS = ['33 × SubhanAllah ✓ · glory be to Allah', '66 done ✓ · all praise is His', '99 done ✓ · one more to complete the hundred'];

/** Quran verses on remembrance; one is shown when the dhikr is finished. */
const FINISH = [
  {
    text: '“Verily, in the remembrance of Allah do hearts find rest.”',
    source: 'Quran · ar-Ra‘d 13:28',
  },
  {
    text: '“So remember Me; I will remember you.”',
    source: 'Quran · al-Baqarah 2:152',
  },
  {
    text: '“O you who believe, remember Allah with much remembrance.”',
    source: 'Quran · al-Ahzab 33:41',
  },
];

const SIZE = 250;
const R = 112;
const C = 2 * Math.PI * R;

/**
 * Right after a snap: the after-prayer tasbih. Tap anywhere on the circle to count.
 * Finite and short on purpose; ends with an Ayat al-Kursi reminder.
 */
export default function TasbihScreen() {
  const { prayer } = useLocalSearchParams<{ prayer?: PrayerName }>();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState(0);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const [burst, setBurst] = useState(0);
  const [cheer, setCheer] = useState<string | null>(null);
  /** The check shown for a moment after each phrase is finished (0 = hidden). */
  const [check, setCheck] = useState(0);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (checkTimer.current) clearTimeout(checkTimer.current);
    },
    [],
  );
  const [verse] = useState(() => FINISH[Math.floor(Math.random() * FINISH.length)]);
  const progress = useSharedValue(0);
  const pulse = useSharedValue(1);

  const current = STAGES[stage];
  const total = STAGES.reduce((n, s) => n + s.count, 0);
  const counted = STAGES.slice(0, stage).reduce((n, s) => n + s.count, 0) + count;

  const tap = () => {
    if (done) return;
    const next = count + 1;
    pulse.set(withSequence(withTiming(0.96, { duration: 60 }), withSpring(1, { damping: 12, stiffness: 400 })));
    if (next >= current.count) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setBurst((b) => b + 1);
      if (stage === STAGES.length - 1) {
        progress.set(withTiming(1, { duration: 200 }));
        setCount(next);
        setTimeout(() => setDone(true), 450);
        return;
      }
      setCheer(CHEERS[stage]);
      setCheck(stage + 1);
      if (checkTimer.current) clearTimeout(checkTimer.current);
      checkTimer.current = setTimeout(() => setCheck(0), 850);
      setStage(stage + 1);
      setCount(0);
      progress.set(withTiming(0, { duration: 260, easing: motion.easeOut }));
      return;
    }
    Haptics.selectionAsync();
    setCount(next);
    progress.set(withTiming(next / current.count, { duration: 120 }));
  };

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: C * (1 - progress.get()),
  }));
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() }],
  }));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <PressableScale accessibilityRole="button" accessibilityLabel={done ? 'Done' : 'Close'} onPress={close} style={styles.round}>
          <Icon name="close" color={INK} size={18} strokeWidth={2.4} />
        </PressableScale>
        <View style={styles.titleChip}>
          <Image source={TASBIH} style={styles.titleIcon} contentFit="contain" />
          <Text style={styles.titleText} weight="800" color={INK}>
            {prayer ? `After ${PRAYER_LABEL[prayer]}` : 'Tasbih'}
          </Text>
        </View>
        <PressableScale accessibilityRole="button" onPress={close} hitSlop={12} style={styles.skip}>
          <Text style={styles.skipText} weight="700" color={SUB}>
            {done ? 'Done' : 'Skip'}
          </Text>
        </PressableScale>
      </View>

      {!done ? (
        <>
          <View style={styles.dots} accessibilityLabel={`Phrase ${stage + 1} of ${STAGES.length}`}>
            {STAGES.map((st, i) => (
              <View key={st.latin} style={[styles.dot, i < stage && styles.dotDone, i === stage && styles.dotNow]} />
            ))}
          </View>

          <Animated.View key={stage} entering={FadeInDown.duration(380)} style={styles.phrase}>
            <Text style={[styles.arabic, stage === 3 && styles.arabicLong]} align="center">
              {current.arabic}
            </Text>
            <Text style={[styles.latin, stage === 3 && styles.latinLong]} weight="800" color={GREEN_DARK} align="center">
              {current.latin}
            </Text>
            <Text style={styles.meaning} weight="500" color={SUB} align="center">
              {current.meaning}
            </Text>
          </Animated.View>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Count ${current.latin}. ${count} of ${current.count}`}
            onPress={tap}
            pressedScale={1}
            haptic="none"
            style={styles.counterWrap}>
            <StarBurst trigger={burst} />
            <Animated.View style={[styles.counter, pulseStyle]}>
              <View style={styles.bead} />
              <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke="#DCEBDF" strokeWidth={14} fill="none" />
                <AnimatedCircle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  stroke={GREEN}
                  strokeWidth={14}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${C} ${C}`}
                  animatedProps={ringProps}
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
              </Svg>
              <View style={[styles.readout, check > 0 && styles.hidden]}>
                <Text style={styles.count} weight="800" color={INK} tabular>
                  {count}
                </Text>
                <Text style={styles.of} weight="700" color={SUB}>
                  of {current.count}
                </Text>
              </View>
              {check > 0 ? (
                <Animated.View key={check} entering={FadeIn.duration(120)} exiting={FadeOut.duration(200)} style={styles.checkLayer} pointerEvents="none">
                  <CheckBadge />
                </Animated.View>
              ) : null}
            </Animated.View>
          </PressableScale>
          <Text style={styles.tapHint} weight="700" color={SUB} align="center">
            Tap the circle to count
          </Text>

          {cheer ? (
            <Animated.View key={cheer} entering={FadeInDown.duration(300)} style={styles.cheer}>
              <Text style={styles.cheerText} weight="700" color={GREEN_DARK} align="center">
                {cheer}
              </Text>
            </Animated.View>
          ) : null}

          <View style={styles.virtue}>
            <Text style={styles.virtueText} weight="500" color={SUB} align="center">
              “…his sins will be forgiven even if they are like the foam of the sea.”
            </Text>
            <Text style={styles.virtueSrc} weight="700" color={SUB} align="center">
              Sahih Muslim 597 · {counted}/{total}
            </Text>
          </View>
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.doneWrap} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(400)} style={styles.doneHero}>
            <View style={styles.doneStage}>
              <View style={styles.doneGlow} />
              <StarBurst trigger={1} count={14} dist={150} size={20} />
              <Noor pose="cheer" height={150} />
            </View>
            <View style={styles.hundred}>
              <Icon name="check" size={14} strokeWidth={3.2} color="#FFFFFF" />
              <Text style={styles.hundredText} weight="800" color="#FFFFFF" tabular>
                100 complete
              </Text>
            </View>
          </Animated.View>
          <Text style={styles.arabicDone} align="center">
            تَقَبَّلَ ٱللَّٰهُ
          </Text>
          <Text style={styles.h1} weight="800" color={INK} align="center">
            May Allah accept it
          </Text>
          <Animated.View entering={FadeInDown.duration(500).delay(300)} style={styles.verseCard}>
            <Text style={styles.verse} weight="600" color={INK} align="center">
              {verse.text}
            </Text>
            <Text style={styles.verseSrc} weight="700" color="#B08A2E" align="center">
              {verse.source}
            </Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.duration(500).delay(450)} style={styles.kursi}>
            <View style={styles.kursiTop}>
              <View style={styles.kursiIcon}>
                <Image source={CRESCENT} style={styles.kursiImg} contentFit="contain" />
              </View>
              <Text style={styles.kursiTitle} weight="800" color={INK}>
                One more: Ayat al-Kursi
              </Text>
            </View>
            <Text style={styles.kursiBody} weight="500" color={SUB}>
              Reciting Ayat al-Kursi (al-Baqarah 2:255) after every obligatory prayer: “nothing prevents him from entering Paradise except death.”
            </Text>
            <Text style={styles.kursiSrc} weight="500" color="#9AA39F">
              an-Nasa’i, as-Sunan al-Kubra 9848 · graded authentic by Ibn Hibban and al-Albani
            </Text>
          </Animated.View>
          <ClayButton title="Back to Today" onPress={close} />
        </ScrollView>
      )}
    </View>
  );
}

const BG = '#F6F7F3';
const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const GREEN_DARK = '#14693F';
const CARD = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(20,40,30,0.08)',
  },
  titleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    boxShadow: CARD,
  },
  titleIcon: { width: 20, height: 22 },
  titleText: { fontSize: 15, lineHeight: 20 },
  skip: { width: 44, alignItems: 'flex-end' },
  skipText: { fontSize: 15.5, lineHeight: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 22 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#DDE6DA' },
  dotNow: { width: 26, backgroundColor: GREEN },
  dotDone: { backgroundColor: '#8CCBA6' },
  phrase: {
    marginTop: 18,
    paddingVertical: 18,
    paddingHorizontal: 18,
    gap: 4,
    minHeight: 168,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderCurve: 'continuous',
    boxShadow: CARD,
  },
  arabic: { fontSize: 34, lineHeight: 58, color: INK, writingDirection: 'rtl' },
  arabicLong: { fontSize: 22, lineHeight: 40 },
  latin: { fontSize: 20, lineHeight: 26 },
  latinLong: { fontSize: 14.5, lineHeight: 20 },
  meaning: { fontSize: 14.5, lineHeight: 20 },
  counterWrap: { alignSelf: 'center', marginTop: 26 },
  counter: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  bead: {
    position: 'absolute',
    width: SIZE - 44,
    height: SIZE - 44,
    borderRadius: (SIZE - 44) / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 0 #E3E9DE, 0 14px 30px rgba(20,40,30,0.10)',
  },
  readout: { alignItems: 'center' },
  hidden: { opacity: 0 },
  checkLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 64, lineHeight: 72 },
  of: { fontSize: 15, lineHeight: 20, marginTop: -4 },
  tapHint: { fontSize: 13.5, lineHeight: 18, marginTop: 12 },
  cheer: { alignSelf: 'center', marginTop: 12, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: '#E6F3EA' },
  cheerText: { fontSize: 14, lineHeight: 19 },
  virtue: { marginTop: 'auto', paddingHorizontal: 12, paddingTop: 12, gap: 2 },
  virtueText: { fontSize: 13, lineHeight: 18 },
  virtueSrc: { fontSize: 12, lineHeight: 16 },
  doneWrap: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingTop: 12, paddingBottom: 8 },
  doneHero: { alignItems: 'center' },
  doneStage: { width: 200, height: 176, alignItems: 'center', justifyContent: 'flex-end' },
  doneGlow: { position: 'absolute', bottom: 0, width: 170, height: 170, borderRadius: 85, backgroundColor: '#FFF4D6' },
  hundred: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -10,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    backgroundColor: GREEN,
    boxShadow: `0 3px 0 ${GREEN_DARK}`,
  },
  hundredText: { fontSize: 14.5, lineHeight: 19 },
  arabicDone: { fontSize: 30, lineHeight: 50, color: INK, writingDirection: 'rtl', marginTop: 4 },
  h1: { fontSize: 26, lineHeight: 32, letterSpacing: -0.3, marginTop: -8 },
  verseCard: { padding: 16, gap: 6, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FFF8EA', borderWidth: 1, borderColor: '#F3E2B8' },
  verse: { fontSize: 15.5, lineHeight: 22 },
  verseSrc: { fontSize: 12.5, lineHeight: 17 },
  kursi: { padding: 16, gap: 8, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FFFFFF', boxShadow: CARD },
  kursiTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kursiIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' },
  kursiImg: { width: 22, height: 22 },
  kursiTitle: { fontSize: 16.5, lineHeight: 22, flex: 1 },
  kursiBody: { fontSize: 14, lineHeight: 20 },
  kursiSrc: { fontSize: 12, lineHeight: 16 },
});
