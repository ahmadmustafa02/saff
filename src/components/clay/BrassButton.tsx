import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, motion } from '@/theme/tokens';

const MAT = require('@/assets/images/clay/icon-mat.png');
const LIP = 4;

/**
 * The chunky cream-and-brass button: a face that sits on a darker lip and sinks into it on press.
 * Used for the one main action on a screen (Scan your mat).
 */
export function BrassButton({
  title,
  subtitle,
  icon = MAT,
  onPress,
  accessibilityLabel,
  style,
}: {
  title: string;
  subtitle?: string;
  /** Art in the round badge; the prayer mat by default. */
  icon?: number;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: (LIP - 1) * down.get() }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPressIn={() => {
        down.set(withTiming(1, { duration: 90, easing: motion.easeOut }));
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }}
      onPressOut={() => down.set(withTiming(0, { duration: motion.press, easing: motion.easeOut }))}
      onPress={onPress}
      style={[styles.wrap, style]}>
      <View style={styles.lip} />
      <Animated.View style={[styles.face, face]}>
        <View style={styles.mat}>
          <Image source={icon} style={styles.matImg} contentFit="contain" />
        </View>
        <View style={styles.copy}>
          <Text variant="headline" weight="700" color={colors.brassInk} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="footnote" weight="600" color={colors.brassText} numberOfLines={1} tabular>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.go}>
          <Icon name="chevron" size={18} strokeWidth={2.6} color="#FFFFFF" />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 64 + LIP, boxShadow: '0 10px 22px rgba(120,90,30,0.14)', borderRadius: 22, borderCurve: 'continuous' },
  lip: { position: 'absolute', left: 0, right: 0, top: LIP, bottom: 0, borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.brassLip },
  face: {
    height: 64,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.brassFace,
    borderWidth: 1.5,
    borderColor: colors.brassEdge,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 10,
    paddingRight: 14,
  },
  mat: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(120,90,30,0.18)' },
  matImg: { width: 28, height: 30 },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  go: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1F8A59', alignItems: 'center', justifyContent: 'center' },
});
