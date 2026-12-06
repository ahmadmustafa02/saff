import { Image } from 'expo-image';
import { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

const WARM = require('@/assets/images/clay/butterfly-warm.png');
const COOL = require('@/assets/images/clay/butterfly-cool.png');

/** Width ÷ height of the butterfly art. */
const RATIO = 272 / 214;

/**
 * A butterfly that drifts back and forth on a short path, flapping as it goes.
 * `size` is its height; `phase` (0–1) starts it part-way through the drift, like a negative CSS delay.
 */
export function FlutterButterfly({ tone = 'warm', size = 44, phase = 0, style }: { tone?: 'warm' | 'cool'; size?: number; phase?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const drift = useSharedValue(0);
  const flap = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    const ease = Easing.inOut(Easing.ease);
    drift.set(phase);
    drift.set(
      withSequence(
        withTiming(1, { duration: 6000 * (1 - phase), easing: ease }),
        withRepeat(withSequence(withTiming(0, { duration: 6000, easing: ease }), withTiming(1, { duration: 6000, easing: ease })), -1),
      ),
    );
    flap.set(withRepeat(withTiming(1, { duration: 340, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => {
      cancelAnimation(drift);
      cancelAnimation(flap);
    };
  }, [drift, flap, reduce, phase]);

  const outer = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.get() * 22 }, { translateY: drift.get() * -16 }, { rotate: `${drift.get() * 12}deg` }],
  }));
  const wings = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - flap.get() * 0.6 }] }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, outer]}>
      <Animated.View style={wings}>
        <Image source={tone === 'warm' ? WARM : COOL} style={{ width: size * RATIO, height: size }} contentFit="contain" />
      </Animated.View>
    </Animated.View>
  );
}
