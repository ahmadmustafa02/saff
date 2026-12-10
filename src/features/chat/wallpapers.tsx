import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { kv } from '@/features/settings/storage';

export type WallpaperId = 'plain' | 'stars' | 'arches' | 'lanterns' | 'crescents' | 'lattice' | 'emerald' | 'dusk' | 'night';

export type Wallpaper = {
  id: WallpaperId;
  name: string;
  /** Base colour (also what shows behind the header and composer). */
  bg: string;
  /** Labels drawn straight on the wallpaper: times, names, "Seen". */
  label: string;
  dark: boolean;
  /** Your own bubbles, when the usual green would blend in. */
  mine?: { bg: string; text: string };
};

export const WALLPAPERS: Wallpaper[] = [
  { id: 'plain', name: 'Plain', bg: '#F6F7F3', label: '#626D69', dark: false },
  { id: 'stars', name: 'Mint stars', bg: '#EAF5EE', label: '#4F6B5F', dark: false },
  { id: 'arches', name: 'Rose arches', bg: '#FBEDE8', label: '#8A5F55', dark: false },
  { id: 'lanterns', name: 'Lanterns', bg: '#FBF1DD', label: '#7A6440', dark: false },
  { id: 'crescents', name: 'Crescents', bg: '#E7F0F8', label: '#52677A', dark: false },
  { id: 'lattice', name: 'Lavender', bg: '#F1EDF8', label: '#66598A', dark: false },
  { id: 'emerald', name: 'Emerald', bg: '#0E3A2F', label: '#D9E8DF', dark: true, mine: { bg: '#E3C27A', text: '#2B2210' } },
  { id: 'dusk', name: 'Maghrib', bg: '#F3C9AE', label: '#74493A', dark: false },
  { id: 'night', name: 'Night', bg: '#10253A', label: '#C9D8DE', dark: true },
];

const byId = (id: string | null) => WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];

/** The wallpaper picked for one chat, kept on this phone. `key` is e.g. "dm:<friendId>" or "group:<id>". */
export function useChatWallpaper(key: string) {
  const storeKey = `saff.chat.wallpaper.${key}`;
  const [id, setId] = useState<WallpaperId>(() => byId(kv.get(storeKey)).id);
  const set = useCallback(
    (next: WallpaperId) => {
      setId(next);
      if (next === 'plain') kv.remove(storeKey);
      else kv.set(storeKey, next);
    },
    [storeKey],
  );
  return [byId(id), set] as const;
}

/** Fills its parent with the wallpaper (put it first inside the chat screen). `tile` shrinks patterns for thumbnails. */
export function ChatWallpaper({ wallpaper, tile = 1 }: { wallpaper: Wallpaper; tile?: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: wallpaper.bg }]}>
      <Art id={wallpaper.id} scale={tile} />
    </View>
  );
}

type PatternId = Exclude<WallpaperId, 'plain' | 'dusk' | 'night'>;

/** Each pattern: a soft vertical gradient underneath, then a repeating tile. */
const PATTERNS: Record<PatternId, { w: number; h: number; top: string; bottom: string; tile: ReactNode }> = {
  stars: { w: 80, h: 80, top: '#F1F9F3', bottom: '#E1F0E6', tile: <StarTile line="#BFDDC9" fill="#D7ECDD" soft="#E6F4EA" /> },
  emerald: { w: 80, h: 80, top: '#124A3B', bottom: '#0A2C24', tile: <StarTile line="rgba(226,190,110,0.42)" fill="rgba(226,190,110,0.10)" soft="rgba(226,190,110,0.18)" /> },
  arches: { w: 64, h: 168, top: '#FDF4F0', bottom: '#F7E0D8', tile: <ArchTile /> },
  lanterns: { w: 132, h: 200, top: '#FDF7EA', bottom: '#F7E8C8', tile: <LanternTile /> },
  crescents: { w: 128, h: 128, top: '#F0F6FB', bottom: '#DCE9F4', tile: <CrescentTile /> },
  lattice: { w: 48, h: 83.14, top: '#F6F3FB', bottom: '#E8E1F4', tile: <FlowerTile /> },
};

