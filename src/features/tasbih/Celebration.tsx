import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { star8 } from '@/features/today/HeroScene';
import { colors } from '@/theme/tokens';

const STAR = star8(12, 12, 11);

function Particle({ p, angle, dist, size, color }: { p: SharedValue<number>; angle: number; dist: number; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const t = p.get();
    return {
      opacity: t <= 0 ? 0 : Math.max(0, 1 - t * 1.1),
      transform: [
        { translateX: Math.cos(angle) * dist * t },
        { translateY: Math.sin(angle) * dist * t },
        { scale: 0.4 + t * 0.8 },
        { rotate: `${t * 120}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.particle,
        {
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
        },
        style,
      ]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={STAR} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** A ring of eight-point stars bursting outward from the centre. Re-fires when `trigger` changes. */
export function StarBurst({ trigger, count = 10, dist = 130, size = 18 }: { trigger: number; count?: number; dist?: number; size?: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    p.set(0);
    p.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [trigger, p]);
  const palette = [colors.accent, '#E6C36A', colors.accentStrong, '#F7C9D9'];
  return (
    <View pointerEvents="none" style={styles.burst}>
      {Array.from({ length: count }, (_, i) => (
        <Particle
          key={i}
          p={p}
          angle={(i / count) * Math.PI * 2 - Math.PI / 2}
          dist={dist * (0.8 + (i % 3) * 0.12)}
          size={size * (0.7 + (i % 2) * 0.5)}
          color={palette[i % palette.length]}
        />
      ))}
    </View>
  );
}

/** A check that springs in over the counter after each phrase. The parent mounts it briefly and fades it out. */
export function CheckBadge() {
  const s = useSharedValue(0.5);
  useEffect(() => {
    s.set(withSpring(1, { damping: 10, stiffness: 280 }));
  }, [s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.check, style]}>
      <Icon name="check" size={56} strokeWidth={3} color="#FFFFFF" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  burst: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  particle: { position: 'absolute', left: 0, top: 0 },
  check: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
