import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, radius } from '@/theme/tokens';

/** A small tinted pill for section-header actions ("Add friend", "New group"). */
export function PillAction({ title, icon, onPress, label }: { title: string; icon?: IconName; onPress: () => void; label?: string }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label ?? title} onPress={onPress} hitSlop={8} style={styles.pill}>
      {icon ? <Icon name={icon} size={18} strokeWidth={2} color={colors.accentStrong} fill={colors.accentStrong} /> : null}
      <Text variant="subhead" weight="600" color={colors.accentStrong}>
        {title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: '#DCEFE4',
  },
});
