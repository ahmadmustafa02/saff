import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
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
import Svg, { Defs, G, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Gradient } from '@/components/ui/Gradient';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

/** Pops up from below and settles, like the design's "jump". */
export const jumpIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 160 }, { scale: 0.4 }] },
  60: { opacity: 1, transform: [{ translateY: -24 }, { scale: 1.06 }], easing: EASE },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: EASE },
})
  .duration(700)
  .delay(150);

/** Fades up 14px; pass a delay for staggered text and buttons (d1–d4 in the design). */
export function riseIn(delay: number) {
  return new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 14 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE },
  })
    .duration(600)
    .delay(delay);
}

/** Gentle hop after the jump lands. */
export function Hop({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    y.set(withDelay(1000, withRepeat(withSequence(withTiming(-16, { duration: 550, easing: Easing.inOut(Easing.ease) }), withTiming(0, { duration: 550, easing: Easing.inOut(Easing.ease) })), -1)));
    return () => cancelAnimation(y);
  }, [y, reduce]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

const RAY_SIZE = 520;

/** Soft white sun rays turning slowly behind the hero, fading out toward the edge. */
function Rays({ top }: { top: number }) {
  const reduce = useReducedMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    spin.set(withRepeat(withTiming(360, { duration: 26000, easing: Easing.linear }), -1));
    return () => cancelAnimation(spin);
  }, [spin, reduce]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get()}deg` }] }));
  const c = RAY_SIZE / 2;
  const wedges = Array.from({ length: 12 }, (_, i) => {
    const a0 = ((i * 30 - 90) * Math.PI) / 180;
    const a1 = ((i * 30 + 12 - 90) * Math.PI) / 180;
    return `M${c} ${c} L${c + c * Math.cos(a0)} ${c + c * Math.sin(a0)} A${c} ${c} 0 0 1 ${c + c * Math.cos(a1)} ${c + c * Math.sin(a1)} Z`;
  }).join(' ');
  return (
    <Animated.View pointerEvents="none" style={[styles.rays, { top, marginLeft: -c }, s]}>
      <Svg width={RAY_SIZE} height={RAY_SIZE}>
        <Defs>
          <RadialGradient id="fade" cx="50%" cy="50%" r="50%">
            <Stop offset="0.2" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="0.68" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
          <Mask id="m">
            <Rect width={RAY_SIZE} height={RAY_SIZE} fill="url(#fade)" />
          </Mask>
        </Defs>
        <G mask="url(#m)">
          <Path d={wedges} fill="rgba(255,255,255,0.75)" />
        </G>
      </Svg>
    </Animated.View>
  );
}

const PETAL_COLORS = ['#F59AB0', '#FBD26A', '#FFFFFF', '#8FD6B0', '#F7B37A'];

function Petal({ x, color, duration, delay, fall }: { x: number; color: string; duration: number; delay: number; fall: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1)));
    return () => cancelAnimation(t);
  }, [t, duration, delay]);
  const s = useAnimatedStyle(() => ({
    transform: [{ translateX: t.get() * 40 }, { translateY: -30 + t.get() * fall }, { rotate: `${t.get() * 540}deg` }],
  }));
  return <Animated.View style={[styles.petal, { left: x, backgroundColor: color }, s]} />;
}

/** Petals drifting down the whole screen. Skipped when Reduce Motion is on. */
function Petals({ count = 26 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [petals] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      color: PETAL_COLORS[i % PETAL_COLORS.length],
      duration: 3000 + Math.random() * 3000,
      delay: Math.random() * 2500,
    })),
  );
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {petals.map((p, i) => (
        <Petal key={i} x={p.x * width} color={p.color} duration={p.duration} delay={p.delay} fall={height + 60} />
      ))}
    </View>
  );
}

/** Mint-to-cream backdrop with turning rays and, optionally, falling petals. */
export function CelebrateBackdrop({ raysTop = 150, petals = false }: { raysTop?: number; petals?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Gradient colors={['#DDF2E4', '#F7F1DA']} />
      <Rays top={raysTop} />
      {petals ? <Petals /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rays: { position: 'absolute', left: '50%', width: RAY_SIZE, height: RAY_SIZE },
  petal: {
    position: 'absolute',
    top: 0,
    width: 14,
    height: 14,
    borderTopLeftRadius: 8.4,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 8.4,
    borderBottomRightRadius: 8.4,
  },
});
