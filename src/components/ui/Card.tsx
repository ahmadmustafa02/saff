import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, shadow } from '@/theme/tokens';

/** A plain raised surface: white, soft neutral shadow, no borders or glows. */
export function Card({ style, ...rest }: ViewProps) {
  return <View {...rest} style={[styles.card, style]} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    boxShadow: shadow.card,
  },
});
