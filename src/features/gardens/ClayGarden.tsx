import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  Keyframe,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Noor, type NoorPose } from '@/components/clay/ClayScene';
import { Text } from '@/components/ui/Text';
import { stageFor } from '@/features/gardens/stages';

const PLOT = require('@/assets/images/clay/garden-plot.jpg');
const PINK = require('@/assets/images/clay/flowers-pink.png');
const DAISY = require('@/assets/images/clay/flowers-daisy.png');
const FLAME = require('@/assets/images/clay/icon-flame.png');
const BUTTERFLY = {
  warm: require('@/assets/images/clay/butterfly-warm.png'),
  cool: require('@/assets/images/clay/butterfly-cool.png'),
} as const;

/** One clay tree per stage (seed … garden); the orchard reuses the garden tree, a little larger. */
export const TREES = [
  { src: require('@/assets/images/clay/tree-1.png'), ratio: 162 / 135, h: 40 },
  { src: require('@/assets/images/clay/tree-2.png'), ratio: 214 / 190, h: 60 },
  { src: require('@/assets/images/clay/tree-3.png'), ratio: 261 / 328, h: 100 },
  { src: require('@/assets/images/clay/tree-4.png'), ratio: 307 / 403, h: 146 },
  { src: require('@/assets/images/clay/tree-5.png'), ratio: 335 / 416, h: 164 },
  { src: require('@/assets/images/clay/tree-6.png'), ratio: 358 / 450, h: 184 },
  { src: require('@/assets/images/clay/tree-6.png'), ratio: 358 / 450, h: 196 },
] as const;

export function treeFor(stageIndex: number) {
  return TREES[Math.max(0, Math.min(TREES.length - 1, stageIndex))];
}

/** The scene is drawn on a 358 × 270 grid and scaled to whatever size it is given. */
const BASE_W = 358;
const BASE_H = 270;
const STEP = 430;
const ORIGIN = { transformOrigin: 'bottom' } as const;

const springOut = Easing.bezier(0.34, 1.56, 0.64, 1);
const stageIn = new Keyframe({
  0: { opacity: 0, transform: [{ scaleX: 0.55 }, { scaleY: 0.35 }] },
  100: { opacity: 1, transform: [{ scaleX: 1 }, { scaleY: 1 }], easing: springOut },
}).duration(500);
const bloomIn = new Keyframe({
  0: { opacity: 1, transform: [{ scaleX: 0.82 }, { scaleY: 0.7 }] },
  55: { opacity: 1, transform: [{ scaleX: 1.05 }, { scaleY: 1.08 }], easing: Easing.out(Easing.quad) },
  78: { opacity: 1, transform: [{ scaleX: 0.99 }, { scaleY: 0.97 }], easing: Easing.inOut(Easing.quad) },
  100: { opacity: 1, transform: [{ scaleX: 1 }, { scaleY: 1 }], easing: Easing.out(Easing.quad) },
}).duration(900);
const stageOut = FadeOut.duration(320);

/**
 * The clay garden plot: a tree for the current stage, Noor, butterflies and today's flowerbed.
 * Each time the screen comes into view the tree grows up through its stages, seed to now.
 */
