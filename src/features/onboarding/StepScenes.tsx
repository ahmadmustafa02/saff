import * as Haptics from 'expo-haptics';
import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  interpolateColor,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { arch, Lantern, Mat } from '@/features/onboarding/OnboardingArt';
import { star8 } from '@/features/today/HeroScene';
import { colors, radius } from '@/theme/tokens';

/**
 * Animated scenes for setup: the same illustrated world as the rest of Saff,
 * but each step moves in its own way. Drawn in a 340×170 space and scaled to the card.
 */
const W = 340;
const H = 170;

const Scale = createContext(1);

function SceneCard({ children, bg }: { children: ReactNode; bg: ReactNode }) {
  const [w, setW] = useState(0);
  const s = w / W;
  return (
    <View style={styles.card} onLayout={(e) => setW(e.nativeEvent.layout.width)} aria-hidden>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
        <Gradients />
        {bg}
      </Svg>
      {w > 0 ? <Scale.Provider value={s}>{children}</Scale.Provider> : null}
    </View>
  );
}

/** A piece of the scene that can move on its own: drawn in scene coordinates, cropped to its box. */
function Layer({
  x,
  y,
  w,
  h,
  style,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  style?: ComponentProps<typeof Animated.View>['style'];
  children: ReactNode;
}) {
  const s = useContext(Scale);
  return (
    <Animated.View style={[{ position: 'absolute', left: x * s, top: y * s, width: w * s, height: h * s }, style]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`${x} ${y} ${w} ${h}`}>
        <Gradients />
        {children}
      </Svg>
    </Animated.View>
  );
}

/** Absolute box in scene coordinates for plain views (labels, dots). */
function useBox(x: number, y: number, w?: number, h?: number) {
  const s = useContext(Scale);
  return { position: 'absolute' as const, left: x * s, top: y * s, ...(w ? { width: w * s } : null), ...(h ? { height: h * s } : null) };
}

function Gradients() {
  return (
    <Defs>
      <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#F6EFE3" />
        <Stop offset="1" stopColor="#EDE2CF" />
      </LinearGradient>
      <LinearGradient id="day" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#E7D3DC" />
        <Stop offset="0.35" stopColor="#CFE4F1" />
        <Stop offset="0.7" stopColor="#F6D4BC" />
        <Stop offset="1" stopColor="#3A4A6E" />
      </LinearGradient>
      <LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#141E35" />
        <Stop offset="1" stopColor="#2B3A5C" />
      </LinearGradient>
      <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D5E8F1" />
        <Stop offset="1" stopColor="#EEF4EF" />
      </LinearGradient>
      <LinearGradient id="doorLight" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FCEBC2" />
        <Stop offset="1" stopColor="#F4C46E" />
      </LinearGradient>
      <RadialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor="#F6C667" stopOpacity={0.6} />
        <Stop offset="1" stopColor="#F6C667" stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id="greenGlow" cx="0.5" cy="0.5" r="0.5">
        <Stop offset="0" stopColor="#10A36A" stopOpacity={0.45} />
        <Stop offset="1" stopColor="#10A36A" stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

/** Gentle forever-loop helper that respects reduced motion. */
function useLoop(sv: SharedValue<number>, make: () => number, deps: unknown[] = []) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!reduce) sv.set(make());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, ...deps]);
}

