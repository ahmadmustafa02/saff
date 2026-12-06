import { StyleSheet } from 'react-native';

import { colors, radius } from '@/theme/tokens';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** A selectable chip (radio behaviour). */
export function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.on]}>
      {selected ? <Icon name="check" size={14} strokeWidth={2.8} color={colors.accentStrong} /> : null}
      <Text variant="subhead" weight={selected ? '600' : '500'} color={selected ? colors.accentStrong : colors.text}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  on: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
});
