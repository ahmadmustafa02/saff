import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { treeFor } from '@/features/gardens/ClayGarden';
import { STAGES } from '@/features/gardens/stages';
import { colors } from '@/theme/tokens';

/**
 * The six growth stages in a row, each with its little tree. Stages not reached yet are greyed.
 * Pass `onSelect` to let people tap a stage and preview it in the garden above.
 */
export function StageStrip({ current, selected, onSelect }: { current: number; selected?: number; onSelect?: (index: number) => void }) {
  // Show six stages: seed … garden, sliding on by one once the orchard is reached.
  const first = Math.max(0, Math.min(STAGES.length - 6, current - 5));
  const shown = STAGES.slice(first, first + 6);
  const sel = selected ?? current;
  return (
    <View style={styles.row}>
      {shown.map((s, k) => {
        const i = first + k;
        const tree = treeFor(i);
        const ih = Math.min(34, 38 / tree.ratio);
        const on = i === sel;
        const locked = i > current;
        return (
          <Pressable
            key={s.key}
            disabled={!onSelect}
            onPress={() => onSelect?.(i)}
            accessibilityRole={onSelect ? 'button' : undefined}
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${s.name}, ${s.day ? `from day ${s.day}` : 'start'}${locked ? ', not reached yet' : ''}`}
            style={[styles.item, on && styles.itemOn]}>
            <View style={styles.art}>
              <Image source={tree.src} style={[{ height: ih, width: ih * tree.ratio }, locked && styles.locked]} contentFit="contain" />
            </View>
            <Text style={[styles.name, { color: on ? '#14693F' : colors.textSecondary }]} weight="600" numberOfLines={1}>
              {s.short}
            </Text>
            <Text style={[styles.day, { color: on ? '#14693F' : colors.textSecondary }]} weight="500">
              {s.day ? `day ${s.day}` : 'start'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, marginTop: 12 },
  item: { flex: 1, alignItems: 'center', borderRadius: 14, paddingTop: 6, paddingBottom: 5, backgroundColor: colors.bg },
  itemOn: { backgroundColor: '#E6F3EA', boxShadow: 'inset 0 0 0 1.5px #1F8A59' },
  art: { height: 34, justifyContent: 'flex-end', alignItems: 'center', marginBottom: 3 },
  locked: { opacity: 0.45, filter: 'grayscale(1)' },
  name: { fontSize: 10.5, lineHeight: 13 },
  day: { fontSize: 9.5, lineHeight: 12, opacity: 0.8 },
});