function Art({ id, scale }: { id: WallpaperId; scale: number }) {
  if (id === 'plain') return null;
  if (id === 'dusk') return <Dusk />;
  if (id === 'night') return <Night />;
  const p = PATTERNS[id];
  const pid = `wp-${id}-${Math.round(scale * 100)}`;
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={`${pid}-g`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.top} />
          <Stop offset="1" stopColor={p.bottom} />
        </LinearGradient>
        <RadialGradient id="lanternGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFE7A8" stopOpacity={0.7} />
          <Stop offset="1" stopColor="#FFE7A8" stopOpacity={0} />
        </RadialGradient>
        <Pattern id={pid} patternUnits="userSpaceOnUse" width={p.w * scale} height={p.h * scale}>
          <G scale={scale}>{p.tile}</G>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${pid}-g)`} />
      <Rect width="100%" height="100%" fill={`url(#${pid})`} />
    </Svg>
  );
}

// ───────────────────────── geometry helpers ─────────────────────────

/** Points of a star with `n` tips around cx, cy. */
function starPoints(cx: number, cy: number, outer: number, inner: number, n: number, rot = -Math.PI / 2) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / n;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** A 4-point sparkle. */
const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

// ───────────────────────── tiles ─────────────────────────

/** The star-and-cross pattern: an 8-point star in each cell, crosses where four cells meet, joined by a lattice. */
function StarTile({ line, fill, soft }: { line: string; fill: string; soft: string }) {
  const c = 40;
  const star = starPoints(c, c, 22, 13, 8, -Math.PI / 2);
  const inner = starPoints(c, c, 11, 6.5, 8, -Math.PI / 2 + Math.PI / 8);
  return (
    <>
      <Polygon points={star} fill={fill} stroke={line} strokeWidth={1.3} strokeLinejoin="round" />
      <Polygon points={inner} fill="none" stroke={line} strokeWidth={1} strokeLinejoin="round" />
      <Circle cx={c} cy={c} r={2.4} fill={line} />
      {/* Lattice from the star's diagonal tips out to the corners. */}
      <Path d="M55.6 24.4 L80 0 M24.4 24.4 L0 0 M24.4 55.6 L0 80 M55.6 55.6 L80 80" stroke={line} strokeWidth={1} />
      {[
        [0, 0],
        [80, 0],
        [0, 80],
        [80, 80],
      ].map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Polygon points={starPoints(x, y, 11, 5, 4, -Math.PI / 2)} fill={soft} stroke={line} strokeWidth={1} strokeLinejoin="round" />
        </G>
      ))}
      {[
        [40, 0],
        [0, 40],
        [80, 40],
        [40, 80],
      ].map(([x, y]) => (
        <Circle key={`d${x}-${y}`} cx={x} cy={y} r={1.8} fill={line} />
      ))}
    </>
  );
}

/** Staggered rows of pointed masjid arches, each with an inner arch and a small star finial. */
function ArchTile() {
  const arch = (x: number, y: number) => (
    <G key={`${x}-${y}`} x={x} y={y}>
      <Path d="M6 84 V44 C6 26 20 14 32 8 C44 14 58 26 58 44 V84" fill="#F8E4DC" stroke="#EDC9BC" strokeWidth={1.6} />
      <Path d="M14 84 V46 C14 34 24 25 32 21 C40 25 50 34 50 46 V84" fill="#FCF0EB" stroke="#F2D6CB" strokeWidth={1.2} />
      <Path d="M32 30 C27 34 24 40 24 46 V60 H40 V46 C40 40 37 34 32 30 Z" fill="none" stroke="#F0CFC3" strokeWidth={1} />
      <Polygon points={starPoints(32, 1, 4.2, 2, 8)} fill="#EBC3B5" />
    </G>
  );
  return <>{[arch(0, 0), arch(-32, 84), arch(32, 84)]}</>;
}

