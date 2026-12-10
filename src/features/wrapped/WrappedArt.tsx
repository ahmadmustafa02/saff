import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Sky gradients for each slide: night, emerald, dawn, lantern-dusk. */
export const SKIES = {
  night: ['#081A24', '#0F2E3A', '#1B4A50'],
  emerald: ['#06261F', '#0E4234', '#1D6A52'],
  dawn: ['#1C2552', '#7A4A78', '#E59B7A', '#F6CF8C'],
  dusk: ['#1A0F24', '#4A1F33', '#8A3A3A'],
  deep: ['#0A1630', '#17305A', '#2D4F7C'],
} as const;
export type SkyName = keyof typeof SKIES;

export function Sky({ name, width, height, id }: { name: SkyName; width: number; height: number; id: string }) {
  const stops = SKIES[name];
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          {stops.map((c, i) => (
            <Stop key={c} offset={i / (stops.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
        <RadialGradient id={`glow-${id}`} cx="50%" cy="38%" r="60%">
          <Stop offset="0" stopColor="#F7D27A" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#F7D27A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#sky-${id})`} />
      <Rect width={width} height={height} fill={`url(#glow-${id})`} />
    </Svg>
  );
}

/** A few stars that twinkle slowly (still when reduced motion is on). */
const STAR_SPOTS: [number, number, number][] = [
  [0.08, 0.07, 2], [0.22, 0.16, 1.4], [0.36, 0.05, 1.6], [0.55, 0.12, 1.2], [0.7, 0.06, 2.2], [0.88, 0.14, 1.5],
  [0.14, 0.3, 1.2], [0.92, 0.32, 1.8], [0.05, 0.46, 1.3], [0.8, 0.24, 1.1], [0.44, 0.22, 1], [0.62, 0.36, 1.3],
];

function Star({ x, y, r, i }: { x: number; y: number; r: number; i: number }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(0.35 + (i % 3) * 0.2);
  useEffect(() => {
    if (reduced) return;
    o.set(withDelay((i * 230) % 1600, withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0.3, { duration: 1600 })), -1, true)));
  }, [o, i, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: '#FFF4D2' }, style]} />;
}

export function Stars({ width, height }: { width: number; height: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STAR_SPOTS.map(([x, y, r], i) => (
        <Star key={i} x={x * width} y={y * height} r={r} i={i} />
      ))}
    </View>
  );
}

/** Crescent moon. */
export function Crescent({ size = 54, color = '#F7D27A' }: { size?: number; color?: string }) {
  const r = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <Mask id={`crescent-${size}`} x={0} y={0} width={size} height={size} maskUnits="userSpaceOnUse">
          <Rect width={size} height={size} fill="#FFFFFF" />
          <Circle cx={r + r * 0.42} cy={r - r * 0.34} r={r * 0.86} fill="#000000" />
        </Mask>
      </Defs>
      <Circle cx={r} cy={r} r={r - 1} fill={color} mask={`url(#crescent-${size})`} />
    </Svg>
  );
}

/** Masjid on the horizon: a dome, two minarets and glowing arched doors. Width-scaled. */
export function Masjid({ width, color = '#06161C', glow = '#F7C64F', opacity = 0.95 }: { width: number; color?: string; glow?: string; opacity?: number }) {
  const h = width * (190 / 360);
  return (
    <Svg width={width} height={h} viewBox="0 0 360 190">
      <G opacity={opacity}>
        <Path
          d="M0 110 H50 V20 L56 6 L62 20 V110 H110 V70 C110 36 140 16 180 8 C220 16 250 36 250 70 V110 H298 V20 L304 6 L310 20 V110 H360 V190 H0 Z"
          fill={color}
        />
      </G>
      <Path d="M180 -4 V8" stroke={glow} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={180} cy={-6} r={3.5} fill={glow} />
      <Path d="M166 110 V86 C166 76 180 70 180 70 C180 70 194 76 194 86 V110 Z" fill={glow} opacity={0.9} />
      <Path d="M128 98 V82 C128 76 136 72 136 72 C136 72 144 76 144 82 V98 Z" fill={glow} opacity={0.6} />
      <Path d="M216 98 V82 C216 76 224 72 224 72 C224 72 232 76 232 82 V98 Z" fill={glow} opacity={0.6} />
      <Rect x={0} y={110} width={360} height={80} fill={color} opacity={opacity} />
    </Svg>
  );
}