export function ClayGarden({
  days,
  width,
  height = BASE_H,
  flowers,
  previewStage,
  noorPose = 'idle',
  noorHeight = 96,
  treeScale = 1,
  chips = true,
  children,
  style,
}: {
  days: number;
  width: number;
  height?: number;
  /** How many of today's five flowers are planted. Hidden when undefined. */
  flowers?: number;
  /** Show this stage instead of the real one (the stage picker). */
  previewStage?: number | null;
  noorPose?: NoorPose;
  noorHeight?: number;
  treeScale?: number;
  chips?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const focused = useIsFocused();
  const reduce = useReducedMotion();
  const real = stageFor(days).index;
  const target = previewStage ?? real;
  const sx = width / BASE_W;
  const sy = height / BASE_H;
  const k = Math.min(sx, sy) * treeScale;

  // Grow seed → current stage whenever the garden comes into view.
  const [shown, setShown] = useState({ index: target, final: true, run: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const grown = useRef(false);
  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (!focused) {
      grown.current = false;
      return;
    }
    // Already grown on this visit (the stage picker changed it): just pop to the new stage.
    if (reduce || target <= 0 || grown.current) {
      timers.current.push(setTimeout(() => setShown((s) => ({ index: target, final: true, run: s.run + 1 })), 0));
      return () => timers.current.forEach(clearTimeout);
    }
    grown.current = true;
    const steps = Math.min(target, 4);
    const from = target - steps;
    for (let i = 0; i < steps; i++) {
      timers.current.push(setTimeout(() => setShown((s) => ({ index: from + i, final: false, run: s.run })), 120 + i * STEP));
    }
    timers.current.push(setTimeout(() => setShown((s) => ({ index: target, final: true, run: s.run + 1 })), 120 + steps * STEP));
    return () => timers.current.forEach(clearTimeout);
  }, [focused, reduce, target]);

  const tree = treeFor(shown.index);
  const th = tree.h * k;
  const tw = th * tree.ratio;
  const canopy = th * 0.42;

  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <Image source={PLOT} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" />

      <Sway style={[styles.treeBox, { bottom: 42 * sy, height: treeFor(target).h * k * 1.1 }]}>
        <Animated.View
          key={`${shown.index}-${shown.final ? 'f' : 's'}-${shown.run}`}
          entering={reduce ? undefined : shown.final ? bloomIn : stageIn}
          exiting={reduce ? undefined : stageOut}
          style={[styles.treeLayer, ORIGIN, { width: tw, height: th, marginLeft: -tw / 2 }]}>
          <Image source={tree.src} style={{ width: tw, height: th }} contentFit="contain" />
        </Animated.View>
        {shown.final && shown.run > 0 && !reduce ? <Burst key={shown.run} y={th - canopy} scale={k} /> : null}
      </Sway>

      <Noor pose={noorPose} height={noorHeight * Math.min(sx, sy)} style={[styles.abs, { left: '8%', bottom: 46 * sy }]} />

      {!reduce ? (
        <>
          <Petal x={150 * sx} y={70 * sy} dx={-70 * sx} fall={200 * sy} delay={0} />
          <Petal x={200 * sx} y={60 * sy} dx={50 * sx} fall={200 * sy} delay={3000} />
          <Petal x={180 * sx} y={90 * sy} dx={-20 * sx} fall={170 * sy} delay={5000} />
          <LoopButterfly kind="warm" size={26 * Math.min(sx, sy)} cx={63 * sx} cy={82 * sy} rx={30 * sx} ry={18 * sy} duration={14000} />
          <LoopButterfly kind="cool" size={26 * Math.min(sx, sy)} cx={302 * sx} cy={124 * sy} rx={32 * sx} ry={56 * sy} duration={19000} phase={0.4} />
        </>
      ) : null}

      {flowers !== undefined ? <FlowerBed planted={flowers} scale={Math.min(sx, sy)} /> : null}

      {chips && flowers !== undefined ? (
        <>
          <View style={[styles.chip, styles.chipLeft]}>
            <Image source={FLAME} style={styles.chipFlame} contentFit="contain" />
            <Text variant="footnote" weight="600">{`Day ${days}`}</Text>
          </View>
          <View style={[styles.chip, styles.chipRight]}>
            <Text variant="footnote" weight="600" color="#14693F">{`${flowers} of 5 flowers today`}</Text>
          </View>
        </>
      ) : null}
      {children}
    </View>
  );
}