/** Hanging lanterns of three sizes with a warm glow, and sparkles between. */
function LanternTile() {
  const lantern = (x: number, drop: number, s: number, key: string) => (
    <G key={key}>
      <Path d={`M${x} 0 V${drop}`} stroke="#E8D3A4" strokeWidth={1} />
      <Circle cx={x} cy={drop + 16 * s} r={20 * s} fill="url(#lanternGlow)" />
      <G x={x} y={drop} scale={s}>
        <Path d="M-2 0 H2 V3 H-2 Z" fill="#D9B26A" />
        <Path d="M-8 7 C-8 2 8 2 8 7 Z" fill="#E2BE78" />
        <Path d="M-9 7 H9 L11 12 V24 C11 29 -11 29 -11 24 V12 Z" fill="#F1DCA8" stroke="#E2BE78" strokeWidth={1} />
        <Path d="M-6 11 H6 V23 C6 26 -6 26 -6 23 Z" fill="#FFF7DF" />
        <Path d="M0 11 V25 M-6 17 H6" stroke="#EFD49A" strokeWidth={0.8} />
        <Circle cx={0} cy={18} r={2.6} fill="#F6C863" />
        <Path d="M-6 29 H6 L3 33 H-3 Z" fill="#E2BE78" />
        <Path d="M0 33 V37" stroke="#E2BE78" strokeWidth={1.2} strokeLinecap="round" />
      </G>
    </G>
  );
  return (
    <>
      {lantern(24, 34, 1, 'a')}
      {lantern(70, 96, 1.25, 'b')}
      {lantern(112, 18, 0.8, 'c')}
      <Path d={sparkle(46, 150, 4)} fill="#EED7A2" />
      <Path d={sparkle(112, 120, 3)} fill="#EED7A2" />
      <Path d={sparkle(16, 112, 2.6)} fill="#EED7A2" />
      <Circle cx={96} cy={176} r={1.6} fill="#EED7A2" />
      <Circle cx={30} cy={186} r={1.2} fill="#EED7A2" />
    </>
  );
}

/** Crescents and four-point sparkles scattered over a pale sky. */
function CrescentTile() {
  const moon = (x: number, y: number, r: number, key: string) => (
    <G key={key}>
      <Circle cx={x} cy={y} r={r * 1.7} fill="#FFFFFF" opacity={0.18} />
      <Path
        d={`M${x + r * 0.35} ${y - r * 0.94} A${r} ${r} 0 1 0 ${x + r * 0.35} ${y + r * 0.94} A${r * 0.8} ${r * 0.8} 0 1 1 ${x + r * 0.35} ${y - r * 0.94} Z`}
        fill="#B9D0E4"
      />
    </G>
  );
  return (
    <>
      {moon(32, 34, 12, 'm1')}
      {moon(96, 98, 8, 'm2')}
      <Path d={sparkle(92, 30, 6)} fill="#C9DCEB" />
      <Path d={sparkle(30, 98, 5)} fill="#CFE0EE" />
      <Path d={sparkle(64, 66, 3.4)} fill="#D2E2EF" />
      <Path d={sparkle(118, 64, 2.6)} fill="#D2E2EF" />
      {[
        [60, 16, 1.4],
        [12, 64, 1.2],
        [74, 118, 1.5],
        [112, 8, 1.1],
        [50, 100, 1],
      ].map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#C6D9E9" />
      ))}
    </>
  );
}

/** The flower-of-life: overlapping circles on a hexagonal grid, with a soft rosette in each cell. */
function FlowerTile() {
  const r = 24;
  const h = 41.57;
  const centres = [
    [0, 0],
    [48, 0],
    [24, h],
    [0, 2 * h],
    [48, 2 * h],
    [24, -h],
    [24, 3 * h],
  ];
  return (
    <>
      {centres.map(([x, y]) => (
        <Circle key={`f${x}-${y}`} cx={x} cy={y} r={r} fill="none" stroke="#D9CFEC" strokeWidth={1.1} />
      ))}
      {[
        [24, 13.86],
        [0, 27.71],
        [48, 27.71],
        [24, 69.28],
      ].map(([x, y]) => (
        <Polygon key={`s${x}-${y}`} points={starPoints(x, y, 5, 2.4, 6)} fill="#DCD2EE" />
      ))}
      {centres.map(([x, y]) => (
        <Circle key={`c${x}-${y}`} cx={x} cy={y} r={2} fill="#D2C6E8" />
      ))}
    </>
  );
}