/** A lantern hanging from the top of its box that sways. */
function SwayingLantern({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  const r = useSharedValue(0);
  useLoop(r, () => withDelay(delay, withRepeat(withSequence(withTiming(4, { duration: 1600 }), withTiming(-4, { duration: 1600 })), -1, true)));
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.get()}deg` }] }));
  const top = y - 40 * s;
  return (
    <Layer x={x - 16 * s} y={top} w={32 * s} h={70 * s} style={[{ transformOrigin: 'top' }, style]}>
      <Lantern x={x} y={y} s={s} />
    </Layer>
  );
}

/** A name tag that springs every time its text changes. */
function NameTag({ text, x, y, tone = 'green' }: { text: string; x: number; y: number; tone?: 'green' | 'gold' }) {
  const s = useContext(Scale);
  const pop = useSharedValue(1);
  useEffect(() => {
    pop.set(withSequence(withTiming(1.05, { duration: 70 }), withSpring(1, { damping: 18, stiffness: 300 })));
  }, [text, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: '-50%' }, { scale: pop.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x * s, top: y * s, alignItems: 'center' }, style]}>
      <View style={[styles.tag, tone === 'gold' && styles.tagGold]}>
        <Text variant="footnote" weight="600" color={tone === 'gold' ? '#6B4A12' : '#FFFFFF'} numberOfLines={1}>
          {text}
        </Text>
      </View>
      <View style={[styles.tagTail, tone === 'gold' && { borderTopColor: '#FFF3D1' }]} />
    </Animated.View>
  );
}

/* ───────────────────────── 1. Username: a lit doorway with your @handle above it ───────────────────────── */

export function DoorScene({ handle, ok }: { handle: string; ok: boolean }) {
  const glow = useSharedValue(0.5);
  useLoop(glow, () => withRepeat(withTiming(1, { duration: 1800 }), -1, true));
  useEffect(() => {
    if (ok) Haptics.selectionAsync();
  }, [ok]);
  const light = useAnimatedStyle(() => ({ opacity: (ok ? 0.75 : 0.35) + glow.get() * 0.25, transform: [{ scale: ok ? 1.08 : 1 }] }));
  return (
    <SceneCard
      bg={
        <G>
          <Rect width={W} height={H} fill="url(#wall)" />
          <Rect x={0} y={14} width={W} height={12} fill="#E4D5BE" />
          {Array.from({ length: 14 }, (_, i) => (
            <Path key={i} d={star8(10 + i * 25, 20, 3.4)} fill="#0B7A4F" opacity={0.55} />
          ))}
          <Path d={arch(116, 150, 108, 116)} fill="#D9C3A0" />
          <Path d={arch(126, 150, 88, 104)} fill="url(#doorLight)" />
          <Rect x={0} y={148} width={W} height={22} fill="#E2D2B8" />
        </G>
      }>
      <Layer x={60} y={60} w={220} h={110} style={light}>
        <Ellipse cx={170} cy={140} rx={100} ry={30} fill="url(#glow)" />
        <Path d="M130 148 L210 148 L250 170 L90 170 Z" fill="#F8DFA2" opacity={0.8} />
      </Layer>
      <SwayingLantern x={84} y={78} s={0.85} />
      <SwayingLantern x={256} y={78} s={0.85} delay={500} />
      <NameTag text={handle ? `@${handle}` : '@you'} x={170} y={70} tone={ok ? 'green' : 'gold'} />
    </SceneCard>
  );
}

/* ───────────────────────── 2. Name: mats drop into a row; yours lights up with your name ───────────────────────── */

function DroppingMat({ i, mine }: { i: number; mine: boolean }) {
  const y = useSharedValue(-70);
  const o = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(150 + i * 110, withSpring(0, { damping: 20, stiffness: 170 })));
    o.set(withDelay(150 + i * 110, withTiming(1, { duration: 200 })));
  }, [i, y, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateY: y.get() }] }));
  const x = 58 + i * 46;
  return (
    <Layer x={x - 2} y={96} w={42} h={56} style={style}>
      <Mat
        x={x}
        y={100}
        w={38}
        h={46}
        base={mine ? '#0B7A4F' : '#CDBFA6'}
        border={mine ? '#E6B655' : '#B8A684'}
        motif={mine ? 'rgba(255,255,255,0.22)' : '#BCAD90'}
      />
    </Layer>
  );
}

export function SaffScene({ name }: { name: string }) {
  const pulse = useSharedValue(0);
  useLoop(pulse, () => withDelay(900, withRepeat(withTiming(1, { duration: 1400 }), -1, true)));
  const glow = useAnimatedStyle(() => ({ opacity: 0.5 + pulse.get() * 0.5, transform: [{ scale: 0.9 + pulse.get() * 0.2 }] }));
  return (
    <SceneCard
      bg={
        <G>
          <Rect width={W} height={H} fill="url(#wall)" />
          {[30, 100, 170, 240].map((x) => (
            <G key={x}>
              <Path d={arch(x + 8, 84, 54, 70)} fill="#E4D5BE" />
              <Path d={arch(x + 16, 84, 38, 58)} fill="#EADFCB" />
            </G>
          ))}
          <Rect x={0} y={84} width={W} height={6} fill="#DCCBAE" />
          {Array.from({ length: 12 }, (_, i) => (
            <Path key={i} d={star8(14 + i * 28, 87, 2.2)} fill="#B9A27C" />
          ))}
          <Rect x={0} y={90} width={W} height={80} fill="#E7DAC4" />
        </G>
      }>
      <Layer x={110} y={92} w={120} h={70} style={glow}>
        <Ellipse cx={170} cy={126} rx={56} ry={34} fill="url(#greenGlow)" />
      </Layer>
      {[0, 1, 2, 3, 4].map((i) => (
        <DroppingMat key={i} i={i} mine={i === 2} />
      ))}
      <NameTag text={name.trim() || 'You'} x={170} y={58} />
    </SceneCard>
  );
}

/* ───────────────────────── 3. Location: the compass spins and finds the qibla ───────────────────────── */

export function CompassScene({ city }: { city: string | null }) {
  const spin = useSharedValue(-320);
  const kaaba = useSharedValue(0);
  const path = useSharedValue(0);
  useEffect(() => {
    spin.set(withSpring(42, { damping: 14, stiffness: 45 }));
    path.set(withDelay(700, withTiming(1, { duration: 700 })));
    kaaba.set(withDelay(1100, withTiming(1, { duration: 500 })));
  }, [spin, path, kaaba]);
  useEffect(() => {
    if (!city) return;
    spin.set(withSequence(withTiming(10, { duration: 220 }), withSpring(42, { damping: 16, stiffness: 90 })));
  }, [city, spin]);
  const needle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() - 42}deg` }] }));
  const k = useAnimatedStyle(() => ({ opacity: kaaba.get() }));
  const s = useContext(Scale);
  const reveal = useAnimatedStyle(() => ({ width: 72 * s * path.get() }));
  return (
    <SceneCard
      bg={
        <G>
          <Rect width={W} height={H} fill="url(#sky)" />
          <Path d="M0 128 C80 116 160 120 240 126 C290 130 320 122 340 120 V170 H0 Z" fill="#CFE2CF" />
          <Circle cx={160} cy={84} r={50} fill="#FFFFFF" />
          <Circle cx={160} cy={84} r={50} fill="none" stroke="#DCE7E1" strokeWidth={3} />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const r1 = i % 6 === 0 ? 38 : 42;
            return (
              <Line
                key={i}
                x1={160 + Math.cos(a) * r1}
                y1={84 + Math.sin(a) * r1}
                x2={160 + Math.cos(a) * 46}
                y2={84 + Math.sin(a) * 46}
                stroke="#9CB8AB"
                strokeWidth={i % 6 === 0 ? 2 : 1}
              />
            );
          })}
          <Path d={star8(160, 84, 30)} fill="#EAF4EE" stroke="#BFD9CB" strokeWidth={1} />
        </G>
      }>
      <Animated.View style={[{ position: 'absolute', left: 194 * s, top: 38 * s, height: 36 * s, overflow: 'hidden' }, reveal]}>
        <Svg width={72 * s} height={36 * s} viewBox="194 38 72 36">
          <Path d="M196 70 C220 52 238 44 262 42" stroke="#0B7A4F" strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
      <Layer x={258} y={18} w={42} h={44} style={k}>
        <G transform="translate(262 22)">
          <Path d="M0 8 L18 2 L34 8 L16 14 Z" fill="#3A3A3A" />
          <Path d="M0 8 L16 14 L16 38 L0 32 Z" fill="#1B1B1B" />
          <Path d="M16 14 L34 8 L34 32 L16 38 Z" fill="#2A2A2A" />
          <Path d="M0 15 L16 21 L34 15 L34 18 L16 24 L0 18 Z" fill="#D9A93E" />
        </G>
      </Layer>
      <Layer x={110} y={34} w={100} h={100} style={needle}>
        <G transform="rotate(42 160 84)">
          <Path d="M160 46 L167 84 L160 92 L153 84 Z" fill="#0B7A4F" />
          <Path d="M160 122 L165 84 L160 78 L155 84 Z" fill="#C9D6CF" />
        </G>
        <Circle cx={160} cy={84} r={4} fill="#E6B655" />
      </Layer>
      {city ? (
        <Animated.View key={city} entering={FadeInDown.duration(300)} style={[boxAt(s, 14, 14), styles.cityPill]}>
          <Icon name="pin" size={14} strokeWidth={2.2} color={colors.accentStrong} />
          <Text variant="footnote" weight="600" color={colors.accentStrong}>
            {city}
          </Text>
        </Animated.View>
      ) : null}
    </SceneCard>
  );
}

