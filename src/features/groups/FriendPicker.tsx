import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import type { SaffFriend } from '@/features/friends/SaffProvider';

const FLAME = require('@/assets/images/clay/icon-flame.png');
const INK = '#14323B';
const SUB = '#6C7773';
const GREEN = '#1F8A59';

/**
 * Your saff as a clay checklist: round green ticks, each friend's streak with you underneath.
 * Friends already in the group show as "Already in" and can't be picked. `header` sits at the top
 * of the card (New group shows the people picked so far there).
 */
export function FriendPicker({
  friends,
  selected,
  onToggle,
  already,
  header,
}: {
  friends: SaffFriend[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  already?: ReadonlySet<string>;
  header?: React.ReactNode;
}) {
  const sorted = [...friends].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <View style={styles.card}>
      {header}
      {sorted.map((f, i) => {
        const inGroup = already?.has(f.id) ?? false;
        const on = selected.has(f.id);
        return (
          <PressableScale
            key={f.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on || inGroup, disabled: inGroup }}
            accessibilityLabel={inGroup ? `${f.name}, already in the group` : f.name}
            disabled={inGroup}
            pressedScale={0.99}
            onPress={() => {
              Haptics.selectionAsync();
              onToggle(f.id);
            }}
            style={[styles.row, (i > 0 || !!header) && styles.line, inGroup && styles.dim]}>
            <UserAvatar userId={f.id} name={f.name} size={42} />
            <View style={styles.meta}>
              <Text style={styles.name} weight="700" color={INK} numberOfLines={1}>
                {f.name}
              </Text>
              {inGroup ? (
                <Text style={styles.small} weight="600" color={SUB}>
                  Already in the group
                </Text>
              ) : f.streak > 0 ? (
                <View style={styles.streak}>
                  <Image source={FLAME} style={styles.flame} contentFit="contain" />
                  <Text style={styles.small} weight="600" color={SUB}>
                    {f.streak} {f.streak === 1 ? 'day' : 'days'} together
                  </Text>
                </View>
              ) : (
                <Text style={styles.small} weight="600" color={SUB} numberOfLines={1}>
                  {f.username ? `@${f.username}` : 'In your saff'}
                </Text>
              )}
            </View>
            <View style={[styles.check, (on || inGroup) && styles.checkOn]}>
              {on || inGroup ? (
                <Animated.View entering={ZoomIn.springify().damping(14)}>
                  <Icon name="check" color="#FFFFFF" size={14} strokeWidth={3.2} />
                </Animated.View>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)',
  },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 11 },
  line: { borderTopWidth: 1, borderTopColor: '#EEF1EA' },
  dim: { opacity: 0.55 },
  meta: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 16.5, lineHeight: 22 },
  small: { fontSize: 13.5, lineHeight: 18 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  flame: { width: 13, height: 15 },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: '#D5DCD2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: GREEN, borderColor: GREEN, boxShadow: '0 2px 0 #14693F' },
});
