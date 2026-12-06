import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

import { colors, radius, shadow } from '@/theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'neutral';

const look: Record<Variant, { bg: string; fg: string; shadow?: string }> = {
  primary: { bg: colors.accentStrong, fg: colors.textInverse, shadow: shadow.accent },
  secondary: { bg: colors.accentSoft, fg: colors.accentStrong },
  ghost: { bg: 'transparent', fg: colors.textSecondary },
  danger: { bg: '#C2453A', fg: colors.textInverse },
  neutral: { bg: '#E7E7E3', fg: colors.text },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const l = look[variant];
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      haptic={variant === 'primary' || variant === 'danger' ? 'light' : 'selection'}
      onPress={onPress}
      style={[
        styles.base,
        { backgroundColor: l.bg },
        l.shadow && !inactive ? { boxShadow: l.shadow } : null,
        inactive && variant !== 'ghost' ? styles.disabled : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={l.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={20} color={l.fg} strokeWidth={1.9} /> : null}
          <Text variant="headline" color={l.fg}>
            {title}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  disabled: { opacity: 0.45 },
});
