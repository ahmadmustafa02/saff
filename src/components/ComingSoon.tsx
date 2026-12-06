import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { colors, space } from '@/theme/tokens';

/** Designed placeholder for tabs that land in the next builds. */
export function ComingSoon({ title, heading, body }: { title: string; heading: string; body: string }) {
  const insets = useSafeAreaInsets();
  const { contentBottom } = useFloatingInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: contentBottom }]}>
      <Text variant="largeTitle" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Card style={styles.card}>
        <Svg width={160} height={110} viewBox="0 0 160 110">
          <Rect width={160} height={110} rx={18} fill="#E4EDF1" />
          <Circle cx={124} cy={30} r={12} fill="#F7D58E" />
          <Path d="M0 82 C40 70 90 72 160 66 V110 H0 Z" fill="#CFE2CF" />
          <Path d="M0 96 C60 88 110 92 160 88 V110 H0 Z" fill="#B6D5B3" />
          <Path d="M80 94 V70 M80 78 C72 74 68 68 66 60 M80 76 C88 72 92 66 94 58" stroke="#4E9A63" strokeWidth={3} strokeLinecap="round" fill="none" />
        </Svg>
        <View style={styles.copy}>
          <Text variant="title2" align="center">
            {heading}
          </Text>
          <Text variant="subhead" color={colors.textSecondary} align="center">
            {body}
          </Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: space.xl },
  title: { paddingHorizontal: space.xs },
  card: { padding: space.xxl, alignItems: 'center', gap: space.lg },
  copy: { gap: space.sm, maxWidth: 300 },
});