function boxAt(s: number, x: number, y: number) {
  return { position: 'absolute' as const, left: x * s, top: y * s };
}

/* ───────────────────────── 4. Prayer times: the sun crosses the day and lights each prayer ───────────────────────── */

const P0 = [30, 128];
const P1 = [90, 10];
const P2 = [250, 10];
const P3 = [310, 128];
function arcPoint(t: number) {
  'worklet';
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]];
}
/** Where a moment of the day sits on the arc: from a little before Fajr to a while after Isha. */
function dayFraction(at: Date, windows: { start: Date }[]) {
  const begin = windows[0].start.getTime() - 40 * 60_000;
  const end = windows[windows.length - 1].start.getTime() + 150 * 60_000;
  return Math.min(1, Math.max(0, (at.getTime() - begin) / (end - begin)));
}

function Marker({ t, mt, label, flip }: { t: SharedValue<number>; mt: number; label: string; flip: boolean }) {
  const s = useContext(Scale);
  const [x, y] = arcPoint(mt);
  const style = useAnimatedStyle(() => {
    const near = t.get() - mt;
    const pop = near >= 0 && near < 0.04 ? interpolate(near, [0, 0.015, 0.04], [1, 1.2, 1]) : 1;
    return { opacity: t.get() >= mt ? 1 : 0.55, transform: [{ scale: pop }] };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x * s - 32 + (label === 'Maghrib' ? -16 : label === 'Isha' ? 8 : 0), width: 64, alignItems: 'center' },
        flip ? { top: y * s - 30, flexDirection: 'column-reverse' } : { top: y * s - 6 },
        style,
      ]}>
      <View style={styles.markDot} />
      <View style={styles.markPill}>
        <Text variant="caption" weight="600" color={colors.text}>
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