/** Hanging lanterns (Ramadan). */
export function Lanterns({ width, leftOnly = false }: { width: number; leftOnly?: boolean }) {
  // Kept to the edges, so they never hang across the crescent or the headline.
  const spots = (
    [
      [0.08, 78],
      [0.2, 36],
      [0.8, 30],
      [0.92, 96],
    ] as const
  ).filter(([x]) => !leftOnly || x < 0.15);
  return (
    <Svg width={width} height={150} style={styles.lanterns}>
      {spots.map(([x, len], i) => {
        const cx = x * width;
        return (
          <G key={i}>
            <Path d={`M${cx} 0 V${len}`} stroke="#E8C77A" strokeWidth={1.2} opacity={0.7} />
            <Path d={`M${cx - 6} ${len} h12 l4 6 h-20 Z`} fill="#C9973F" />
            <Path d={`M${cx - 9} ${len + 6} h18 q2 14 -4 24 h-10 q-6 -10 -4 -24 Z`} fill="#F7C64F" opacity={0.95} />
            <Circle cx={cx} cy={len + 18} r={14} fill="#F7C64F" opacity={0.18} />
            <Path d={`M${cx - 5} ${len + 30} h10 l-2 4 h-6 Z`} fill="#C9973F" />
          </G>
        );
      })}
    </Svg>
  );
}

/** Rising sun for Fajr: climbs from behind the horizon. */
export function RisingSun({ size, delay = 200 }: { size: number; delay?: number }) {
  const reduced = useReducedMotion();
  const y = useSharedValue(reduced ? 0 : size * 0.9);
  useEffect(() => {
    if (!reduced) y.set(withDelay(delay, withTiming(0, { duration: 2200, easing: Easing.out(Easing.cubic) })));
  }, [y, delay, size, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFE7A6" stopOpacity={0.9} />
            <Stop offset="0.45" stopColor="#FFC870" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#FF9F6A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#sunGlow)" />
        <Circle cx={size / 2} cy={size / 2} r={size * 0.2} fill="#FFE29A" />
      </Svg>
    </Animated.View>
  );
}

const HEAT = ['rgba(255,255,255,0.08)', '#5B4A2A', '#8A6A2E', '#B98A3E', '#E0AE4E', '#F7D27A'];

/** One square per day, coloured by on-time prayers (0–5). Year: weeks across; Ramadan: 6 × 5. */
export function Heatmap({ days, from, width, mode, gap: yearGap = 2 }: { days: number[]; from: Date; width: number; mode: 'year' | 'ramadan'; gap?: number }) {
  if (mode === 'ramadan') {
    const cols = 6;
    const gap = 8;
    const cell = Math.floor((width - gap * (cols - 1)) / cols);
    const rows = Math.ceil(days.length / cols);
    return (
      <Svg width={width} height={rows * (cell + gap) - gap}>
        {days.map((v, i) => (
          <G key={i}>
            <Rect x={(i % cols) * (cell + gap)} y={Math.floor(i / cols) * (cell + gap)} width={cell} height={cell} rx={cell * 0.3} fill={HEAT[v] ?? HEAT[0]} />
            {v === 5 ? <Circle cx={(i % cols) * (cell + gap) + cell / 2} cy={Math.floor(i / cols) * (cell + gap) + cell / 2} r={cell * 0.12} fill="#FFF7DE" /> : null}
          </G>
        ))}
      </Svg>
    );
  }
  const start = from.getDay();
  const cols = Math.ceil((days.length + start) / 7);
  const gap = yearGap;
  const cell = Math.max(2, Math.floor((width - gap * (cols - 1)) / cols));
  return (
    <Svg width={cols * (cell + gap) - gap} height={7 * (cell + gap) - gap}>
      {days.map((v, i) => {
        const k = i + start;
        return <Rect key={i} x={Math.floor(k / 7) * (cell + gap)} y={(k % 7) * (cell + gap)} width={cell} height={cell} rx={cell * 0.28} fill={HEAT[v] ?? HEAT[0]} />;
      })}
    </Svg>
  );
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The year as twelve little calendars (3 across), every day a square coloured by on-time
 * prayers. Each month fades in one after another, so the year fills in as you watch.
 */
export function YearCalendar({
  days,
  from,
  width,
  maxHeight,
  Label,
}: {
  days: number[];
  from: Date;
  width: number;
  /** Room for the calendar. On short phones it goes four months across so nothing is cut off. */
  maxHeight?: number;
  Label: (p: { children: string }) => React.ReactNode;
}) {
  const gapX = 14;
  const g = 2;
  const size = (n: number) => {
    const w = Math.floor((width - gapX * (n - 1)) / n);
    const c = Math.floor((w - g * 6) / 7);
    return { w, c, h: (12 / n) * (6 * (c + g) - g + 28) };
  };
  const cols = maxHeight !== undefined && size(3).h > maxHeight ? 4 : 3;
  const { w: blockW, c: cell } = size(cols);
  const year = from.getFullYear();
  const startIdx = (m: number) => Math.round((new Date(year, m, 1).getTime() - new Date(year, 0, 1).getTime()) / 86400000);
  return (
    <View style={[styles.calendar, { width, columnGap: gapX }]}>
      {MONTH_SHORT.map((name, m) => {
        const first = new Date(year, m, 1).getDay();
        const len = new Date(year, m + 1, 0).getDate();
        const off = startIdx(m);
        return (
          <FadeBlock key={name} delay={150 + m * 110} width={blockW}>
            <Label>{name}</Label>
            <Svg width={blockW} height={6 * (cell + g) - g}>
              {Array.from({ length: len }, (_, d) => {
                const k = d + first;
                const v = days[off + d];
                return (
                  <Rect
                    key={d}
                    x={(k % 7) * (cell + g)}
                    y={Math.floor(k / 7) * (cell + g)}
                    width={cell}
                    height={cell}
                    rx={cell * 0.3}
                    fill={v === undefined ? 'rgba(255,255,255,0.04)' : (HEAT[v] ?? HEAT[0])}
                  />
                );
              })}
            </Svg>
          </FadeBlock>
        );
      })}
    </View>
  );
}

function FadeBlock({ delay, width, children }: { delay: number; width: number; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) o.set(withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
  }, [o, delay, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateY: (1 - o.get()) * 8 }, { scale: 0.94 + o.get() * 0.06 }] }));
  return <Animated.View style={[{ width, gap: 4, marginBottom: 10 }, style]}>{children}</Animated.View>;
}

