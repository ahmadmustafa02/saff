import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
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
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { SceneLight } from '@/components/clay/ClayScene';

/**
 * The Today scene, built to the mockup's numbers: a 358×257 frame (the mockup phone's card)
 * scaled to the card's real width, so every phone shows the same picture, only bigger or smaller.
 * Every motion is a CSS keyframe from the mockup, replayed on the UI thread.
 */
export const SCENE_W = 358;
export const SCENE_H = 257;

export type ScenePose = 'flower' | 'wave' | 'cheer' | 'sleep' | 'worry';

const ART = {
  bg: {
    day: require('@/assets/images/clay/hero-exact-sky-clear.jpg'),
    dusk: require('@/assets/images/clay/hero-dusk.jpg'),
    night: require('@/assets/images/clay/hero-night.jpg'),
  },
  clouds: [require('@/assets/images/clay/cloud-1.png'), require('@/assets/images/clay/cloud-2.png'), require('@/assets/images/clay/cloud-3.png')],
  body: require('@/assets/images/clay/noor-x-body.png'),
  arm: require('@/assets/images/clay/noor-x-arm.png'),
  pose: {
    wave: require('@/assets/images/clay/noor-wave.png'),
    cheer: require('@/assets/images/clay/noor-cheer.png'),
    sleep: require('@/assets/images/clay/noor-sleep.png'),
    worry: require('@/assets/images/clay/noor-worry.png'),
  },
  warm: require('@/assets/images/clay/butterfly-warm.png'),
  cool: require('@/assets/images/clay/butterfly-cool.png'),
} as const;

/** The card's colour while its sky loads, close to each picture. */
const PLACEHOLDER = { day: '#9BD3F0', dusk: '#E8B79A', night: '#22305A' } as const;

// CSS timing functions, as worklets.
const EASE = Easing.bezierFn(0.23, 1, 0.32, 1); // the mockup's --ease
const IN_OUT = Easing.bezierFn(0.42, 0, 0.58, 1); // ease-in-out
const CSS_EASE = Easing.bezierFn(0.25, 0.1, 0.25, 1); // ease

type Stops = readonly (readonly [number, number])[];

/** One CSS keyframe track: the value at progress t, eased segment by segment like the browser does. */
function kf(t: number, stops: Stops, ease: (x: number) => number) {
  'worklet';
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i];
    if (t <= b[0]) {
      const a = stops[i - 1];
      const p = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * ease(p);
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * A looping 0→1 clock, like one CSS animation iteration. `phase` is a negative animation-delay
 * (start part-way through), `delay` a positive one.
 */
function useClock(duration: number, run: boolean, { phase = 0, delay = 0 }: { phase?: number; delay?: number } = {}) {
  const t = useSharedValue(phase);
  useEffect(() => {
    if (!run) return;
    const lin = { easing: Easing.linear };
    const loop = withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration, ...lin })), -1, false);
    const first = phase > 0 ? withSequence(withTiming(phase, { duration: 0 }), withTiming(1, { duration: duration * (1 - phase), ...lin }), loop) : loop;
    t.set(delay > 0 ? withDelay(delay, first) : first);
    return () => cancelAnimation(t);
  }, [t, run, duration, phase, delay]);
  return t;
}

// Alternating CSS animations are a there-and-back cycle of twice the length.
const BACK_AND_FORTH: Stops = [
  [0, 0],
  [0.5, 1],
  [1, 0],
];

// ---------- particles, fixed once like the mockup's random fill ----------

const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};
const PETALS = Array.from({ length: 7 }, (_, i) => ({
  left: 250 + rand(i + 1) * 90,
  top: 10 + rand(i + 11) * 60,
  dx: -60 - rand(i + 21) * 150,
  duration: (6 + rand(i + 31) * 4) * 1000,
  delay: i, // seconds before "now" (negative CSS delay)
}));
const SPARKLES = [
  [150, 70],
  [262, 96],
  [170, 196],
  [275, 170],
  [205, 34],
] as const;
const CLOUDS = [
  { top: 16, width: 84, ratio: 146 / 252, duration: 48, delay: 10 },
  { top: 62, width: 62, ratio: 101 / 200, duration: 66, delay: 40 },
  { top: 108, width: 44, ratio: 71 / 142, duration: 84, delay: 62 },
] as const;

// ---------- butterfly flight paths (CSS offset-path), sampled by length ----------