/**
 * The real day: each prayer sits on the arc at its actual time, and the sun travels
 * from dawn to where it is right now. The sky follows: pink at Fajr, blue by day,
 * orange at Maghrib, deep night by Isha.
 */
export function TimesScene({ windows }: { windows: { name: string; start: Date }[] }) {
  return (
    <SceneCard bg={null}>
      <DaySky windows={windows} />
    </SceneCard>
  );
}

function DaySky({ windows }: { windows: { name: string; start: Date }[] }) {
  const s = useContext(Scale);
  const t = useSharedValue(0);
  const reduce = useReducedMotion();
  const marks = windows.map((w) => ({ label: w.name[0].toUpperCase() + w.name.slice(1), t: dayFraction(w.start, windows) }));
  const [fajr, , asr, maghrib, isha] = marks.map((m) => m.t);

  useEffect(() => {
    if (reduce) {
      t.set(1);
      return;
    }
    t.set(0);
    t.set(withDelay(400, withTiming(1, { duration: 8000, easing: Easing.inOut(Easing.sin) })));
  }, [t, reduce]);

  // Sky colour at each point of the day.
  const stops = [0, fajr, fajr + 0.07, asr, maghrib - 0.01, maghrib + 0.04, isha, 1];
  const sky = ['#1B2643', '#E3C7D6', '#CFE6F2', '#D6E9F2', '#F2B48E', '#5A4B6E', '#1F2B47', '#151E36'];
  const skyStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.get(), stops, sky) }));
  const nightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, fajr, fajr + 0.07, maghrib, maghrib + 0.05, isha, 1], [0.55, 0.3, 0, 0, 0.3, 0.55, 0.6]),
  }));
  const starStyle = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, fajr + 0.02, fajr + 0.06, maghrib + 0.03, isha, 1], [1, 0.6, 0, 0, 0.9, 1]),
  }));
  const sun = useAnimatedStyle(() => {
    const [x, y] = arcPoint(t.get());
    const size = 28 * s;
    const night = t.get() > maghrib + 0.02 || t.get() < fajr;
    return {
      left: x * s - size / 2,
      top: y * s - size / 2,
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: interpolateColor(
        t.get(),
        [0, fajr, fajr + 0.06, asr, maghrib, maghrib + 0.03, 1],
        ['#EFE7CC', '#F4B98C', '#F8D56E', '#F6C25A', '#EE8A5A', '#EFE7CC', '#EFE7CC'],
      ),
      boxShadow: night ? '0 0 12px rgba(239,231,204,0.7)' : '0 0 18px rgba(248,200,90,0.9)',
    };
  });
  const moonBite = useAnimatedStyle(() => {
    const [x, y] = arcPoint(t.get());
    const size = 24 * s;
    const night = t.get() > maghrib + 0.03 || t.get() < fajr;
    return {
      opacity: night ? 1 : 0,
      left: x * s - size / 2 + 6 * s,
      top: y * s - size / 2 - 4 * s,
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: interpolateColor(t.get(), stops, sky),
    };
  });

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, skyStyle]} />
      <Animated.View style={[StyleSheet.absoluteFill, starStyle]}>
        {[
          [40, 26],
          [96, 18],
          [150, 34],
          [226, 20],
          [292, 30],
          [318, 60],
          [20, 70],
        ].map(([x, y]) => (
          <View key={`${x}-${y}`} style={[styles.star, { position: 'absolute', left: x * s, top: y * s }]} />
        ))}
      </Animated.View>
      <Layer x={0} y={0} w={W} h={H}>
        <Path d="M0 136 C70 124 140 128 200 134 C260 140 310 132 340 128 V170 H0 Z" fill="#DCEBDD" />
        <Path d="M0 150 C80 140 170 144 240 150 C290 154 320 150 340 146 V170 H0 Z" fill="#CFE2CF" />
        <Path d="M30 128 C90 10 250 10 310 128" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" fill="none" />
        <G fill="#B9D3C3">
          <Rect x={150} y={118} width={40} height={14} />
          <Path d="M158 119 C158 106 182 106 182 119 Z" />
          <Rect x={194} y={102} width={4} height={30} />
          <Path d="M193 103 L196 95 L199 103 Z" />
        </G>
      </Layer>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dusk, nightStyle]} pointerEvents="none" />
      {marks.map((m, i) => (
        <Marker key={m.label} t={t} mt={m.t} label={m.label} flip={i === 2 || i === 4} />
      ))}
      <Animated.View style={[{ position: 'absolute' }, sun]} />
      <Animated.View style={[{ position: 'absolute' }, moonBite]} />
    </>
  );
}

