import { forwardRef, type ComponentRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { SaffMark } from '@/components/brand/SaffMark';
import { Text } from '@/components/ui/Text';
import { Crescent, Heatmap, Lanterns, Masjid, Sky } from '@/features/wrapped/WrappedArt';
import { yearLine, type Wrapped } from '@/features/wrapped/wrapped';

export const WRAP_W = 360;
export const WRAP_H = 640;

const NOOR = require('@/assets/images/clay/noor-cheer.png');

export type WrappedHandle = ComponentRef<typeof View>;

const STARS: [number, number, number][] = [
  [30, 40, 1.6], [86, 92, 1.1], [150, 26, 1.3], [240, 60, 1], [330, 120, 1.4], [20, 170, 1], [342, 210, 1.2], [200, 140, 0.9],
];

/** The year (or Ramadan) on one story-sized card, ready for Instagram. */
export const WrappedShareCard = forwardRef<WrappedHandle, { data: Wrapped; name?: string }>(function WrappedShareCard({ data, name }, ref) {
  const ramadan = data.mode === 'ramadan';
  const possible = data.days.length * 5;
  const share = possible ? data.onTime / possible : 0;
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <Sky name={ramadan ? 'deep' : 'night'} width={WRAP_W} height={WRAP_H} id="share" />
      <Svg width={WRAP_W} height={WRAP_H} style={StyleSheet.absoluteFill}>
        {STARS.map(([x, y, r]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#FFF4D2" opacity={0.8} />
        ))}
      </Svg>
      {ramadan ? <Lanterns width={WRAP_W} leftOnly /> : null}
      <View style={styles.moon}>
        <Crescent size={40} />
      </View>

      <View style={styles.top}>
        <Text weight="800" color="#F7D27A" style={styles.kicker}>
          {name ? `${name.toUpperCase()}’S ` : 'MY '}
          {data.title.toUpperCase()} IN SAFF
        </Text>
        <Text color="#FFFFFF" style={styles.big} tabular>
          {data.onTime.toLocaleString()}
        </Text>
        <Text weight="700" color="#E9F1EE" style={styles.sub}>
          prayers on time
        </Text>
        <Text weight="600" color="#B9CFC9" style={styles.line} align="center">
          {yearLine(share)}
        </Text>
      </View>

      <View style={[styles.heat, ramadan && styles.heatRamadan]}>
        <Heatmap days={data.days} from={data.from} width={ramadan ? 180 : 324} mode={data.mode} gap={1} />
      </View>

      <View style={[styles.tiles, ramadan && styles.tilesRamadan]}>
        <Tile value={data.perPrayer.fajr} label="Fajrs on time" />
        <Tile value={data.longestStreak} label={data.longestStreak === 1 ? 'day streak' : 'days in a row'} />
        <Tile value={data.fullDays} label="full days" />
      </View>

      <View style={styles.masjid}>
        <Masjid width={WRAP_W} color={ramadan ? '#070F22' : '#05141A'} />
      </View>
      <Image source={NOOR} style={styles.noor} resizeMode="contain" />

      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text weight="800" color="#14323B" style={styles.footTitle} numberOfLines={1}>
            {data.friends ? `Prayed alongside ${data.friends} ${data.friends === 1 ? 'friend' : 'friends'}` : 'One prayer at a time'}
          </Text>
          <Text weight="600" color="#626D69" style={styles.footSub} numberOfLines={1}>
            Pray with me on Saff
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
        {value.toLocaleString()}
      </Text>
      <Text weight="600" color="#CFE0DA" style={styles.tileLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: WRAP_W, height: WRAP_H, overflow: 'hidden', backgroundColor: '#081A24' },
  moon: { position: 'absolute', top: 30, right: 28 },
  top: { position: 'absolute', top: 44, left: 0, right: 0, alignItems: 'center' },
  kicker: { fontSize: 12.5, lineHeight: 16, letterSpacing: 1.6 },
  big: { fontSize: 92, lineHeight: 100, letterSpacing: -4, fontFamily: 'Nunito_900Black', marginTop: 6 },
  sub: { fontSize: 19, lineHeight: 24, marginTop: -6 },
  line: { fontSize: 14, lineHeight: 19, marginTop: 6, paddingHorizontal: 30 },
  heat: { position: 'absolute', top: 244, left: 18, right: 18, alignItems: 'center' },
  heatRamadan: { top: 226 },
  tiles: { position: 'absolute', top: 306, left: 18, right: 18, flexDirection: 'row', gap: 8 },
  tilesRamadan: { top: 382 },
  tile: { flex: 1, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.10)' },
  tileValue: { fontSize: 24, lineHeight: 28 },
  tileLabel: { fontSize: 11.5, lineHeight: 14 },
  // The ground line sits on the footer's top edge, so Noor stands on it in full view.
  masjid: { position: 'absolute', left: 0, right: 0, bottom: 4 },
  noor: { position: 'absolute', width: 50, height: 80, left: 249, bottom: 84 },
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
  footTitle: { fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  footSub: { fontSize: 13, lineHeight: 17 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  word: { fontSize: 20, lineHeight: 24, letterSpacing: -0.5 },
});
