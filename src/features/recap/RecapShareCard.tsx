import { forwardRef, type ComponentRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { SaffMark } from '@/components/brand/SaffMark';
import { Text } from '@/components/ui/Text';
import { pct, recapLine, weekRange, type SaffWeek } from '@/features/recap/recap';

export const RECAP_W = 360;
export const RECAP_H = 640;

const NOOR = require('@/assets/images/clay/noor-cheer.png');

const PRAYERS = [
  ['fajr', 'Fajr'],
  ['dhuhr', 'Dhuhr'],
  ['asr', 'Asr'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isha'],
] as const;

export type RecapHandle = ComponentRef<typeof View>;

/**
 * Story-sized (9:16) weekly recap for the whole saff: one number for the group, never a ranking.
 * Night sky over a masjid, in the clay palette. Captured with view-shot and shared.
 */
export const RecapShareCard = forwardRef<RecapHandle, { week: SaffWeek }>(function RecapShareCard({ week }, ref) {
  const percent = pct(week.onTime, week.possible);
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <Backdrop />

      <View style={styles.top}>
        <View style={styles.chip}>
          <View style={styles.dot} />
          <Text weight="700" color="#FFFFFF" style={styles.chipText}>
            Our saff this week · {weekRange(week.from, week.to)}
          </Text>
        </View>
        <Text color="#FFFFFF" style={styles.big} tabular>
          {percent}
          <Text color="#F7C64F" style={styles.bigPct}>
            %
          </Text>
        </Text>
        <Text weight="700" color="#E9F1EE" style={styles.sub}>
          of our prayers, on time
        </Text>
        <Text weight="600" color="#B9CFC9" style={styles.line} align="center">
          {recapLine(percent)}
        </Text>
      </View>

      <View style={styles.bars}>
        {PRAYERS.map(([key, label]) => {
          const v = week.perPrayer[key];
          return (
            <View key={key} style={styles.barCol}>
              <Text weight="800" color="#FFFFFF" style={styles.barPct} tabular>
                {Math.round(v * 100)}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: `${Math.max(6, v * 100)}%` }]} />
              </View>
              <Text weight="700" color="#CFE0DA" style={styles.barLabel}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.tiles}>
        <Tile value={week.onTime} label="prayers on time" />
        <Tile value={week.fullDays} label={week.fullDays === 1 ? 'day all of us prayed all five' : 'days all of us prayed all five'} />
      </View>

      <Image source={NOOR} style={styles.noor} resizeMode="contain" />

      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text weight="800" color="#14323B" style={styles.footTitle} numberOfLines={1}>
            {week.members} of us, praying together
          </Text>
          <Text weight="600" color="#626D69" style={styles.footSub} numberOfLines={1}>
            Join our saff on Saff
          </Text>
        </View>
        <View style={styles.brand}>
          <SaffMark size={22} color="#1F8A59" />
          <Text weight="800" color="#1F8A59" style={styles.word}>
            saff
          </Text>
        </View>
      </View>
    </View>
  );
});

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.tile}>
      <Text weight="800" color="#FFFFFF" style={styles.tileValue} tabular>
        {value}
      </Text>
      <Text weight="600" color="#CFE0DA" style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

/** Night sky, crescent, stars and a masjid on the horizon. */
function Backdrop() {
  const stars: [number, number, number][] = [
    [40, 60, 1.6], [92, 128, 1.2], [300, 46, 1.4], [330, 150, 1.1], [64, 230, 1.0], [312, 250, 1.3], [180, 30, 1.0], [250, 110, 0.9],
  ];
  return (
    <Svg width={RECAP_W} height={RECAP_H} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="recapSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0F2B33" />
          <Stop offset="0.55" stopColor="#174A4E" />
          <Stop offset="1" stopColor="#2C6B5E" />
        </LinearGradient>
        <LinearGradient id="recapMasjid" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0E2A2C" stopOpacity={0.85} />
          <Stop offset="1" stopColor="#0E2A2C" stopOpacity={0.95} />
        </LinearGradient>
      </Defs>
      <Rect width={RECAP_W} height={RECAP_H} fill="url(#recapSky)" />
      {stars.map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#FFF6DA" opacity={0.85} />
      ))}
      {/* Crescent */}
      <Circle cx={304} cy={92} r={20} fill="#F7D27A" />
      <Circle cx={313} cy={85} r={18} fill="#123239" />
      {/* Masjid: dome, two minarets, arched doors */}
      <G y={28}>
      <Path
        d="M0 560 H50 V470 L56 456 L62 470 V560 H110 V520 C110 486 140 466 180 458 C220 466 250 486 250 520 V560 H298 V470 L304 456 L310 470 V560 H360 V640 H0 Z"
        fill="url(#recapMasjid)"
      />
      <Path d="M180 446 V458" stroke="#F7D27A" strokeWidth={2} strokeLinecap="round" />
      <Circle cx={180} cy={442} r={3.5} fill="#F7D27A" />
      <Path d="M166 560 V536 C166 526 180 520 180 520 C180 520 194 526 194 536 V560 Z" fill="#F7C64F" opacity={0.85} />
      <Path d="M128 548 V532 C128 526 136 522 136 522 C136 522 144 526 144 532 V548 Z" fill="#F7C64F" opacity={0.6} />
      <Path d="M216 548 V532 C216 526 224 522 224 522 C224 522 232 526 232 532 V548 Z" fill="#F7C64F" opacity={0.6} />
      </G>
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { width: RECAP_W, height: RECAP_H, overflow: 'hidden', backgroundColor: '#0F2B33' },
  top: { position: 'absolute', top: 40, left: 0, right: 0, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingLeft: 11, paddingRight: 14, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.14)' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#5BD69A' },
  chipText: { fontSize: 13, lineHeight: 17 },
  big: { fontSize: 104, lineHeight: 112, letterSpacing: -4, fontFamily: 'Nunito_900Black', marginTop: 10 },
  bigPct: { fontSize: 56, lineHeight: 60, fontFamily: 'Nunito_900Black' },
  sub: { fontSize: 19, lineHeight: 24, marginTop: -6 },
  line: { fontSize: 14.5, lineHeight: 19, marginTop: 6, paddingHorizontal: 30 },
  bars: { position: 'absolute', top: 268, left: 34, right: 34, height: 112, flexDirection: 'row', gap: 14 },
  barCol: { flex: 1, alignItems: 'center', gap: 5 },
  barPct: { fontSize: 13, lineHeight: 16 },
  barTrack: { flex: 1, width: 26, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 9, backgroundColor: '#F7C64F' },
  barLabel: { fontSize: 11.5, lineHeight: 14 },
  tiles: { position: 'absolute', top: 396, left: 24, right: 24, flexDirection: 'row', gap: 10 },
  tile: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.10)' },
  tileValue: { fontSize: 26, lineHeight: 30 },
  tileLabel: { fontSize: 12, lineHeight: 15 },
  noor: { position: 'absolute', width: 56, height: 90, right: 20, top: 488 },
  footer: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  flex: { flex: 1, minWidth: 0, gap: 1 },
  footTitle: { fontSize: 16.5, lineHeight: 21, letterSpacing: -0.2 },
  footSub: { fontSize: 13, lineHeight: 17 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  word: { fontSize: 20, lineHeight: 24, letterSpacing: -0.5 },
});
