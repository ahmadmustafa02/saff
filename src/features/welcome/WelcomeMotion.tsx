import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { colors } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** Same arch as the masjid in HeroScene, so the lights sit exactly in its windows. */
function arch(x: number, bottom: number, w: number, h: number) {
  const top = bottom - h;
  const spring = top + w * 0.62;
  return `M${x} ${bottom} V${spring} C${x} ${top + w * 0.2} ${x + w * 0.35} ${top + w * 0.06} ${x + w / 2} ${top} C${x + w * 0.65} ${top + w * 0.06} ${x + w} ${top + w * 0.2} ${x + w} ${spring} V${bottom} Z`;
}

/** The masjid's openings, in the order they light: the door, then outward, then the dome. */
const LIGHTS = [
  { d: arch(185, 364, 20, 38), cx: 195, cy: 345, r: 34 },
  { d: arch(150, 352, 14, 30), cx: 157, cy: 337, r: 22 },
  { d: arch(222, 352, 14, 30), cx: 229, cy: 337, r: 22 },
  { d: arch(128, 352, 14, 30), cx: 135, cy: 337, r: 22 },
  { d: arch(244, 352, 14, 30), cx: 251, cy: 337, r: 22 },
  { d: arch(180, 292, 7, 12), cx: 183.5, cy: 286, r: 12 },
  { d: arch(203, 292, 7, 12), cx: 206.5, cy: 286, r: 12 },
  { d: arch(166, 292, 7, 12), cx: 169.5, cy: 286, r: 12 },
  { d: arch(217, 292, 7, 12), cx: 220.5, cy: 286, r: 12 },
];

export type WelcomeTimeline = ReturnType<typeof useWelcomeTimeline>;

/**
 * The welcome opening, about 2.6s after the launch animation:
 * the scene settles in, the masjid's lights come on one by one, the sheet rises,
 * the five prayer dots fill, and the title arrives word by word.
 */
export function useWelcomeTimeline(play: boolean) {
  const reduce = useReducedMotion();
  const scene = useSharedValue(0);
  const lights = useSharedValue(0);
  const breathe = useSharedValue(0);
  const sheet = useSharedValue(0);
  const dots = useSharedValue(0);
  const words = [useSharedValue(0), useSharedValue(0), useSharedValue(0), useSharedValue(0)];
  const body = useSharedValue(0);
  const ctas = useSharedValue(0);

  useEffect(() => {
    if (!play) return;
    const all = [scene, lights, sheet, dots, ...words, body, ctas];
    if (reduce) {
      all.forEach((v) => v.set(withTiming(1, { duration: 300 })));
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    scene.set(withTiming(1, { duration: 1600, easing: EASE }));
    lights.set(withDelay(350, withTiming(1, { duration: 1500, easing: Easing.linear })));
    breathe.set(withDelay(1900, withRepeat(withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }), -1, true)));
    sheet.set(withDelay(250, withSpring(1, { damping: 22, stiffness: 140, mass: 0.9 })));
    dots.set(withDelay(800, withTiming(1, { duration: 900, easing: Easing.linear })));
    words.forEach((v, i) => v.set(withDelay(700 + i * 120 + (i > 1 ? 180 : 0), withTiming(1, { duration: 700, easing: EASE }))));
    body.set(withDelay(1450, withTiming(1, { duration: 600, easing: EASE })));
    ctas.set(withDelay(1650, withSpring(1, { damping: 20, stiffness: 160 })));
    if (Platform.OS !== 'web') timers.push(setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft), 1700));
    return () => timers.forEach(clearTimeout);
    // Shared values are stable; play once when `play` turns on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, reduce]);

  return { scene, lights, breathe, sheet, dots, words, body, ctas };
}

/** The scene drifts in like a slow camera move: a touch closer and lower, settling into place. */
export function useSceneStyle(tl: WelcomeTimeline) {
  return useAnimatedStyle(() => {
    const t = tl.scene.get();
    return { opacity: Math.min(1, 0.2 + t * 1.6), transform: [{ translateY: 18 * (1 - t) }, { scale: 1.1 - 0.1 * t }] };
  });
}

export function useSheetStyle(tl: WelcomeTimeline, distance: number) {
  return useAnimatedStyle(() => ({ transform: [{ translateY: distance * (1 - tl.sheet.get()) }] }));
}

export function useRise(v: SharedValue<number>, distance = 14) {
  return useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()), transform: [{ translateY: distance * (1 - v.get()) }] }));
}

/** Warm lights in the masjid's door and windows, drawn over HeroScene with the same frame. */
export function MasjidLights({ tl, width, height, night }: { tl: WelcomeTimeline; width: number; height: number; night: boolean }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 390 400" preserveAspectRatio="xMidYMax slice" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="wl-glow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FFD27A" stopOpacity={night ? 0.7 : 0.45} />
          <Stop offset="1" stopColor="#FFD27A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {LIGHTS.map((l, i) => (
        <Light key={i} {...l} i={i} tl={tl} />
      ))}
    </Svg>
  );
}

function Light({ d, cx, cy, r, i, tl }: (typeof LIGHTS)[number] & { i: number; tl: WelcomeTimeline }) {
  const start = i / (LIGHTS.length + 1);
  const on = useAnimatedProps(() => ({ fillOpacity: Math.min(1, Math.max(0, (tl.lights.get() - start) * 7)) }));
  const glow = useAnimatedProps(() => {
    const lit = Math.min(1, Math.max(0, (tl.lights.get() - start) * 5));
    return { opacity: lit * (0.8 + 0.2 * tl.breathe.get()), r: r * (0.6 + 0.4 * lit) };
  });
  return (
    <>
      <AnimatedCircle cx={cx} cy={cy} fill="url(#wl-glow)" animatedProps={glow} />
      <AnimatedPath d={d} fill="#F8CF72" animatedProps={on} />
    </>
  );
}

/** Five dots beside the eyebrow, one per prayer, filling in turn. */
export function PrayerDots({ tl }: { tl: WelcomeTimeline }) {
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Dot key={i} i={i} tl={tl} />
      ))}
    </View>
  );
}

function Dot({ i, tl }: { i: number; tl: WelcomeTimeline }) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (tl.dots.get() - i * 0.16) * 4));
    return { opacity: 0.25 + 0.75 * t, transform: [{ scale: 0.7 + 0.3 * t + 0.25 * Math.sin(Math.PI * t) }] };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

/** A title word that rises in. */
export function Word({ v, children, color }: { v: SharedValue<number>; children: string; color: string }) {
  const style = useRise(v, 18);
  return (
    <Animated.View style={style}>
      <Text variant="largeTitle" color={color} style={styles.title}>
        {children}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.accent },
  title: { fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
});
