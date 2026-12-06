import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

/** The scene's scale (390×400 viewBox, xMidYMax slice). Heights are placed as fractions of the visible scene, so cropped cards still show sky life. */
function frame(width: number, height: number) {
  const s = Math.max(width / 390, height / 400);
  return { s };
}

/** One full cycle of the cloud clock. Each cloud crosses 1, 2 or 3 times per cycle, so the loop is seamless. */
const CLOUD_CYCLE = 240000;
const FLOCK_CYCLE = 26000;

type CloudSpec = { /** fraction of the visible height */ y: number; w: number; phase: number; laps: number; opacity: number };
const CLOUDS: CloudSpec[] = [
  { y: 0.11, w: 92, phase: 0.1, laps: 1, opacity: 0.95 },
  { y: 0.24, w: 64, phase: 0.55, laps: 2, opacity: 0.85 },
  { y: 0.35, w: 48, phase: 0.8, laps: 3, opacity: 0.7 },
];

function Cloud({ spec, clock, width, height, s, color }: { spec: CloudSpec; clock: SharedValue<number>; width: number; height: number; s: number; color: string }) {
  const w = spec.w * s;
  const h = w * 0.42;
  const style = useAnimatedStyle(() => {
    const p = (spec.phase + clock.get() * spec.laps) % 1;
    return { transform: [{ translateX: -w + p * (width + w) }] };
  });
  return (
    <Animated.View style={[styles.abs, { top: spec.y * height, left: 0, width: w, height: h, opacity: spec.opacity }, style]}>
      <Svg width={w} height={h} viewBox="0 0 100 42">
        <Ellipse cx={50} cy={30} rx={48} ry={11} fill={color} />
        <Ellipse cx={36} cy={22} rx={20} ry={14} fill={color} />
        <Ellipse cx={60} cy={17} rx={22} ry={16} fill={color} />
        <Ellipse cx={78} cy={26} rx={14} ry={10} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** A bird is a soft "m" whose wings beat (scaleY) a little out of step with its neighbours. */
function Bird({ flap, offset, size, color }: { flap: SharedValue<number>; offset: number; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const t = (flap.get() + offset) % 1;
    const beat = Math.sin(t * Math.PI * 2);
    return { transform: [{ scaleY: 0.35 + 0.65 * Math.abs(beat) * (beat > 0 ? 1 : -1) }] };
  });
  return (
    <Animated.View style={[{ width: size, height: size * 0.5 }, style]}>
      <Svg width={size} height={size * 0.5} viewBox="0 0 20 10">
        <Path d="M1 8 Q5.5 1 10 7 Q14.5 1 19 8" stroke={color} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

const FLOCK = [
  { dx: 0, dy: 0, size: 16, offset: 0 },
  { dx: -22, dy: 12, size: 12, offset: 0.35 },
  { dx: 18, dy: 16, size: 11, offset: 0.7 },
];

function Flock({ clock, flap, width, height, s, from }: { clock: SharedValue<number>; flap: SharedValue<number>; width: number; height: number; s: number; from: number }) {
  const span = width + 60 - from;
  const style = useAnimatedStyle(() => {
    const t = clock.get();
    // Crosses during the first 70% of the cycle, then the sky rests before the next pass.
    const p = Math.min(1, t / 0.7);
    return {
      opacity: t < 0.7 ? 1 : 0,
      transform: [{ translateX: from + p * span }, { translateY: Math.sin(t * Math.PI * 6) * 5 - p * 26 * s }],
    };
  });
  return (
    <Animated.View style={[styles.abs, { left: 0, top: height * 0.44, width: 60, height: 40 }, style]}>
      {FLOCK.map((b, i) => (
        <View key={i} style={[styles.abs, { left: 22 + b.dx, top: b.dy }]}>
          <Bird flap={flap} offset={b.offset} size={b.size * s} color="#5E646B" />
        </View>
      ))}
    </Animated.View>
  );
}

/**
 * The scene, alive: clouds drifting across at three speeds and a small flock passing now and then.
 * Off when the phone asks for reduced motion. Birds stay home at night.
 */
export function SkyLife({ width, height, cloud, night, clearLeft }: { width: number; height: number; cloud: string; night?: boolean; /** Text sits on the left: birds only fly over the right side. */ clearLeft?: boolean }) {
  const reduced = useReducedMotion();
  const clouds = useSharedValue(0);
  const flock = useSharedValue(0);
  const flap = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    clouds.set(withRepeat(withTiming(1, { duration: CLOUD_CYCLE, easing: Easing.linear }), -1, false));
    flock.set(withRepeat(withTiming(1, { duration: FLOCK_CYCLE, easing: Easing.linear }), -1, false));
    flap.set(withRepeat(withTiming(1, { duration: 520, easing: Easing.linear }), -1, false));
  }, [reduced, clouds, flock, flap]);

  const { s } = frame(width, height);
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={[styles.abs, { width, height, overflow: 'hidden' }]}>
      {CLOUDS.map((c, i) => (
        <Cloud key={i} spec={c} clock={clouds} width={width} height={height} s={s} color={cloud} />
      ))}
      {night ? null : <Flock clock={flock} flap={flap} width={width} height={height} s={s} from={clearLeft ? width * 0.5 : -60} />}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute', top: 0, left: 0 },
});