// ───────────────────────── scenes ─────────────────────────

/** A seeded scatter of stars, the same every time. */
const STARS = Array.from({ length: 46 }, (_, i) => {
  const rnd = (k: number) => {
    const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: rnd(1) * 100, y: rnd(2) * 130, r: 0.18 + rnd(3) * 0.42, o: 0.45 + rnd(4) * 0.55 };
});

/** A masjid with a big dome, two smaller domes and two minarets, standing on the ground line y=200. */
function Masjid({ fill, glow, windows }: { fill: string; glow: string; windows: number }) {
  return (
    <G>
      {/* Minarets */}
      <Path d="M14 200 V150 L13 148 H19 L18 150 V200 Z M12.5 148 H19.5 V146 H12.5 Z M16 140 L19 146 H13 Z" fill={fill} />
      <Path d="M82 200 V150 L81 148 H87 L86 150 V200 Z M80.5 148 H87.5 V146 H80.5 Z M84 140 L87 146 H81 Z" fill={fill} />
      {/* Side halls with small domes */}
      <Path d="M24 200 V178 H38 V200 Z M26 178 C26 172 31 169 31 169 C31 169 36 172 36 178 Z" fill={fill} />
      <Path d="M62 200 V178 H76 V200 Z M64 178 C64 172 69 169 69 169 C69 169 74 172 74 178 Z" fill={fill} />
      {/* Main hall and dome */}
      <Path d="M35 200 V172 H65 V200 Z" fill={fill} />
      <Path d="M36 172 C36 158 44 150 50 146 C56 150 64 158 64 172 Z" fill={fill} />
      <Path d="M50 146 V140" stroke={fill} strokeWidth={0.8} />
      <Circle cx={50} cy={139} r={1.3} fill={glow} />
      {/* Lit arched windows */}
      <G opacity={windows}>
        <Path d="M46 200 V190 C46 186 50 184 50 184 C50 184 54 186 54 190 V200 Z" fill={glow} />
        <Path d="M39 190 V184 C39 182 41 181 41 181 C41 181 43 182 43 184 V190 Z" fill={glow} opacity={0.8} />
        <Path d="M57 190 V184 C57 182 59 181 59 181 C59 181 61 182 61 184 V190 Z" fill={glow} opacity={0.8} />
        <Path d="M29 192 V187 C29 185.5 31 184.5 31 184.5 C31 184.5 33 185.5 33 187 V192 Z" fill={glow} opacity={0.65} />
        <Path d="M67 192 V187 C67 185.5 69 184.5 69 184.5 C69 184.5 71 185.5 71 187 V192 Z" fill={glow} opacity={0.65} />
      </G>
    </G>
  );
}

