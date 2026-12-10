import { memo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { SkyPeriod } from '@/features/prayer/times';

import { SkyLife } from './SkyLife';

type Palette = {
  skyTop: string;
  skyBottom: string;
  sun: string;
  glow: string;
  sunX: number;
  sunY: number;
  /** distant city of domes and minarets */
  far: string;
  /** the masjid */
  wall: string;
  shade: string;
  dome: string;
  domeShade: string;
  recess: string;
  /** courtyard */
  ground: string;
  groundEdge: string;
  /** windows glow at Fajr, Maghrib and Isha */
  lit?: string;
  cloud: string;
  night?: boolean;
};

/**
 * One masjid, five lights: dawn for Fajr, clear noon for Dhuhr, golden Asr,
 * rose Maghrib with the lamps coming on, and Isha under the crescent.
 */
const palettes: Record<SkyPeriod, Palette> = {
  dawn: {
    skyTop: '#D9D3E2',
    skyBottom: '#F6E2D2',
    sun: '#F4B98C',
    glow: '#FAD4B6',
    sunX: 70,
    sunY: 236,
    far: '#D6CBCF',
    wall: '#F2E6DA',
    shade: '#E2D2C3',
    dome: '#7FA894',
    domeShade: '#6E9784',
    recess: '#CDB9A8',
    ground: '#E6D6C6',
    groundEdge: '#D9C6B4',
    lit: '#F6C987',
    cloud: '#FBEFE6',
  },
  morning: {
    skyTop: '#C9E0EE',
    skyBottom: '#EEF4F2',
    sun: '#F8D78F',
    glow: '#FCEBC4',
    sunX: 312,
    sunY: 170,
    far: '#C6D8DE',
    wall: '#FBF7F0',
    shade: '#E9E1D3',
    dome: '#2F9468',
    domeShade: '#25805A',
    recess: '#D3C8B7',
    ground: '#EDE5D8',
    groundEdge: '#E0D5C4',
    cloud: '#FFFFFF',
  },
  afternoon: {
    skyTop: '#D6E3E7',
    skyBottom: '#F6EEDD',
    sun: '#F5C46A',
    glow: '#FBE3B4',
    sunX: 318,
    sunY: 176,
    far: '#D3D5CC',
    wall: '#F8EEDF',
    shade: '#E8D8BF',
    dome: '#3E9468',
    domeShade: '#33805A',
    recess: '#D6C3A5',
    ground: '#EEE1CB',
    groundEdge: '#E1D0B4',
    cloud: '#FFFFFF',
  },
  sunset: {
    skyTop: '#D8C2D0',
    skyBottom: '#F7D6C0',
    sun: '#EF9A70',
    glow: '#F7C2A0',
    sunX: 316,
    sunY: 232,
    far: '#D3BDBE',
    wall: '#F0DCCD',
    shade: '#DFC2AE',
    dome: '#6E957E',
    domeShade: '#5E846E',
    recess: '#BFA08D',
    ground: '#E5CBB8',
    groundEdge: '#D6B9A4',
    lit: '#F5B877',
    cloud: '#FBE9E0',
  },
  night: {
    skyTop: '#0E1729',
    skyBottom: '#1D2944',
    sun: '#EFE7CC',
    glow: '#3A4766',
    sunX: 300,
    sunY: 172,
    far: '#202C46',
    wall: '#2B3956',
    shade: '#24314B',
    dome: '#2F7A57',
    domeShade: '#276749',
    recess: '#18223A',
    ground: '#222E48',
    groundEdge: '#1C2740',
    lit: '#F3C771',
    cloud: '#232F4A',
    night: true,
  },
};

/** The land colour at the bottom of the scene, so content below can sit on the same ground. */
export function heroGround(period: SkyPeriod) {
  return palettes[period].ground;
}

export function heroTextColors(period: SkyPeriod) {
  return period === 'night'
    ? {
        primary: '#FFFFFF',
        secondary: 'rgba(255,255,255,0.78)',
        glass: 'rgba(255,255,255,0.12)',
        glassBorder: 'rgba(255,255,255,0.18)',
      }
    : {
        primary: '#14323B',
        secondary: '#3F4247',
        glass: 'rgba(255,255,255,0.6)',
        glassBorder: 'rgba(255,255,255,0.9)',
      };
}

const STARS: [number, number, number][] = [
  [34, 60, 1.3],
  [80, 120, 1],
  [128, 46, 1.4],
  [176, 92, 1],
  [214, 34, 1.2],
  [252, 150, 1],
  [352, 40, 1.1],
  [372, 130, 1.3],
  [60, 180, 1],
  [140, 170, 1.1],
  [236, 196, 1],
  [20, 140, 1],
];

/** Onion-ish dome sitting on (cx, base). */
function dome(cx: number, base: number, w: number, h: number) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  return `M${l} ${base} C${l} ${base - h * 0.62} ${cx - w * 0.16} ${base - h * 0.72} ${cx} ${base - h} C${cx + w * 0.16} ${base - h * 0.72} ${r} ${base - h * 0.62} ${r} ${base} Z`;
}

