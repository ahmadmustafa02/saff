import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { SkyPeriod } from '@/features/prayer/times';

export type NoorPose = 'idle' | 'cheer' | 'wave' | 'sleep' | 'worry' | 'flower';

const NOOR = {
  idle: { src: require('@/assets/images/clay/noor-idle.png'), ratio: 181 / 351 },
  cheer: { src: require('@/assets/images/clay/noor-cheer.png'), ratio: 218 / 351 },
  wave: { src: require('@/assets/images/clay/noor-wave.png'), ratio: 207 / 351 },
  sleep: { src: require('@/assets/images/clay/noor-sleep.png'), ratio: 183 / 351 },
  worry: { src: require('@/assets/images/clay/noor-worry.png'), ratio: 164 / 351 },
  flower: { src: require('@/assets/images/clay/noor-flower.png'), ratio: 226 / 352 },
} as const;

const HERO = {
  day: require('@/assets/images/clay/hero-day.jpg'),
  dusk: require('@/assets/images/clay/hero-dusk.jpg'),
  night: require('@/assets/images/clay/hero-night.jpg'),
} as const;

const BUTTERFLY = {
  warm: require('@/assets/images/clay/butterfly-warm.png'),
  cool: require('@/assets/images/clay/butterfly-cool.png'),
} as const;

export type SceneLight = keyof typeof HERO;

export function sceneLight(period: SkyPeriod): SceneLight {
  if (period === 'night') return 'night';
  return period === 'dawn' || period === 'sunset' ? 'dusk' : 'day';
}

/** Text colours that stay readable on each sky. */
export function sceneInk(light: SceneLight) {
  return light === 'night'
    ? { primary: '#FFFFFF', secondary: 'rgba(255,255,255,0.82)' }
    : { primary: '#14323B', secondary: '#35525A' };
}

/** Noor the lantern: a slow breathing bob. The pose is swapped by the caller, never morphed. */
/**
 * Noor standing on a soft shadow, gently bobbing. `jump`: hops instead — springs up, squashes on
 * landing, rests a moment, again.
 */
export function Noor({
  pose = 'idle',
  height = 120,
  still = false,
  jump = false,
  style,
}: {
  pose?: NoorPose;
  height?: number;
  still?: boolean;
  jump?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const bob = useSharedValue(0);
  const hop = useSharedValue(0);
  const calm = still || reduce || pose === 'sleep';

  useEffect(() => {
    if (still || reduce) return;
    bob.set(withRepeat(withTiming(1, { duration: pose === 'sleep' ? 2600 : pose === 'cheer' ? 620 : 1700, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(bob);
  }, [bob, still, reduce, pose]);

  // `jump`: after a short pause, two happy hops (1 = top of the hop, negative = squashed on landing),
  // then back to the gentle bob. Once per mount.
  useEffect(() => {
    if (!jump || still || reduce) return;
    const one = [
      withTiming(-0.5, { duration: 150, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 290, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 270, easing: Easing.in(Easing.quad) }),
      withTiming(-0.6, { duration: 90, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 220, easing: Easing.out(Easing.back(2)) }),
    ];
    hop.set(withDelay(600, withSequence(...one, withTiming(0, { duration: 120 }), ...one)));
    return () => cancelAnimation(hop);
  }, [hop, jump, still, reduce]);

  const lift = pose === 'cheer' ? 9 : calm ? 2 : 5;
  const hopLift = height * 0.2;
  const body = useAnimatedStyle(() => {
    const b = bob.get();
    const h = hop.get();
    const up = Math.max(0, h);
    const squash = Math.min(0, h); // −0.6…0
    return {
      transform: [
        { translateY: -lift * b - hopLift * up },
        { scaleX: 1 - 0.04 * up - 0.18 * squash },
        { scaleY: 1 + 0.02 * b + 0.06 * up + 0.2 * squash },
      ],
    };
  });
  const ground = useAnimatedStyle(() => {
    const up = Math.max(0, hop.get());
    return { opacity: 0.22 - 0.08 * bob.get() - 0.1 * up, transform: [{ scaleX: 1 - 0.14 * bob.get() - 0.3 * up }] };
  });

  const n = NOOR[pose];
  const width = height * n.ratio;
  return (
    <View pointerEvents="none" style={[{ width, height, alignItems: 'center' }, style]}>
      <Animated.View style={[styles.ground, { width: width * 0.62 }, ground]} />
      <Animated.View style={[{ width, height, transformOrigin: 'bottom' }, body]}>
        <Image source={n.src} style={{ width, height }} contentFit="contain" transition={180} />
      </Animated.View>
    </View>
  );
}

/** A butterfly that drifts on a lazy loop and flaps. */
export function Butterfly({ kind = 'warm', size = 30, delay = 0, style }: { kind?: keyof typeof BUTTERFLY; size?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const drift = useSharedValue(0);
  const flap = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    drift.set(withDelay(delay, withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), -1, true)));
    flap.set(
      withDelay(
        delay,
        withRepeat(withSequence(withTiming(0.35, { duration: 170, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 170, easing: Easing.inOut(Easing.quad) })), -1),
      ),
    );
    return () => {
      cancelAnimation(drift);
      cancelAnimation(flap);
    };
  }, [drift, flap, reduce, delay]);

  const a = useAnimatedStyle(() => {
    const t = drift.get();
    return {
      transform: [{ translateX: 26 * t }, { translateY: -14 * Math.sin(t * Math.PI) }, { rotate: `${-10 + 20 * t}deg` }, { scaleX: flap.get() }],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.abs, style, a]}>
      <Image source={BUTTERFLY[kind]} style={{ width: size, height: size * 0.79 }} contentFit="contain" />
    </Animated.View>
  );
}

/**
 * The clay garden: sky, meadow, blossom tree and a small masjid, lit for the time of day,
 * with Noor standing in it. Children are drawn on top (headline, chips).
 */
export function ClayScene({
  period,
  height,
  pose = 'idle',
  noorHeight = 124,
  butterflies = true,
  noorCentre,
  children,
  style,
}: {
  period: SkyPeriod;
  height: number;
  pose?: NoorPose;
  noorHeight?: number;
  butterflies?: boolean;
  /** Centre Noor at this fraction of the width (the Today hero), instead of the default spot. */
  noorCentre?: number;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const light = sceneLight(period);
  return (
    <View style={[{ height, overflow: 'hidden' }, style]}>
      <Image source={HERO[light]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={300} />
      {butterflies && light !== 'night' ? (
        noorCentre !== undefined ? (
          <>
            <Butterfly kind="warm" size={36} style={{ left: '25%', bottom: height * 0.56 }} />
            <Butterfly kind="cool" size={34} delay={900} style={{ left: '7%', bottom: height * 0.3 }} />
          </>
        ) : (
          <>
            <Butterfly kind="warm" size={30} style={{ left: '18%', bottom: noorHeight * 0.72 }} />
            <Butterfly kind="cool" size={24} delay={900} style={{ left: '58%', bottom: noorHeight * 0.3 }} />
          </>
        )
      ) : null}
      <Noor
        pose={pose}
        height={noorHeight}
        style={
          noorCentre !== undefined
            ? [styles.noor, { left: `${noorCentre * 100}%`, marginLeft: -(noorHeight * NOOR[pose].ratio) / 2 }]
            : styles.noor
        }
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  noor: { position: 'absolute', left: '40%', bottom: 12 },
  ground: { position: 'absolute', bottom: -3, height: 10, borderRadius: 10, backgroundColor: '#0E2A1C' },
});