/** Night: deep sky, a glowing crescent, a field of stars, two hanging lanterns and a lit masjid. */
function Night() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="wpNightSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0B1A2C" />
          <Stop offset="0.55" stopColor="#14324A" />
          <Stop offset="1" stopColor="#1F4F57" />
        </LinearGradient>
        <RadialGradient id="wpNightMoon" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#F6D98A" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#F6D98A" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="wpNightLamp" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFD77A" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD77A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={100} height={200} fill="url(#wpNightSky)" />
      {STARS.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFF6DA" opacity={s.o} />
      ))}
      <Path d={sparkle(22, 40, 1.8)} fill="#FFF1C9" />
      <Path d={sparkle(64, 22, 1.4)} fill="#FFF1C9" />
      <Circle cx={76} cy={44} r={16} fill="url(#wpNightMoon)" />
      <Circle cx={76} cy={44} r={7} fill="#F6D98A" />
      <Circle cx={79.3} cy={41.6} r={6.2} fill="#0F2236" />
      {/* Two lanterns hanging from the top */}
      {[
        [12, 22, 1],
        [40, 12, 0.75],
      ].map(([x, drop, s]) => (
        <G key={x}>
          <Path d={`M${x} 0 V${drop}`} stroke="#C9A65A" strokeWidth={0.25} />
          <Circle cx={x} cy={drop + 5 * s} r={8 * s} fill="url(#wpNightLamp)" />
          <G x={x} y={drop} scale={s * 0.32}>
            <Path d="M-8 7 C-8 2 8 2 8 7 Z" fill="#C9A65A" />
            <Path d="M-9 7 H9 L11 12 V24 C11 29 -11 29 -11 24 V12 Z" fill="#E6B95C" />
            <Path d="M-6 11 H6 V23 C6 26 -6 26 -6 23 Z" fill="#FFE6A6" />
            <Path d="M-6 29 H6 L3 33 H-3 Z" fill="#C9A65A" />
          </G>
        </G>
      ))}
      {/* Distant hills, then the masjid, lifted clear of the message box */}
      <G y={-20}>
        <Path d="M0 186 C20 178 34 182 50 180 C68 178 82 176 100 182 V220 H0 Z" fill="#163A44" opacity={0.8} />
        <Masjid fill="#0A1C24" glow="#F6C863" windows={1} />
        <Rect y={199.5} width={100} height={21} fill="#0A1C24" />
      </G>
    </Svg>
  );
}

/** Maghrib: lavender to peach sky, a low sun, soft clouds, birds going home and a masjid on the hills. */
function Dusk() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="wpDuskSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#CFC6E6" />
          <Stop offset="0.45" stopColor="#F1CBC2" />
          <Stop offset="0.8" stopColor="#F8BE97" />
          <Stop offset="1" stopColor="#F6A878" />
        </LinearGradient>
        <RadialGradient id="wpDuskSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFF1D6" stopOpacity={0.9} />
          <Stop offset="0.35" stopColor="#FFE0B0" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#FFD6A0" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={100} height={200} fill="url(#wpDuskSky)" />
      <Circle cx={30} cy={148} r={34} fill="url(#wpDuskSun)" />
      <Circle cx={30} cy={148} r={8} fill="#FFF3DE" />
      {/* Clouds */}
      <Ellipse cx={70} cy={60} rx={20} ry={3.2} fill="#FBE3DD" opacity={0.75} />
      <Ellipse cx={78} cy={56.5} rx={9} ry={3} fill="#FBE3DD" opacity={0.75} />
      <Ellipse cx={22} cy={96} rx={16} ry={2.6} fill="#FCE6DB" opacity={0.7} />
      <Ellipse cx={86} cy={128} rx={14} ry={2.2} fill="#FDE3D2" opacity={0.7} />
      {/* Birds */}
      {[
        [60, 92, 1.4],
        [66, 88, 1.1],
        [71, 94, 0.9],
        [55, 99, 0.8],
      ].map(([x, y, s]) => (
        <Path key={`${x}-${y}`} d={`M${x - 2 * s} ${y} Q${x - s} ${y - 1.2 * s} ${x} ${y} Q${x + s} ${y - 1.2 * s} ${x + 2 * s} ${y}`} stroke="#A9746A" strokeWidth={0.35} fill="none" />
      ))}
      {/* Layered hills and the masjid, lifted clear of the message box */}
      <G y={-20}>
        <Path d="M0 182 C18 172 36 176 52 174 C70 172 86 170 100 176 V220 H0 Z" fill="#E59C7C" opacity={0.55} />
        <Path d="M0 190 C22 184 40 188 60 186 C76 184 90 186 100 189 V220 H0 Z" fill="#D9876B" opacity={0.5} />
        <Masjid fill="#B76A57" glow="#FFE2A8" windows={0.85} />
        <Rect y={199.5} width={100} height={21} fill="#B76A57" />
      </G>
    </Svg>
  );
}