/** Reveals children left to right, like the year filling in. */
export function SweepReveal({ width, duration = 1800, delay = 300, children }: { width: number; duration?: number; delay?: number; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const w = useSharedValue(reduced ? width : 0);
  useEffect(() => {
    if (!reduced) w.set(withDelay(delay, withTiming(width, { duration, easing: Easing.inOut(Easing.cubic) })));
  }, [w, width, duration, delay, reduced]);
  const style = useAnimatedStyle(() => ({ width: w.get() }));
  return (
    <Animated.View style={[{ overflow: 'hidden' }, style]}>
      <View style={{ width }}>{children}</View>
    </Animated.View>
  );
}

/** Counts up to `to` with an ease-out, once. */
export function useCountUp(to: number, duration = 1600, delay = 250) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const tick = (t: number) => {
        if (!start) start = t;
        const p = Math.min(1, (t - start) / duration);
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [to, duration, delay, reduced]);
  return reduced ? to : n;
}

/** Grows from 0 to its height (bars). */
export function GrowBar({ height, delay, color, width, radius = 8 }: { height: number; delay: number; color: string; width: number; radius?: number }) {
  const reduced = useReducedMotion();
  const h = useSharedValue(reduced ? height : 0);
  useEffect(() => {
    if (!reduced) h.set(withDelay(delay, withTiming(height, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [h, height, delay, reduced]);
  const style = useAnimatedStyle(() => ({ height: h.get() }));
  return <Animated.View style={[{ width, borderRadius: radius, backgroundColor: color }, style]} />;
}

/** Gentle breathing scale (the streak flame). */
export function Pulse({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (!reduced) s.set(withRepeat(withSequence(withTiming(1.07, { duration: 900 }), withTiming(1, { duration: 900 })), -1, true));
  }, [s, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  lanterns: { position: 'absolute', top: 0, left: 0 },
  calendar: { flexDirection: 'row', flexWrap: 'wrap' },
});
