'use no memo'; // The widget library calls these as plain functions: the React Compiler's hooks would break them.

import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { WidgetPreview, requestPinWidget } from 'react-native-android-widget';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, space } from '@/theme/tokens';

import { SaffWidgetLarge, WIDGETS } from './SaffWidget';
import { readSnapshot } from './snapshot';

/** A live preview of the home-screen widget, with a button that places it for you. */
export function WidgetCard() {
  const { width } = useWindowDimensions();
  const toast = useToast();
  const w = Math.min(width - space.lg * 4, 340);
  const h = Math.round(w * 0.48);
  return (
    <View style={styles.wrap}>
      <WidgetPreview renderWidget={() => <SaffWidgetLarge snap={readSnapshot()} width={w} height={h} />} width={w} height={h} />
      <Text variant="footnote" color={colors.textSecondary} align="center">
        Your next prayer, your ticks and your saff, right on your home screen.
      </Text>
      <Button
        title="Add to home screen"
        variant="secondary"
        onPress={async () => {
          const ok = await requestPinWidget({ widgetName: WIDGETS.large }).catch(() => false);
          if (!ok) toast.show({ message: 'Long-press your home screen, tap Widgets, then find Saff' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md, padding: space.lg },
});
