import { useEffect, useState } from 'react';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/**
 * For content that waits on data: hidden (but keeping its space) until `ready`, then a soft fade
 * and small rise, so a 0 or an empty state never flashes before the real numbers. Content that was
 * ready from the start (data already known) just shows, with no animation.
 */
export function useReveal(ready: boolean) {
  const reduce = useReducedMotion();
  const [readyAtStart] = useState(ready);
  const t = useSharedValue(readyAtStart ? 1 : 0);
  useEffect(() => {
    if (!ready) return;
    t.set(reduce ? 1 : withTiming(1, { duration: 340, easing: Easing.out(Easing.quad) }));
  }, [ready, reduce, t]);
  return useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: 10 * (1 - t.get()) }] }));
}