/** Pointed arch opening, bottom-left at (x, bottom). */
function arch(x: number, bottom: number, w: number, h: number) {
  const top = bottom - h;
  const spring = top + w * 0.62;
  return `M${x} ${bottom} V${spring} C${x} ${top + w * 0.2} ${x + w * 0.35} ${top + w * 0.06} ${x + w / 2} ${top} C${x + w * 0.65} ${top + w * 0.06} ${x + w} ${top + w * 0.2} ${x + w} ${spring} V${bottom} Z`;
}

/** Upward-opening crescent finial, drawn as a shape (no overlay disc). */
function crescent(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy} A${r} ${r} 0 0 0 ${cx + r} ${cy} A${r * 1.05} ${r * 0.75} 0 0 1 ${cx - r} ${cy} Z`;
}

/** Eight-point star (khatam), the classic tile motif. */
export function star8(cx: number, cy: number, r: number) {
  const inner = r * 0.7654;
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : inner;
    d += `${i === 0 ? 'M' : 'L'}${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)} `;
  }
  return `${d}Z`;
}

function Minaret({ x, base, h, p }: { x: number; base: number; h: number; p: Palette }) {
  const w = 10;
  const top = base - h;
  return (
    <G>
      <Rect x={x - w / 2} y={top + 14} width={w} height={h - 14} fill={p.wall} />
      <Rect x={x + 1} y={top + 14} width={w / 2 - 1} height={h - 14} fill={p.shade} />
      {/* balconies */}
      <Rect x={x - 8} y={top + h * 0.34} width={16} height={4} rx={1} fill={p.shade} />
      <Rect x={x - 7} y={top + 26} width={14} height={3.5} rx={1} fill={p.shade} />
      <Path d={arch(x - 2.2, top + h * 0.3, 4.4, 9)} fill={p.lit ?? p.recess} />
      {/* cap and crescent finial */}
      <Path d={`M${x - 6} ${top + 15} L${x} ${top} L${x + 6} ${top + 15} Z`} fill={p.dome} />
      <Rect x={x - 0.6} y={top - 7} width={1.2} height={7} fill={p.domeShade} />
      <Path d={crescent(x, top - 9.5, 2.8)} fill={p.domeShade} />
    </G>
  );
}

/**
 * Full-bleed illustrated masjid behind the top of Today.
 * Parallax: the scene drifts at 40% of scroll speed and stretches when pulled down.
 */
export const HeroScene = memo(function HeroScene({
  period,
  height,
  scrollY,
  align = 'center',
  width: fixedWidth,
  compact = false,
  alive = false,
}: {
  period: SkyPeriod;
  height: number;
  scrollY: SharedValue<number>;
  /** Fit inside a card instead of the full screen width. */
  width?: number;
  /** For cards: a clean left side for text and a soft ground instead of the arcade. */
  compact?: boolean;
  /** 'right' moves the masjid aside so a headline on the left has clear sky. */
  align?: 'center' | 'right';
  /** Drifting clouds and passing birds (the welcome screen). */
  alive?: boolean;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const width = fixedWidth ?? screenWidth;
  const p = palettes[period];
  const pane = p.lit ?? p.recess;
  const sunX = align === 'right' && p.sunX < 195 ? 390 - p.sunX - 40 : p.sunX;

  const parallax = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      transform: [{ translateY: y > 0 ? -y * 0.4 : y / 2 }, { scale: interpolate(y, [-height, 0], [2, 1], 'clamp') }],
    };
  });

  return (
    <Animated.View pointerEvents="none" aria-hidden style={[styles.wrap, { width, height }, parallax]}>
      <Svg width={width} height={height} viewBox="0 0 390 400" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id={`sky-${period}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.skyTop} />
            <Stop offset="1" stopColor={p.skyBottom} />
          </LinearGradient>
          <RadialGradient id={`glow-${period}`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={p.glow} stopOpacity={0.9} />
            <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`lamp-${period}`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={p.lit ?? '#000000'} stopOpacity={p.night ? 0.35 : 0.22} />
            <Stop offset="1" stopColor={p.lit ?? '#000000'} stopOpacity={0} />
          </RadialGradient>
          <Mask id={`moon-${period}`}>
            <Rect width={390} height={400} fill="#FFFFFF" />
            <Circle cx={sunX + 9} cy={p.sunY - 6} r={17} fill="#000000" />
          </Mask>
        </Defs>

        <Rect width={390} height={400} fill={`url(#sky-${period})`} />

        {p.night ? (
          <G>
            {STARS.map(([x, y, r]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#D7DEEC" opacity={0.85} />
            ))}
            <Circle cx={sunX} cy={p.sunY} r={70} fill={`url(#glow-${period})`} />
            <Circle cx={sunX} cy={p.sunY} r={20} fill={p.sun} mask={`url(#moon-${period})`} />
          </G>
        ) : (
          <G>
            <Circle cx={sunX} cy={p.sunY} r={90} fill={`url(#glow-${period})`} />
            <Circle cx={sunX} cy={p.sunY} r={24} fill={p.sun} />
            {alive ? null : (
              <>
                <G opacity={0.9}>
                  <Ellipse cx={214} cy={58} rx={30} ry={8} fill={p.cloud} />
                  <Ellipse cx={232} cy={51} rx={19} ry={9} fill={p.cloud} />
                  <Ellipse cx={46} cy={120} rx={24} ry={6} fill={p.cloud} opacity={0.8} />
                </G>
                <Path d="M226 214 q5 -5 10 0 q5 -5 10 0" stroke="#6B6F74" strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.45} />
                <Path d="M252 202 q4 -4 8 0 q4 -4 8 0" stroke="#6B6F74" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.35} />
              </>
            )}
          </G>
        )}

        {/* Distant city, hazy. */}
        <G fill={p.far}>
          {compact ? null : (
            <>
              <Path d="M0 330 V300 H40 V330 Z" />
              <Path d={dome(20, 301, 34, 30)} />
              <Rect x={50} y={262} width={6} height={68} />
              <Path d="M49 263 L53 248 L57 263 Z" />
              <Path d="M64 330 V310 H96 V330 Z" />
              <Path d={dome(80, 311, 26, 22)} />
            </>
          )}
          <Path d="M296 330 V306 H336 V330 Z" />
          <Path d={dome(316, 307, 34, 32)} />
          <Rect x={344} y={256} width={6} height={74} />
          <Path d="M343 257 L347 242 L351 257 Z" />
          <Path d="M352 330 V314 H390 V330 Z" />
          <Path d={dome(372, 315, 28, 24)} />
        </G>

        {/* The masjid. */}
        <G transform={align === 'right' ? 'translate(300 364) scale(0.78) translate(-195 -364)' : undefined}>
          {p.lit ? <Circle cx={195} cy={300} r={120} fill={`url(#lamp-${period})`} /> : null}

          <Minaret x={104} base={364} h={170} p={p} />
          <Minaret x={286} base={364} h={170} p={p} />

          {/* prayer hall */}
          <Rect x={118} y={298} width={154} height={66} fill={p.wall} />
          <Rect x={195} y={298} width={77} height={66} fill={p.shade} opacity={0.45} />
          <Rect x={116} y={294} width={158} height={6} rx={1.5} fill={p.shade} />

          {/* side domes */}
          <Path d={dome(140, 295, 30, 24)} fill={p.dome} />
          <Path d={dome(250, 295, 30, 24)} fill={p.dome} />

          {/* drum and main dome */}
          <Rect x={158} y={276} width={74} height={20} fill={p.wall} />
          <Rect x={195} y={276} width={37} height={20} fill={p.shade} opacity={0.45} />
          {[166, 180, 203, 217].map((x) => (
            <Path key={`dw-${x}`} d={arch(x, 292, 7, 12)} fill={pane} />
          ))}
          <Path d={dome(195, 278, 86, 70)} fill={p.dome} />
          <Path d="M195 278 C214 262 230 254 238 266 C236 246 222 224 195 208 Z" fill={p.domeShade} opacity={0.7} />
          <Rect x={194.3} y={198} width={1.4} height={11} fill={p.domeShade} />
          <Path d={crescent(195, 194, 4)} fill={p.domeShade} />

          {/* door and windows */}
          <Path d={arch(181, 364, 28, 46)} fill={p.shade} />
          <Path d={arch(185, 364, 20, 38)} fill={pane} />
          {[128, 150, 222, 244].map((x) => (
            <Path key={`w-${x}`} d={arch(x, 352, 14, 30)} fill={pane} />
          ))}
        </G>

        {compact ? (
          <>
            {/* A low hill on the left with a few small trees, in the scene's own soft colours. */}
            <Path d="M0 352 C50 330 110 330 170 346 C200 354 220 360 240 366 H0 Z" fill={p.far} opacity={0.55} />
            {[
              [26, 344, 9],
              [48, 338, 11],
              [74, 341, 8],
              [128, 346, 7],
            ].map(([x, y, r]) => (
              <G key={`t-${x}`} opacity={p.night ? 0.7 : 0.85}>
                <Rect x={x - 0.8} y={y} width={1.6} height={r * 0.9} fill={p.recess} />
                <Circle cx={x} cy={y - r * 0.4} r={r * 0.75} fill={p.dome} opacity={0.75} />
                <Circle cx={x - r * 0.45} cy={y} r={r * 0.5} fill={p.domeShade} opacity={0.7} />
                <Circle cx={x + r * 0.45} cy={y + 0.5} r={r * 0.5} fill={p.domeShade} opacity={0.7} />
              </G>
            ))}
            <Path d="M150 362 C147 350 149 340 152 334 C155 340 157 350 154 362 Z" fill={p.domeShade} opacity={0.7} />
            <Path d="M100 364 C98 356 99 350 101 346 C103 350 104 356 102 364 Z" fill={p.domeShade} opacity={0.6} />
            {/* Rolling dunes: the land itself runs on under the card, no white cut-out. */}
            <Path d="M0 362 C60 350 130 352 200 362 C260 370 330 366 390 356 V400 H0 Z" fill={p.groundEdge} />
            <Path d="M0 376 C70 364 150 366 220 377 C290 388 340 384 390 374 V400 H0 Z" fill={p.ground} />
          </>
        ) : (
          <>
            {/* Courtyard arcade with a tiled frieze. */}
            <Rect x={0} y={364} width={390} height={36} fill={p.ground} />
            <Rect x={0} y={364} width={390} height={3} fill={p.groundEdge} />
            <Rect x={0} y={372} width={390} height={28} fill={p.wall} />
            <Rect x={0} y={372} width={390} height={5} fill={p.shade} />
            {Array.from({ length: 13 }, (_, i) => (
              <Path key={`a-${i}`} d={arch(8 + i * 30, 400, 18, 18)} fill={p.recess} opacity={p.night ? 0.9 : 0.7} />
            ))}
            {Array.from({ length: 13 }, (_, i) => (
              <Path key={`s-${i}`} d={star8(32 + i * 30, 374.5, 2.6)} fill={p.dome} opacity={0.85} />
            ))}
          </>
        )}
      </Svg>
      {alive ? <SkyLife width={width} height={height} cloud={p.cloud} night={p.night} clearLeft={align === 'right'} /> : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, transformOrigin: 'top' },
});
