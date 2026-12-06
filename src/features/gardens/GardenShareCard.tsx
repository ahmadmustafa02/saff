import { forwardRef, type ComponentRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { SaffMark } from '@/components/brand/SaffMark';
import { Text } from '@/components/ui/Text';
import { treeFor } from '@/features/gardens/ClayGarden';

export const CARD_W = 360;
export const CARD_H = 640;

const PLOT = require('@/assets/images/clay/garden-plot.jpg');
const FLAME = require('@/assets/images/clay/icon-flame.png');
const NOOR = require('@/assets/images/clay/noor-cheer.png');
const PINK = require('@/assets/images/clay/flowers-pink.png');
const DAISY = require('@/assets/images/clay/flowers-daisy.png');

// The plot picture (1152 × 864) drawn at the card's height and lifted 70px, so its soil patch
// (y ≈ 545 in the picture) sits at 478, clear of the footer.
const PLOT_W = (CARD_H * 1152) / 864;
const PLOT_TOP = -70;
const SOIL_Y = 478;

/**
 * Story-sized (9:16) image of a shared garden in the clay style, captured with view-shot and
 * shared. Rendered off screen; only the image leaves the app.
 */
export type CardHandle = ComponentRef<typeof View>;

export const GardenShareCard = forwardRef<CardHandle, { me: string; friend: string; days: number; stageName: string; stageIndex: number }>(
  function GardenShareCard({ me, friend, days, stageName, stageIndex }, ref) {
    const tree = treeFor(stageIndex);
    // Big enough to be the star of the picture, but small stages stay small.
    const treeH = Math.round(tree.h * 1.3);
    const treeW = treeH * tree.ratio;
    return (
      <View ref={ref} collapsable={false} style={styles.card}>
        <Image source={PLOT} style={styles.plot} resizeMode="cover" />

        <View style={styles.top}>
          <View style={styles.chip}>
            <View style={styles.dot} />
            <Text weight="500" color="#1D2B2A" style={styles.chipText}>
              Praying side by side
            </Text>
          </View>
          <View style={styles.countRow}>
            <Image source={FLAME} style={styles.flame} resizeMode="contain" />
            <Text color="#1B2B2D" style={styles.days} tabular>
              {days}
            </Text>
          </View>
          <Text weight="600" color="#24383B" style={styles.sub}>
            {days === 1 ? 'day' : 'days'} of all five, together
          </Text>
        </View>

        <Image source={DAISY} style={[styles.flowers, { left: 36, top: SOIL_Y - 6 }]} resizeMode="contain" />
        <Image source={PINK} style={[styles.flowers, { right: 30, top: SOIL_Y - 2 }]} resizeMode="contain" />
        <Image
          source={tree.src}
          style={{ position: 'absolute', width: treeW, height: treeH, left: (CARD_W - treeW) / 2 - 18, top: SOIL_Y + 6 - treeH }}
          resizeMode="contain"
        />
        <Image source={NOOR} style={styles.noor} resizeMode="contain" />

        <View style={styles.footer}>
          <View style={styles.names}>
            <Text weight="700" color="#1B2B2D" style={styles.namesText} numberOfLines={1}>
              {me} & {friend}
            </Text>
            <Text weight="500" color="#6C7773" style={styles.stage} numberOfLines={1}>
              Our garden: {stageName}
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
  },
);

const styles = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, backgroundColor: '#8FA63A', overflow: 'hidden' },
  plot: { position: 'absolute', top: PLOT_TOP, left: (CARD_W - PLOT_W) / 2, width: PLOT_W, height: CARD_H },
  top: { position: 'absolute', top: 44, left: 0, right: 0, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 11,
    paddingRight: 14,
    height: 30,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1F8A59' },
  chipText: { fontSize: 13.5, lineHeight: 18, letterSpacing: 0 },
  countRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  flame: { width: 64, height: 72, marginRight: 4 },
  days: { fontSize: 100, lineHeight: 108, letterSpacing: -3, fontFamily: 'Nunito_900Black' },
  sub: { fontSize: 20, lineHeight: 26, letterSpacing: -0.2, marginTop: -4 },
  flowers: { position: 'absolute', width: 64, height: 48 },
  noor: { position: 'absolute', width: 70, height: 113, right: 58, top: SOIL_Y - 100 },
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
  names: { flex: 1, minWidth: 0, gap: 1 },
  namesText: { fontSize: 18, lineHeight: 23, letterSpacing: -0.2 },
  stage: { fontSize: 13.5, lineHeight: 18, letterSpacing: 0 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  word: { fontSize: 20, lineHeight: 24, letterSpacing: -0.5 },
});