function samplePath(d: string, n = 160) {
  const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const pts: [number, number][] = [];
  let x0 = nums[0];
  let y0 = nums[1];
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6);
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      const u = 1 - t;
      pts.push([
        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      ]);
    }
    x0 = x3;
    y0 = y3;
  }
  pts.push([x0, y0]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const xs: number[] = [];
  const ys: number[] = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const target = (k / n) * total;
    while (j < len.length - 1 && len[j] < target) j++;
    const f = (target - len[j - 1]) / (len[j] - len[j - 1] || 1);
    xs.push(pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f);
    ys.push(pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f);
  }
  return { xs, ys };
}
const F1 = samplePath('M40 172 C58 128 118 124 124 160 C130 196 84 216 56 206 C30 197 24 188 40 172');
const F2 = samplePath('M272 226 C286 178 344 172 347 205 C350 238 302 250 282 243 C269 238 266 233 272 226');
const FLYREST: Stops = [
  [0, 0],
  [0.3, 0.38],
  [0.4, 0.38],
  [0.72, 0.78],
  [0.8, 0.78],
  [1, 1],
];

// ---------- Noor's keyframes ----------

// nin .9s, from below the card: translateY(120%) scale(.6,.8) → overshoot → settle.
const NIN = {
  y: [
    [0, 212 * 1.2],
    [0.55, -14],
    [0.75, 0],
    [1, 0],
  ] as Stops,
  sx: [
    [0, 0.78],
    [0.55, 0.98],
    [0.75, 1.03],
    [1, 1],
  ] as Stops,
  sy: [
    [0, 0.88],
    [0.55, 1.03],
    [0.75, 0.965],
    [1, 1],
  ] as Stops,
};
// hopx .8s, on tap.
const HOPX = {
  y: [
    [0, 0],
    [0.35, -34],
    [0.6, 0],
    [0.8, -8],
    [1, 0],
  ] as Stops,
  sx: [
    [0, 1.08],
    [0.35, 0.94],
    [0.6, 1.07],
    [0.8, 1],
    [1, 1],
  ] as Stops,
  sy: [
    [0, 0.9],
    [0.35, 1.08],
    [0.6, 0.92],
    [0.8, 1],
    [1, 1],
  ] as Stops,
  r: [
    [0, 0],
    [0.35, -4],
    [0.6, 0],
    [1, 0],
  ] as Stops,
};
// flick 3.4s: the halo and the glass light.
const FLICK_O: Stops = [
  [0, 0.55],
  [0.22, 0.8],
  [0.38, 0.6],
  [0.61, 0.9],
  [0.8, 0.65],
  [1, 0.55],
];
const FLICK_S: Stops = [
  [0, 1],
  [0.22, 1.06],
  [0.61, 1.1],
  [1, 1],
];
const BLINK: Stops = [
  [0, 0],
  [0.91, 0],
  [0.94, 1],
  [0.96, 1],
  [1, 0],
];
const WAVE: Stops = [
  [0, -5],
  [0.5, 7],
  [1, -5],
];

const NR = { left: 118, top: SCENE_H - 7 - 212, w: 133, h: 212 };
const HOP_MS = 800;
const HEART_GLYPHS = ['💛', '✨', '🌸'];

type Heart = { id: number; x: number; y: number; r: number; glyph: string };

/**
 * The scene behind Today's headline. `children` is drawn on top in real (unscaled) pixels;
 * `scale` is handed to it so text can size itself to the frame.
 */
