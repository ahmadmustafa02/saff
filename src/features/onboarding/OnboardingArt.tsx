import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { star8 } from '@/features/today/HeroScene';
import { radius } from '@/theme/tokens';

export type ArtKind = 'saff' | 'location' | 'times' | 'reminders' | 'together' | 'door' | 'letter' | 'group';

const W = 340;
const H = 160;

/** Pointed (mihrab) arch with bottom-left at (x, bottom). */
export function arch(x: number, bottom: number, w: number, h: number) {
  const top = bottom - h;
  const spring = top + w * 0.62;
  return `M${x} ${bottom} V${spring} C${x} ${top + w * 0.2} ${x + w * 0.35} ${top + w * 0.06} ${x + w / 2} ${top} C${x + w * 0.65} ${top + w * 0.06} ${x + w} ${top + w * 0.2} ${x + w} ${spring} V${bottom} Z`;
}

/** A prayer mat seen from the front: border, inner field and a small mihrab motif. */
export function Mat({ x, y, w, h, base, border, motif }: { x: number; y: number; w: number; h: number; base: string; border: string; motif: string }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={3} fill={base} />
      <Rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={2} fill="none" stroke={border} strokeWidth={1.6} />
      <Path d={arch(x + w * 0.24, y + h * 0.78, w * 0.52, h * 0.58)} fill={motif} />
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <Line key={f} x1={x + w * f} y1={y + h} x2={x + w * f} y2={y + h + 3} stroke={border} strokeWidth={1} />
      ))}
    </G>
  );
}

export function Lantern({ x, y, s = 1, glow = '#F6C667' }: { x: number; y: number; s?: number; glow?: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Line x1={0} y1={-40} x2={0} y2={-14} stroke="#9C7A4A" strokeWidth={1.4} />
      <Path d="M-6 -14 L6 -14 L9 -9 L-9 -9 Z" fill="#B8894A" />
      <Path d="M-11 -9 L11 -9 L13 12 L0 22 L-13 12 Z" fill="#8C6A3C" />
      <Path d="M-8 -6 L8 -6 L9 10 L0 17 L-9 10 Z" fill={glow} />
      <Path d={arch(-4, 10, 8, 14)} fill="#FFF3D1" opacity={0.9} />
      <Path d="M-3 22 L3 22 L0 28 Z" fill="#B8894A" />
    </G>
  );
}

