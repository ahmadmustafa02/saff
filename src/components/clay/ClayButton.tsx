import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';

/**
 * The chunky green button from the clay design: a face sitting on a darker edge that presses down
 * 4px on touch. `ghost` is the quiet text-only partner underneath it.
 */
export function ClayButton({
  title,
  onPress,
  ghost,
  tone = 'green',
  small,
  icon,
  loading,
  disabled,
  accessibilityLabel,
  style,
}: {
  title: string;
  onPress: () => void;
  ghost?: boolean;
  /** `light`: a white face on a pale edge, for the second choice under a green button. */
  tone?: 'green' | 'light';
  /** A compact version for headers (38 tall, hugs its content). */
  small?: boolean;
  /** Drawn before the title, e.g. the Google "G". */
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const light = tone === 'light';
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * (small ? 3 : 4) }] }));
  const ghostFace = useAnimatedStyle(() => ({ opacity: 1 - down.get() * 0.4 }));
  const press = (v: number) => down.set(withTiming(v, { duration: v ? 60 : 120 }));

  if (ghost) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        disabled={disabled}
        onPressIn={() => press(1)}
        onPressOut={() => press(0)}
        onPress={onPress}
        style={[styles.ghost, style]}>
        <Animated.View style={ghostFace}>
          <Text style={styles.ghostText} weight="700" color="#626D69">
            {title}
          </Text>
        </Animated.View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ busy: !!loading, disabled: !!disabled }}
      disabled={disabled || loading}
      onPressIn={() => {
        if (!reduce) press(1);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
      onPressOut={() => press(0)}
      onPress={onPress}
      style={[styles.wrap, small && styles.wrapSmall, disabled && styles.disabled, style]}>
      <View style={[styles.edge, small && styles.edgeSmall, light && styles.edgeLight]} />
      <Animated.View style={[styles.face, small && styles.faceSmall, light && styles.faceLight, face]}>
        {loading ? (
          <ActivityIndicator color={light ? '#1F8A59' : '#FFFFFF'} />
        ) : (
          <>
            {icon}
            <Text style={small ? styles.textSmall : styles.text} weight="800" color={light ? '#1D2B2A' : '#FFFFFF'}>
              {title}
            </Text>
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 60 tall like the design; the darker edge hangs 5px below without taking layout space.
  wrap: { height: 60, alignSelf: 'stretch' },
  edge: { position: 'absolute', left: 0, right: 0, top: 5, height: 60, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#14693F' },
  face: {
    height: 60,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#1F8A59',
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapSmall: { height: 38, alignSelf: 'auto' },
  edgeSmall: { top: 4, height: 38, borderRadius: 14 },
  faceSmall: { height: 38, borderRadius: 14, paddingHorizontal: 14, gap: 6 },
  textSmall: { fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  edgeLight: { backgroundColor: '#D5DDCF' },
  faceLight: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3E8DE' },
  text: { fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  disabled: { opacity: 0.5 },
  ghost: { height: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontSize: 16, lineHeight: 22, letterSpacing: 0 },
});