export function TodayScene({
  light,
  pose,
  intro,
  children,
}: {
  light: SceneLight;
  pose: ScenePose;
  /** Bumps each time Today comes into view, replaying the entrance like the mockup. */
  intro: SharedValue<number>;
  children?: (scale: number) => React.ReactNode;
}) {
  const reduce = useReducedMotion();
  // Today stays mounted under the other tabs: only animate while it's on screen.
  const focused = useIsFocused();
  const run = !reduce && focused;
  const [width, setWidth] = useState(0);
  // The scene stays hidden until its sky has loaded, then fades in whole (never half-drawn).
  const [painted, setPainted] = useState(false);
  const s = width / SCENE_W;

  // Tap: Noor hops and little hearts fly out.
  const hop = useSharedValue(1);
  const hopping = useSharedValue(0);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const heartId = useRef(0);
  const onTap = () => {
    hop.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: HOP_MS, easing: Easing.linear })));
    hopping.set(1);
    hopping.set(withDelay(850, withTiming(0, { duration: 0 })));
    if (reduce) return;
    const batch: Heart[] = Array.from({ length: 7 }, (_, i) => ({
      id: heartId.current++,
      x: Math.random() * 150 - 75,
      y: -50 - Math.random() * 70,
      r: Math.random() * 80 - 40,
      glyph: HEART_GLYPHS[i % 3],
    }));
    setHearts((h) => [...h, ...batch]);
    const ids = new Set(batch.map((b) => b.id));
    setTimeout(() => setHearts((h) => h.filter((x) => !ids.has(x.id))), 1000);
  };

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <Pressable
      onPress={onTap}
      onLayout={onLayout}
      accessibilityRole="button"
      accessibilityLabel="Say hi to Noor"
      style={[styles.card, { height: width ? SCENE_H * s : SCENE_H, borderRadius: 23 * (s || 1), backgroundColor: PLACEHOLDER[light] }]}>
      {width ? (
        <Animated.View
          style={[styles.frame, { transform: [{ scale: s }], opacity: painted ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 260 }]}
          pointerEvents="none">
          <Image
            source={ART.bg[light]}
            style={styles.bg}
            contentFit="cover"
            contentPosition={{ left: '50%', top: '42%' }}
            transition={painted ? 300 : 0}
            onLoad={() => setPainted(true)}
            onError={() => setPainted(true)}
          />
          {light !== 'night' ? <Sun run={run} /> : null}
          {light === 'day' ? CLOUDS.map((c, i) => <Cloud key={i} index={i} run={run} />) : null}
          {light !== 'night' ? PETALS.map((p, i) => <Petal key={i} {...p} run={run} />) : null}
          {SPARKLES.map(([x, y], i) => (
            <Sparkle key={i} x={x} y={y} delay={i * 550} run={run} />
          ))}
          <Halo run={run} />
          <NoorFigure pose={pose} light={light} run={run} intro={intro} hop={hop} hopping={hopping} hearts={hearts} />
          {light !== 'night' ? (
            <>
              <Butterfly path={F1} art={ART.warm} width={44} duration={15000} run={run} />
              <Butterfly path={F2} art={ART.cool} width={48} duration={18000} phase={6 / 18} run={run} />
            </>
          ) : null}
        </Animated.View>
      ) : null}
      {width ? children?.(s) : null}
    </Pressable>
  );
}

function Sun({ run }: { run: boolean }) {
  const t = useClock(12000, run);
  const a = useAnimatedStyle(() => {
    const k = kf(t.get(), BACK_AND_FORTH, IN_OUT);
    return { opacity: 1 - 0.45 * k, transform: [{ scale: 1 + 0.12 * k }] };
  });
  return (
    <Animated.View style={[styles.sun, a]}>
      <Glow id="sun" color="rgb(255,250,220)" alpha={0.75} stop={0.65} />
    </Animated.View>
  );
}

function Cloud({ index, run }: { index: number; run: boolean }) {
  const c = CLOUDS[index];
  const t = useClock(c.duration * 1000, run, { phase: c.delay / c.duration });
  const travel = 0.58 * SCENE_W;
  const a = useAnimatedStyle(() => {
    const p = t.get();
    return { opacity: p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2, transform: [{ translateX: -90 + (travel + 90) * p }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: c.top, width: c.width }, a]}>
      <Image source={ART.clouds[index]} style={{ width: c.width, height: c.width * c.ratio }} contentFit="contain" />
    </Animated.View>
  );
}

function Petal({ left, top, dx, duration, delay, run }: (typeof PETALS)[number] & { run: boolean }) {
  const t = useClock(duration, run, { phase: ((delay * 1000) % duration) / duration });
  const a = useAnimatedStyle(() => {
    const p = t.get();
    const o = p < 0.08 ? (0.95 * p) / 0.08 : p < 0.85 ? 0.95 - (0.05 * (p - 0.08)) / 0.77 : 0.9 * (1 - (p - 0.85) / 0.15);
    return { opacity: run ? o : 0, transform: [{ translateX: dx * p }, { translateY: 215 * p }, { rotate: `${520 * p}deg` }] };
  });
  return <Animated.View style={[styles.petal, { left, top }, a]} />;
}