/** Illustrations for setup and account screens: one meaningful scene per step. */
export function OnboardingArt({ kind, height = 170 }: { kind: ArtKind; height?: number }) {
  return (
    <View style={[styles.card, { height }]} aria-hidden>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F6EFE3" />
            <Stop offset="1" stopColor="#EDE2CF" />
          </LinearGradient>
          <LinearGradient id="day" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#E7D3DC" />
            <Stop offset="0.35" stopColor="#CFE4F1" />
            <Stop offset="0.7" stopColor="#F6D4BC" />
            <Stop offset="1" stopColor="#1F2B47" />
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
            <Stop offset="0" stopColor="#F6C667" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#F6C667" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="greenGlow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#10A36A" stopOpacity={0.35} />
            <Stop offset="1" stopColor="#10A36A" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {kind === 'saff' || kind === 'group' ? (
          <G>
            {/* Masjid interior: arched windows on a warm wall, then the row of mats. */}
            <Rect width={W} height={H} fill="url(#wall)" />
            {[30, 100, 170, 240].map((x) => (
              <G key={x}>
                <Path d={arch(x + 8, 84, 54, 70)} fill="#E4D5BE" />
                <Path d={arch(x + 16, 84, 38, 58)} fill={kind === 'group' ? '#F7DDA6' : '#EADFCB'} />
              </G>
            ))}
            <Rect x={0} y={84} width={W} height={6} fill="#DCCBAE" />
            {Array.from({ length: 12 }, (_, i) => (
              <Path key={i} d={star8(14 + i * 28, 87, 2.2)} fill="#B9A27C" />
            ))}
            <Rect x={0} y={90} width={W} height={70} fill="#E7DAC4" />
            {kind === 'group' ? (
              <>
                <Lantern x={100} y={44} s={0.8} />
                <Lantern x={240} y={44} s={0.8} />
              </>
            ) : (
              <Ellipse cx={170} cy={126} rx={44} ry={30} fill="url(#greenGlow)" />
            )}
            {[0, 1, 2, 3, 4].map((i) => {
              const mine = kind === 'saff' && i === 2;
              const colors = kind === 'group' ? ['#2F7D6B', '#8C3B3B', '#2F5E8C', '#7A5A2E', '#0B7A4F'][i] : mine ? '#0B7A4F' : '#CDBFA6';
              return (
                <Mat
                  key={i}
                  x={58 + i * 46}
                  y={100}
                  w={38}
                  h={46}
                  base={colors}
                  border={mine || kind === 'group' ? '#E6B655' : '#B8A684'}
                  motif={mine || kind === 'group' ? 'rgba(255,255,255,0.22)' : '#BCAD90'}
                />
              );
            })}
          </G>
        ) : null}

        {kind === 'location' ? (
          <G>
            <Rect width={W} height={H} fill="url(#sky)" />
            <Path d="M0 128 C80 116 160 120 240 126 C290 130 320 122 340 120 V160 H0 Z" fill="#CFE2CF" />
            {/* Dotted path from the compass to the Kaaba */}
            <Path d="M196 70 C220 52 238 44 262 42" stroke="#0B7A4F" strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" fill="none" />
            {/* Kaaba */}
            <G transform="translate(262 22)">
              <Path d="M0 8 L18 2 L34 8 L16 14 Z" fill="#3A3A3A" />
              <Path d="M0 8 L16 14 L16 38 L0 32 Z" fill="#1B1B1B" />
              <Path d="M16 14 L34 8 L34 32 L16 38 Z" fill="#2A2A2A" />
              <Path d="M0 15 L16 21 L34 15 L34 18 L16 24 L0 18 Z" fill="#D9A93E" />
            </G>
            {/* Compass with an eight-point star face */}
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
            {/* Needle toward the qibla */}
            <G transform="rotate(42 160 84)">
              <Path d="M160 46 L167 84 L160 92 L153 84 Z" fill="#0B7A4F" />
              <Path d="M160 122 L165 84 L160 78 L155 84 Z" fill="#C9D6CF" />
            </G>
            <Circle cx={160} cy={84} r={4} fill="#E6B655" />
          </G>
        ) : null}

        {kind === 'times' ? (
          <G>
            {/* One day, left to right: Fajr, Dhuhr, Asr, Maghrib, Isha */}
            <Rect width={W} height={H} fill="url(#day)" />
            {[
              [300, 22],
              [318, 46],
              [292, 60],
              [326, 18],
            ].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.2} fill="#FFFFFF" opacity={0.9} />
            ))}
            <Path d="M30 128 C90 10 250 10 310 128" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" fill="none" opacity={0.9} />
            <Circle cx={46} cy={104} r={9} fill="#F4B98C" />
            <Circle cx={170} cy={40} r={16} fill="#F8D56E" />
            <Circle cx={170} cy={40} r={26} fill="#F8D56E" opacity={0.25} />
            <Circle cx={236} cy={58} r={11} fill="#F5C46A" />
            <Circle cx={282} cy={100} r={10} fill="#EF9A70" />
            <Circle cx={312} cy={64} r={8} fill="#EFE7CC" />
            <Circle cx={316} cy={61} r={7} fill="#1F2B47" />
            {/* A small masjid on the horizon */}
            <G fill="#FFFFFF" opacity={0.9}>
              <Rect x={150} y={118} width={40} height={14} />
              <Path d="M158 119 C158 106 182 106 182 119 Z" />
              <Rect x={194} y={102} width={4} height={30} />
              <Path d="M193 103 L196 95 L199 103 Z" />
            </G>
            <Rect x={0} y={132} width={W} height={28} fill="#FFFFFF" opacity={0.55} />
          </G>
        ) : null}

        {kind === 'reminders' ? (
          <G>
            <Rect width={W} height={H} fill="url(#night)" />
            {[
              [30, 30],
              [70, 70],
              [110, 24],
              [250, 30],
              [290, 80],
              [310, 20],
              [60, 120],
              [280, 130],
            ].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.3} fill="#DDE4F2" opacity={0.85} />
            ))}
            <Circle cx={236} cy={44} r={12} fill="#EFE7CC" />
            <Circle cx={242} cy={40} r={11} fill="#1A2440" />
            <Circle cx={170} cy={96} r={70} fill="url(#glow)" />
            <Lantern x={170} y={86} s={1.9} />
          </G>
        ) : null}

        {kind === 'together' ? (
          <G>
            <Rect width={W} height={H} fill="url(#sky)" />
            <Path d="M0 132 C90 122 220 126 340 120 V160 H0 Z" fill="#CFE2CF" />
            {/* A mihrab arch framing two mats side by side, a sprout between them */}
            <Path d={arch(96, 150, 148, 136)} fill="#FBF7EF" />
            <Path d={arch(106, 150, 128, 120)} fill="none" stroke="#E6D3AE" strokeWidth={2} />
            {Array.from({ length: 5 }, (_, i) => (
              <Path key={i} d={star8(122 + i * 24, 34, 3)} fill="#D9C08A" opacity={0.8} />
            ))}
            <Mat x={118} y={92} w={40} h={50} base="#0B7A4F" border="#E6B655" motif="rgba(255,255,255,0.22)" />
            <Mat x={182} y={92} w={40} h={50} base="#2F5E8C" border="#E6B655" motif="rgba(255,255,255,0.22)" />
            <Path d="M170 140 V116" stroke="#3E8E5B" strokeWidth={2.6} strokeLinecap="round" />
            <Path d="M170 122 C162 122 157 116 156 108 C164 108 169 114 170 122 Z" fill="#5BB27A" />
            <Path d="M170 118 C171 110 176 104 184 103 C183 111 178 117 170 118 Z" fill="#7CC795" />
          </G>
        ) : null}

        {kind === 'door' ? (
          <G>
            <Rect width={W} height={H} fill="url(#wall)" />
            {/* Tiled frieze */}
            <Rect x={0} y={14} width={W} height={12} fill="#E4D5BE" />
            {Array.from({ length: 14 }, (_, i) => (
              <Path key={i} d={star8(10 + i * 25, 20, 3.4)} fill="#0B7A4F" opacity={0.55} />
            ))}
            {/* Light spilling onto the floor */}
            <Path d="M130 148 L210 148 L250 160 L90 160 Z" fill="#F8DFA2" opacity={0.7} />
            {/* Doorway */}
            <Path d={arch(116, 150, 108, 116)} fill="#D9C3A0" />
            <Path d={arch(126, 150, 88, 104)} fill="url(#doorLight)" />
            <Path d={arch(150, 150, 40, 54)} fill="#FFF6DD" opacity={0.7} />
            <Rect x={0} y={148} width={W} height={12} fill="#E2D2B8" />
            <Lantern x={84} y={78} s={0.85} />
            <Lantern x={256} y={78} s={0.85} />
          </G>
        ) : null}

        {kind === 'letter' ? (
          <G>
            <Rect width={W} height={H} fill="url(#sky)" />
            {[
              [70, 40],
              [270, 36],
              [250, 120],
              [90, 118],
            ].map(([x, y]) => (
              <Path key={`${x}-${y}`} d={star8(x, y, 4)} fill="#E6B655" opacity={0.6} />
            ))}
            <G transform="translate(110 38)">
              <Rect x={0} y={0} width={120} height={82} rx={8} fill="#FFFFFF" />
              <Path d="M4 6 L60 46 L116 6" stroke="#DCE7E1" strokeWidth={3} fill="none" strokeLinejoin="round" />
              <Path d="M4 78 L46 40 M116 78 L74 40" stroke="#EEF3EF" strokeWidth={2} />
              <Path d={star8(60, 50, 16)} fill="#0B7A4F" />
              <Path d="M53 50 L58 55 L67 45" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </G>
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: 170, borderRadius: radius.xl + 4, borderCurve: 'continuous', overflow: 'hidden' },
});
