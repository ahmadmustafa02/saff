import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';

const INK = '#14323B';
const SUB = '#626D69';

export type Option = { emoji: string; title: string; hint?: string; danger?: boolean; onPress: () => void };

/** A list of actions in a bottom sheet (in place of the system action menu, which the web doesn't have). */
export function OptionsSheet({ open, title, options, onClose }: { open: boolean; title: string; options: Option[]; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={styles.title} weight="800" color={INK} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.list}>
        {options.map((o) => (
          <PressableScale
            key={o.title}
            accessibilityRole="button"
            accessibilityLabel={o.title}
            pressedScale={0.98}
            onPress={() => {
              onClose();
              o.onPress();
            }}
            style={styles.option}>
            <View style={[styles.icon, o.danger && styles.iconDanger]}>
              <Text style={styles.emoji}>{o.emoji}</Text>
            </View>
            <View style={styles.flex}>
              <Text variant="headline" color={o.danger ? '#B3261E' : INK}>
                {o.title}
              </Text>
              {o.hint ? (
                <Text variant="footnote" color={SUB}>
                  {o.hint}
                </Text>
              ) : null}
            </View>
          </PressableScale>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, lineHeight: 24, paddingVertical: 4 },
  list: { gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3F4F1', alignItems: 'center', justifyContent: 'center' },
  iconDanger: { backgroundColor: '#FDECEA' },
  emoji: { fontSize: 20, lineHeight: 26 },
  flex: { flex: 1, minWidth: 0, gap: 1 },
});
