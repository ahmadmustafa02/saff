import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { AppState } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { SkyPeriod } from '@/features/prayer/times';

import { GARDEN_PALETTES, drawGardenScene, type GardenFrame } from './draw';
import { growthFor, makeTree, type TreeModel } from './model';

type Props = {
  /** Same seed, same tree: use the friendship (friend id). */
  seed: string;
  days: number;
  period: SkyPeriod;
  width: number;
  height: number;
  /** Grow up from the ground when it first appears. */
  growIn?: boolean;
  /** Tap for a gust, drag to bend it. */
  interactive?: boolean;
  /** The streak broke: show the garden resting in winter. */
  winter?: boolean;
  style?: StyleProp<ViewStyle>;
};

function useTrees(seed: string) {
  return useMemo(() => ({ main: makeTree(seed), left: makeTree(`${seed}:l`), right: makeTree(`${seed}:r`) }), [seed]);
}

const tapHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

/**
 * A living garden: the friendship's own tree, swaying in the wind, blossoming and fruiting
 * as the streak grows. Drawn with Skia on the UI thread every frame.
 */
export function LivingGarden({ seed, days, period, width, height, growIn = true, interactive = true, winter = false, style }: Props) {
  const reduceMotion = useReducedMotion();
  const trees = useTrees(seed);
  // A garden in winter keeps the shape of a grown tree; it just rests.
  const target = winter ? Math.max(growthFor(days), 0.6) : growthFor(days);
  const palette = GARDEN_PALETTES[period];

  // A 30fps clock that only runs while this screen is visible and the app is open:
  // gentle swaying doesn't need 60–120 redraws a second, and hidden screens need none.
  const clock = useSharedValue(0);
  const lastDraw = useSharedValue(0);
  const focused = useIsFocused();
  const frame = useFrameCallback((info) => {
    'worklet';
    const elapsed = info.timeSinceFirstFrame - lastDraw.get();
    if (elapsed < 33) return;
    lastDraw.set(info.timeSinceFirstFrame);
    clock.set(clock.get() + Math.min(elapsed, 100));
  }, false);
  const g = useSharedValue(growIn && !reduceMotion ? 0 : target);
  const gust = useSharedValue(0);
  const bend = useSharedValue(0);
  const burstAt = useSharedValue(-100);
  const burstX = useSharedValue(width / 2);
  const burstY = useSharedValue(height / 2);

  useEffect(() => {
    const run = () => frame.setActive(focused && !reduceMotion && AppState.currentState === 'active');
    run();
    const sub = AppState.addEventListener('change', run);
    return () => {
      sub.remove();
      frame.setActive(false);
    };
  }, [focused, reduceMotion, frame]);

  useEffect(() => {
    g.set(reduceMotion ? target : withTiming(target, { duration: 2200, easing: Easing.out(Easing.cubic) }));
  }, [target, reduceMotion, g]);

  const picture = useDerivedValue(() => {
    const t = reduceMotion ? 2 : clock.get() / 1000;
    const frame: GardenFrame = {
      width,
      height,
      t,
      g: g.get(),
      gust: gust.get(),
      bend: bend.get(),
      burstAge: t - burstAt.get(),
      burstX: burstX.get(),
      burstY: burstY.get(),
      palette,
      main: trees.main,
      left: trees.left,
      right: trees.right,
      scenery: width > 200,
      winter,
    };
    return createPicture((canvas) => drawGardenScene(canvas, frame), { width, height });
  });

  const tap = useTapGesture({
    enabled: interactive,
    onActivate: (e) => {
      'worklet';
      // A gust: the wind rises and dies down with a few swings.
      gust.set(withSequence(withTiming(1.6, { duration: 140 }), withSpring(0, { stiffness: 40, damping: 5 })));
      burstAt.set(clock.get() / 1000);
      burstX.set(e.x);
      burstY.set(e.y);
      scheduleOnRN(tapHaptic);
    },
  });

  const pan = usePanGesture({
    enabled: interactive,
    activeOffsetX: [-8, 8],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      // Rubber-band: the further you pull, the less it follows.
      const raw = e.translationX / (width * 0.5);
      bend.set(raw / (1 + Math.abs(raw)));
    },
    onDeactivate: (e) => {
      'worklet';
      // Let go and it springs back past centre, carrying your finger's speed.
      bend.set(withSpring(0, { stiffness: 90, damping: 6, velocity: e.velocityX / (width * 0.5) }));
      gust.set(withSequence(withTiming(Math.min(1.2, Math.abs(e.velocityX) / 1500), { duration: 100 }), withSpring(0, { stiffness: 40, damping: 6 })));
    },
  });

  const gestures = useSimultaneousGestures(tap, pan);

  return (
    <GestureDetector gesture={gestures}>
      <View style={[{ width, height }, style]} accessibilityRole="image" accessibilityHint={interactive ? 'Tap or drag to play with the tree' : undefined}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={picture} />
        </Canvas>
      </View>
    </GestureDetector>
  );
}

/** A still garden (no clock), for lists and thumbnails. Cheap: drawn once. */
export function GardenStill({ seed, days, period, width, height, winter = false, style }: Omit<Props, 'growIn' | 'interactive'>) {
  const trees = useTrees(seed);
  const picture = useMemo(
    () =>
      createPicture(
        (canvas) =>
          drawGardenScene(canvas, {
            width,
            height,
            t: 1.7,
            g: winter ? Math.max(growthFor(days), 0.6) : growthFor(days),
            gust: 0,
            bend: 0,
            burstAge: 100,
            burstX: 0,
            burstY: 0,
            palette: GARDEN_PALETTES[period],
            main: trees.main,
            left: trees.left,
            right: trees.right,
            scenery: width > 200,
            winter,
          }),
        { width, height },
      ),
    [trees, days, period, width, height, winter],
  );
  return (
    <Canvas style={[{ width, height }, style]}>
      <Picture picture={picture} />
    </Canvas>
  );
}

/** Renders a garden to a PNG (base64) for share cards. Runs on the JS thread. */
export function renderGardenImage(seed: string, days: number, period: SkyPeriod, width: number, height: number, pixelRatio = 2, winter = false): string | null {
  const trees: { main: TreeModel; left: TreeModel; right: TreeModel } = { main: makeTree(seed), left: makeTree(`${seed}:l`), right: makeTree(`${seed}:r`) };
  const surface = Skia.Surface.Make(Math.round(width * pixelRatio), Math.round(height * pixelRatio));
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.scale(pixelRatio, pixelRatio);
  drawGardenScene(canvas, {
    width,
    height,
    t: 1.7,
    g: winter ? Math.max(growthFor(days), 0.6) : growthFor(days),
    gust: 0,
    bend: 0,
    burstAge: 100,
    burstX: 0,
    burstY: 0,
    palette: GARDEN_PALETTES[period],
    main: trees.main,
    left: trees.left,
    right: trees.right,
    scenery: true,
    winter,
  });
  surface.flush();
  return surface.makeImageSnapshot().encodeToBase64();
}