/* ───────────────────────── 5. Reminders: a night lantern, twinkling stars, a notification arriving ───────────────────────── */

function Star({ x, y, d }: { x: number; y: number; d: number }) {
  const o = useSharedValue(0.3);
  useLoop(o, () => withDelay(d, withRepeat(withTiming(1, { duration: 900 + d / 2 }), -1, true)));
  const box = useBox(x, y);
  const style = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ scale: 0.7 + o.get() * 0.5 }] }));
  return <Animated.View style={[box, styles.star, style]} />;
}

export function NightScene() {
  const glow = useSharedValue(0);
  const bell = useSharedValue(0);
  useLoop(glow, () => withRepeat(withTiming(1, { duration: 1600 }), -1, true));
  useLoop(bell, () =>
    withDelay(
      900,
      withRepeat(
        withSequence(
          withTiming(16, { duration: 80 }),
          withTiming(-14, { duration: 100 }),
          withTiming(9, { duration: 90 }),
          withTiming(-5, { duration: 90 }),
          withTiming(0, { duration: 80 }),
          withDelay(2200, withTiming(0, { duration: 0 })),
        ),
        -1,
        false,
      ),
    ),
  );
  const g = useAnimatedStyle(() => ({ opacity: 0.55 + glow.get() * 0.45, transform: [{ scale: 0.92 + glow.get() * 0.14 }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${bell.get()}deg` }] }));
  const s = useContext(Scale);
  return (
    <SceneCard
      bg={
        <G>
          <Rect width={W} height={H} fill="url(#night)" />
          <Circle cx={262} cy={44} r={12} fill="#EFE7CC" />
          <Circle cx={268} cy={40} r={11} fill="#1A2440" />
        </G>
      }>
      {[
        [30, 30, 0],
        [70, 70, 400],
        [112, 22, 800],
        [222, 26, 200],
        [300, 84, 600],
        [316, 22, 1000],
        [52, 124, 300],
        [290, 136, 700],
      ].map(([x, y, d]) => (
        <Star key={`${x}-${y}`} x={x} y={y} d={d} />
      ))}
      <Layer x={95} y={20} w={150} h={150} style={g}>
        <Circle cx={170} cy={96} r={72} fill="url(#glow)" />
      </Layer>
      <SwayingLantern x={170} y={90} s={1.9} />
      <Animated.View entering={FadeInDown.delay(700).duration(400)} style={[styles.banner, { left: 14 * s, top: 12 * s }]}>
        <View style={styles.bannerIcon}>
          <Animated.View style={[ring, { transformOrigin: 'top' }]}>
            <Icon name="bell" size={14} strokeWidth={2.2} color={colors.accentStrong} />
          </Animated.View>
        </View>
        <View>
          <Text variant="caption" weight="600" color={colors.text}>
            Asr is open
          </Text>
          <Text variant="caption" color={colors.textSecondary}>
            Your saff is waiting
          </Text>
        </View>
      </Animated.View>
    </SceneCard>
  );
}

/* ───────────────────────── 6. Friend: two mats slide together, a seed sprouts, day one ───────────────────────── */

function Sparkle({ x, y, d }: { x: number; y: number; d: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(d, withSequence(withTiming(1, { duration: 400 }), withRepeat(withTiming(0.6, { duration: 1400 }), -1, true))));
  }, [v, d]);
  const style = useAnimatedStyle(() => ({ opacity: v.get() }));
  return (
    <Layer x={x - 7} y={y - 7} w={14} h={14} style={style}>
      <Path d={star8(x, y, 6)} fill="#E6B655" />
    </Layer>
  );
}

export function TogetherScene() {
  const left = useSharedValue(-130);
  const right = useSharedValue(130);
  const grow = useSharedValue(0);
  const flame = useSharedValue(0);
  const [day, setDay] = useState(0);
  useEffect(() => {
    left.set(withDelay(200, withSpring(0, { damping: 22, stiffness: 120 })));
    right.set(withDelay(200, withSpring(0, { damping: 22, stiffness: 120 })));
    grow.set(withDelay(800, withTiming(1, { duration: 700 })));
    flame.set(withDelay(1200, withTiming(1, { duration: 350 })));
    const t = setTimeout(() => {
      setDay(1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1400);
    return () => clearTimeout(t);
  }, [left, right, grow, flame]);
  const l = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const r = useAnimatedStyle(() => ({ transform: [{ translateX: right.get() }] }));
  const sprout = useAnimatedStyle(() => ({ transform: [{ scale: grow.get() }], opacity: Math.min(1, grow.get() * 3) }));
  const f = useAnimatedStyle(() => ({ transform: [{ scale: flame.get() }], opacity: Math.min(1, flame.get() * 2) }));
  const s = useContext(Scale);
  return (
    <SceneCard
      bg={
        <G>
          <Rect width={W} height={H} fill="url(#sky)" />
          <Path d="M0 132 C90 122 220 126 340 120 V170 H0 Z" fill="#CFE2CF" />
          <Path d={arch(96, 150, 148, 136)} fill="#FBF7EF" />
          <Path d={arch(106, 150, 128, 120)} fill="none" stroke="#E6D3AE" strokeWidth={2} />
          <Rect x={96} y={150} width={148} height={20} fill="#FBF7EF" />
        </G>
      }>
      <Layer x={114} y={88} w={48} h={60} style={l}>
        <Mat x={118} y={92} w={40} h={50} base="#0B7A4F" border="#E6B655" motif="rgba(255,255,255,0.22)" />
      </Layer>
      <Layer x={178} y={88} w={48} h={60} style={r}>
        <Mat x={182} y={92} w={40} h={50} base="#2F5E8C" border="#E6B655" motif="rgba(255,255,255,0.22)" />
      </Layer>
      <Layer x={150} y={100} w={40} h={42} style={[{ transformOrigin: 'bottom' }, sprout]}>
        <Path d="M170 140 V116" stroke="#3E8E5B" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M170 122 C162 122 157 116 156 108 C164 108 169 114 170 122 Z" fill="#5BB27A" />
        <Path d="M170 118 C171 110 176 104 184 103 C183 111 178 117 170 118 Z" fill="#7CC795" />
      </Layer>
      {[
        [122, 36, 1100],
        [218, 40, 1200],
        [146, 22, 1300],
        [196, 24, 1400],
        [170, 14, 1500],
      ].map(([x, y, d]) => (
        <Sparkle key={`${x}-${y}`} x={x} y={y} d={d} />
      ))}
      <Animated.View style={[styles.dayPill, { left: 12 * s, top: 12 * s }, f]}>
        <Icon name="flame" size={16} color={colors.flame} fill={colors.flame} />
        <Text variant="subhead" weight="600" tabular>
          Day {day}
        </Text>
      </Animated.View>
    </SceneCard>
  );
}

/** For content under a scene: springs in with a delay (each step chooses its own entrance). */
export const enter = {
  up: (i: number) =>
    FadeInDown.delay(180 + i * 70)
      .springify()
      .damping(16)
      .stiffness(160),
  pop: (i: number) =>
    ZoomIn.delay(200 + i * 45)
      .springify()
      .damping(13)
      .stiffness(190),
};

const styles = StyleSheet.create({
  card: { width: '100%', aspectRatio: 2, borderRadius: radius.xl + 4, borderCurve: 'continuous', overflow: 'hidden' },
  tag: { paddingHorizontal: 12, height: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: '#0B7A4F', maxWidth: 180 },
  tagGold: { backgroundColor: '#FFF3D1' },
  tagTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#0B7A4F',
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
  },
  markDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: colors.accent },
  markPill: { marginVertical: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.88)' },
  dusk: { backgroundColor: '#152039' },
  star: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#DDE4F2' },
  banner: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  bannerIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  dayPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
  },
});