/** A slow, endless sway around the base of the trunk. */
function Sway({ children, style }: { children: React.ReactNode; style: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.set(withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(t);
  }, [t, reduce]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.6 + 3.2 * t.get()}deg` }] }));
  return <Animated.View style={[style, ORIGIN, a]}>{children}</Animated.View>;
}

const BURST = ['#F59AB0', '#F7B7C6', '#FBD26A', '#8FCB6B', '#B5DD8F', '#FFFFFF'];

/** The moment the tree reaches today's stage: a warm glow and a puff of petals and leaves. */
function Burst({ y, scale }: { y: number; scale: number }) {
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.set(withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) }));
  }, [glow]);
  const g = useAnimatedStyle(() => ({ opacity: 1 - glow.get(), transform: [{ scale: 1 + 7 * glow.get() }] }));
  return (
    <View pointerEvents="none" style={[styles.burst, { bottom: y }]}>
      <Animated.View style={[styles.glow, g]} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = -Math.PI / 2 + (i / 14 - 0.5) * Math.PI * 1.7;
        const d = (60 + ((i * 37) % 45)) * scale;
        return <Leaf key={i} color={BURST[i % BURST.length]} dx={Math.cos(a) * d} dy={Math.sin(a) * d + 30} spin={((i * 97) % 400) - 200} delay={(i % 4) * 30} />;
      })}
    </View>
  );
}

function Leaf({ color, dx, dy, spin, delay }: { color: string; dx: number; dy: number; spin: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration: 1200, easing: Easing.bezier(0.2, 0.7, 0.3, 1) })));
  }, [p, delay]);
  const a = useAnimatedStyle(() => {
    const t = p.get();
    return {
      opacity: t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85,
      transform: [{ translateX: dx * t }, { translateY: dy * t }, { rotate: `${spin * t}deg` }, { scale: 0.4 + 0.6 * t }],
    };
  });
  return <Animated.View style={[styles.leaf, { backgroundColor: color }, a]} />;
}

/** A blossom petal that drifts down from the canopy, again and again. */
function Petal({ x, y, dx, fall, delay }: { x: number; y: number; dx: number; fall: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1)));
    return () => cancelAnimation(p);
  }, [p, delay]);
  const a = useAnimatedStyle(() => {
    const t = p.get();
    return {
      opacity: t < 0.08 ? t / 0.08 : t > 0.85 ? (1 - t) / 0.15 : 0.95,
      transform: [{ translateX: dx * t }, { translateY: fall * t }, { rotate: `${520 * t}deg` }],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.petal, { left: x, top: y }, a]} />;
}

/** A small butterfly on a lazy figure-eight that keeps clear of Noor and the tree. */
function LoopButterfly({
  kind,
  size,
  cx,
  cy,
  rx,
  ry,
  duration,
  phase = 0,
}: {
  kind: keyof typeof BUTTERFLY;
  size: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  duration: number;
  phase?: number;
}) {
  const t = useSharedValue(phase);
  const flap = useSharedValue(1);
  useEffect(() => {
    t.set(withRepeat(withTiming(phase + 1, { duration, easing: Easing.linear }), -1));
    flap.set(withRepeat(withSequence(withTiming(0.3, { duration: 160 }), withTiming(1, { duration: 160 })), -1));
    return () => {
      cancelAnimation(t);
      cancelAnimation(flap);
    };
  }, [t, flap, duration, phase]);
  const a = useAnimatedStyle(() => {
    const th = t.get() * Math.PI * 2;
    return {
      transform: [
        { translateX: cx + rx * Math.sin(th) - size / 2 },
        { translateY: cy + ry * Math.sin(2 * th) * 0.6 + 4 * Math.sin(th * 7) - size * 0.4 },
        { rotate: `${8 * Math.cos(th)}deg` },
        { scaleX: flap.get() },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.fly, a]}>
      <Image source={BUTTERFLY[kind]} style={{ width: size, height: size * 0.79 }} contentFit="contain" />
    </Animated.View>
  );
}

/** Five spots in the soil: a flower for each prayer scanned today, a bare patch for the rest. */
function FlowerBed({ planted, scale }: { planted: number; scale: number }) {
  return (
    <View pointerEvents="none" style={[styles.bed, { bottom: 3 * scale }]}>
      {[0, 1, 2, 3, 4].map((i) =>
        i < planted ? (
          <Bloom key={i} src={i % 2 ? DAISY : PINK} h={42 * scale} delay={i * 600} />
        ) : (
          <View key={i} style={[styles.soil, { width: 26 * scale, height: 9 * scale, marginBottom: 5 * scale }]} />
        ),
      )}
    </View>
  );
}

function Bloom({ src, h, delay }: { src: number; h: number; delay: number }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true)));
    return () => cancelAnimation(t);
  }, [t, delay, reduce]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${-4 + 8 * t.get()}deg` }] }));
  return (
    <Animated.View style={[ORIGIN, a]}>
      <Image source={src} style={{ width: h, height: h }} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  treeBox: { position: 'absolute', left: '50%', width: 0, alignItems: 'center' },
  treeLayer: { position: 'absolute', bottom: 0, left: 0 },
  burst: { position: 'absolute', left: 0, width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,246,200,0.9)', boxShadow: '0 0 24px 18px rgba(255,246,200,0.7)' },
  leaf: { position: 'absolute', width: 9, height: 9, borderTopLeftRadius: 6, borderBottomRightRadius: 6 },
  petal: { position: 'absolute', width: 8, height: 8, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: '#F7A1AE' },
  fly: { position: 'absolute', left: 0, top: 0 },
  bed: { position: 'absolute', left: '5%', right: '5%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  soil: { borderRadius: 99, backgroundColor: 'rgba(138,90,60,0.5)' },
  chip: {
    position: 'absolute',
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    paddingVertical: 5,
    paddingHorizontal: 12,
    boxShadow: '0 2px 8px rgba(20,40,30,0.10)',
  },
  chipLeft: { left: 12, paddingLeft: 9 },
  chipRight: { right: 12 },
  chipFlame: { width: 14, height: 17 },
});