function Sparkle({ x, y, delay, run }: { x: number; y: number; delay: number; run: boolean }) {
  const t = useClock(2600, run, { delay });
  const a = useAnimatedStyle(() => {
    const k = kf(t.get(), BACK_AND_FORTH, IN_OUT);
    return { opacity: k, transform: [{ scale: 1 + 0.4 * k }, { rotate: `${45 * k}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: 9, height: 9 }, a]}>
      <Svg width={9} height={9}>
        <Polygon points="4.5,0 5.58,3.42 9,4.5 5.58,5.58 4.5,9 3.42,5.58 0,4.5 3.42,3.42" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

function Halo({ run }: { run: boolean }) {
  const t = useClock(3400, run);
  const a = useAnimatedStyle(() => ({
    opacity: run ? kf(t.get(), FLICK_O, IN_OUT) : 0.55,
    transform: [{ scale: kf(t.get(), FLICK_S, IN_OUT) }],
  }));
  return (
    <Animated.View style={[styles.halo, a]}>
      <Glow id="halo" color="rgb(255,236,150)" alpha={0.85} stop={0.68} />
    </Animated.View>
  );
}

/** A CSS `radial-gradient(color, transparent stop%)` filling its box (farthest-corner ellipse). */
function Glow({ id, color, alpha, stop }: { id: string; color: string; alpha: number; stop: number }) {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id={id} cx="0.5" cy="0.5" rx={0.5 * Math.SQRT2} ry={0.5 * Math.SQRT2} fx="0.5" fy="0.5">
          <Stop offset="0" stopColor={color} stopOpacity={alpha} />
          <Stop offset={stop} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx="50%" ry="50%" fill={`url(#${id})`} />
    </Svg>
  );
}

function NoorFigure({
  pose,
  light,
  run,
  intro,
  hop,
  hopping,
  hearts,
}: {
  pose: ScenePose;
  light: SceneLight;
  run: boolean;
  intro: SharedValue<number>;
  hop: SharedValue<number>;
  hopping: SharedValue<number>;
  hearts: Heart[];
}) {
  const breathT = useClock(3200, run);
  const tiltT = useClock(10400, run);
  const armT = useClock(2800, run);
  const armFast = useClock(280, run);
  const flickT = useClock(3400, run);
  const blinkT = useClock(4800, run);
  const composite = pose === 'flower';
  const night = light === 'night';
  const dusk = light === 'dusk';

  const shadow = useAnimatedStyle(() => {
    const k = kf(breathT.get(), BACK_AND_FORTH, IN_OUT);
    return { opacity: 1 - 0.3 * k, transform: [{ scale: 1 - 0.16 * k }] };
  });
  const hopper = useAnimatedStyle(() => {
    const h = hop.get();
    if (h < 1) {
      return {
        transform: [
          { translateY: kf(h, HOPX.y, EASE) },
          { rotate: `${kf(h, HOPX.r, EASE)}deg` },
          { scaleX: kf(h, HOPX.sx, EASE) },
          { scaleY: kf(h, HOPX.sy, EASE) },
        ],
      };
    }
    // nin runs .9s after a .15s delay, inside the 1.05s intro clock.
    const p = Math.min(1, Math.max(0, (intro.get() * 1050 - 150) / 900));
    return {
      transform: [{ translateY: kf(p, NIN.y, EASE) }, { scaleX: kf(p, NIN.sx, EASE) }, { scaleY: kf(p, NIN.sy, EASE) }],
    };
  });
  const tilt = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.6 + 3.2 * kf(tiltT.get(), BACK_AND_FORTH, IN_OUT)}deg` }] }));
  const breath = useAnimatedStyle(() => {
    const k = kf(breathT.get(), BACK_AND_FORTH, IN_OUT);
    return { transform: [{ translateY: -6 * k }, { scaleX: 1 - 0.015 * k }, { scaleY: 1 + 0.022 * k }] };
  });
  const arm = useAnimatedStyle(() => {
    const t = hopping.get() ? armFast.get() : armT.get();
    return { transform: [{ rotate: `${kf(t, WAVE, IN_OUT)}deg` }] };
  });
  const lite = useAnimatedStyle(() => ({
    opacity: kf(flickT.get(), FLICK_O, IN_OUT),
    transform: [{ scale: kf(flickT.get(), FLICK_S, IN_OUT) }],
  }));
  const eye = useAnimatedStyle(() => ({ transform: [{ scaleY: run ? kf(blinkT.get(), BLINK, CSS_EASE) : 0 }] }));

  return (
    <View style={[styles.nr, (night || !composite) && styles.nrSmall]}>
      {night || dusk ? (
        <View style={[styles.pool, dusk && styles.poolDusk, { left: (composite ? 0.62 : 0.5) * NR.w - 0.95 * NR.w }]}>
          <Glow id="pool" color="rgb(255,214,120)" alpha={0.7} stop={0.62} />
        </View>
      ) : null}
      <Animated.View style={[styles.shadow, !composite && styles.shadowCentre, styles.shadowDeep, shadow]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="shd" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
              <Stop offset="0" stopColor={night ? 'rgb(4,18,14)' : 'rgb(20,60,20)'} stopOpacity={night ? 0.85 : 0.5} />
              <Stop offset="0.55" stopColor={night ? 'rgb(4,18,14)' : 'rgb(20,60,20)'} stopOpacity={night ? 0.7 : 0.42} />
              <Stop offset="1" stopColor="rgb(20,60,20)" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#shd)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.fill, styles.origin, hopper]}>
        <Animated.View style={[styles.fill, styles.origin, tilt]}>
          <Animated.View style={[styles.fill, styles.origin, breath]}>
            {composite ? (
              <>
                <Animated.View style={[styles.fill, styles.armOrigin, arm]}>
                  <Image source={ART.arm} style={styles.fill} contentFit="fill" />
                </Animated.View>
                <Image source={ART.body} style={[styles.fill, night && styles.nightGrade, dusk && styles.duskGrade]} contentFit="fill" />
                <Animated.View style={[styles.lite, lite]}>
                  <Glow id="lite" color="rgb(255,246,196)" alpha={0.3} stop={0.7} />
                </Animated.View>
                <Animated.View style={[styles.eye, { left: 0.527 * NR.w - EYE_W / 2 }, eye]} />
                <Animated.View style={[styles.eye, { left: 0.685 * NR.w - EYE_W / 2 }, eye]} />
              </>
            ) : (
              <>
                <Image source={ART.pose[pose]} style={[styles.fill, night && styles.nightGrade, dusk && styles.duskGrade]} contentFit="contain" />
                {night && pose !== 'sleep' ? (
                  <Animated.View style={[styles.liteNight, lite]}>
                    <Glow id="liteN" color="rgb(255,232,150)" alpha={0.55} stop={0.7} />
                  </Animated.View>
                ) : null}
              </>
            )}
          </Animated.View>
        </Animated.View>
      </Animated.View>
      {hearts.map((h) => (
        <FlyingHeart key={h.id} {...h} />
      ))}
    </View>
  );
}

function FlyingHeart({ x, y, r, glyph }: Heart) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 1000, easing: EASE }));
  }, [t]);
  const a = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: 1 - p,
      transform: [{ translateX: x * p }, { translateY: y * p }, { scale: 1 + 0.5 * p }, { rotate: `${r * p}deg` }],
    };
  });
  return <Animated.Text style={[styles.heart, a]}>{glyph}</Animated.Text>;
}

function Butterfly({
  path,
  art,
  width,
  duration,
  phase = 0,
  run,
}: {
  path: { xs: number[]; ys: number[] };
  art: number;
  width: number;
  duration: number;
  phase?: number;
  run: boolean;
}) {
  const fly = useClock(duration, run, { phase });
  const tiltT = useClock(4800, run);
  const wingT = useClock(320, run);
  const h = (width * 214) / 272;
  const { xs, ys } = path;
  const n = xs.length - 1;

  const pos = useAnimatedStyle(() => {
    const d = kf(fly.get(), FLYREST, IN_OUT) * n;
    const i = Math.min(n - 1, Math.floor(d));
    const f = d - i;
    // offset-path centres the flyer's box on the path; measured in the mockup, the butterfly's
    // own centre sits 11px left and 8.5px up of that point.
    const x = xs[i] + (xs[i + 1] - xs[i]) * f;
    const y = ys[i] + (ys[i + 1] - ys[i]) * f;
    return { transform: [{ translateX: x - 11 - width / 2 }, { translateY: y - 8.5 - h / 2 }] };
  });
  const tilt = useAnimatedStyle(() => {
    const k = kf(tiltT.get(), BACK_AND_FORTH, IN_OUT);
    return { transform: [{ rotate: `${-8 + 16 * k}deg` }, { translateY: 2 - 6 * k }] };
  });
  const left = useAnimatedStyle(() => ({
    transform: [{ perspective: 160 }, { rotateY: `${68 * kf(wingT.get(), BACK_AND_FORTH, IN_OUT)}deg` }],
  }));
  const right = useAnimatedStyle(() => ({
    transform: [{ perspective: 160 }, { rotateY: `${-68 * kf(wingT.get(), BACK_AND_FORTH, IN_OUT)}deg` }],
  }));

  return (
    <Animated.View style={[styles.flyer, pos]}>
      <Animated.View style={[{ width, height: h, flexDirection: 'row' }, tilt]}>
        <Animated.View style={[{ width: width / 2, height: h, overflow: 'hidden', transformOrigin: 'right center' }, left]}>
          <Image source={art} style={{ width, height: h }} contentFit="fill" />
        </Animated.View>
        <Animated.View style={[{ width: width / 2, height: h, overflow: 'hidden', transformOrigin: 'left center' }, right]}>
          <Image source={art} style={{ width, height: h, marginLeft: -width / 2, transform: [{ scaleX: -1 }] }} contentFit="fill" />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** The 1.05s entrance clock for the scene; restart it whenever Today is shown. */
export function useSceneIntro() {
  const intro = useSharedValue(0);
  const focused = useIsFocused();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!focused) return;
    if (reduce) {
      intro.set(1);
      return;
    }
    intro.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1050, easing: Easing.linear })));
  }, [focused, intro, reduce]);
  return intro;
}

/** The mockup's `rise .6s var(--ease) <delay> both`, driven by the scene's intro clock. */
export function useRise(intro: SharedValue<number>, delayMs: number) {
  return useAnimatedStyle(() => {
    const p = EASE(Math.min(1, Math.max(0, (intro.get() * 1050 - delayMs) / 600)));
    return { opacity: p, transform: [{ translateY: 14 * (1 - p) }] };
  });
}

const EYE_W = 0.07 * NR.w;
const EYE_H = 0.054 * NR.h;

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderCurve: 'continuous',
    backgroundColor: '#8FD0F3',
    boxShadow: '0px 8px 22px rgba(20,40,30,0.12)',
  },
  frame: { position: 'absolute', left: 0, top: 0, width: SCENE_W, height: SCENE_H, transformOrigin: 'top left' },
  bg: { position: 'absolute', left: -10, top: -10, width: SCENE_W + 20, height: SCENE_H + 20, transform: [{ scale: 1.02 }] },
  sun: { position: 'absolute', left: -70, top: -90, width: 300, height: 300 },
  petal: {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: '#F7A1AE',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 4,
    borderBottomLeftRadius: 4,
  },
  halo: { position: 'absolute', left: 119, top: SCENE_H - 16 - 190, width: 170, height: 190 },
  nr: { position: 'absolute', left: NR.left, top: NR.top, width: NR.w, height: NR.h },
  // At night Noor is the light in the scene: a little smaller, graded to the dark, with a pool of light on the grass.
  nrSmall: { transform: [{ translateX: -10 }, { scale: 0.84 }], transformOrigin: '50% 100%' },
  poolDusk: { opacity: 0.45 },
  duskGrade: { filter: [{ brightness: 0.93 }, { saturate: 0.95 }] },
  pool: { position: 'absolute', top: NR.h - 40, width: 1.9 * NR.w, height: 80 },
  nightGrade: { filter: [{ brightness: 0.8 }, { saturate: 0.88 }] },
  liteNight: { position: 'absolute', left: 0.2 * NR.w, top: 0.4 * NR.h, width: 0.6 * NR.w, height: 0.46 * NR.h },
  shadowCentre: { left: 0.1 * NR.w },
  shadowDeep: { top: NR.h - 12, height: 22 },
  shadow: { position: 'absolute', left: 0.22 * NR.w, width: 0.8 * NR.w, top: NR.h + 3 - 13, height: 13 },
  fill: { position: 'absolute', left: 0, top: 0, width: NR.w, height: NR.h },
  origin: { transformOrigin: '60% 100%' },
  armOrigin: { transformOrigin: '31.9% 67.2%' },
  lite: {
    position: 'absolute',
    left: 0.606 * NR.w,
    top: 0.64 * NR.h,
    width: 0.44 * NR.w,
    height: 0.34 * NR.h,
  },
  eye: {
    position: 'absolute',
    top: 0.618 * NR.h - EYE_H / 2,
    width: EYE_W,
    height: EYE_H,
    borderRadius: EYE_W,
    backgroundColor: '#FEEBA9',
    borderBottomWidth: 2,
    borderBottomColor: '#3B2A20',
  },
  heart: { position: 'absolute', left: 0.6 * NR.w, top: 0.45 * NR.h, fontSize: 15, lineHeight: 20 },
  flyer: { position: 'absolute', left: 0, top: 0 },
});
