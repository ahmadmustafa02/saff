import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/ui/Sheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { SaffFriend } from '@/features/friends/SaffProvider';
import { PRAYER_LABEL, type PrayerWindow } from '@/features/prayer/times';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { formatCountdown } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';

type Preset = { emoji: string; text: string; hint: string };

/** Pick a gentle nudge for a friend who hasn't prayed yet. */
export function NudgeSheet({
  friend,
  open,
  now,
  onClose,
  onSend,
}: {
  friend: SaffFriend | null;
  open: PrayerWindow | null;
  now: Date;
  onClose: () => void;
  onSend: (message: string) => void;
}) {
  const label = open ? PRAYER_LABEL[open.name] : '';
  const presets: Preset[] = open
    ? [
        { emoji: '⏳', text: `${label} is ending soon`, hint: `${formatCountdown(open.end.getTime() - now.getTime())} left` },
        friend && friend.streak > 0
          ? { emoji: '🔥', text: `Don’t break our ${friend.streak}-day streak`, hint: 'Your garden is counting on it' }
          : { emoji: '🤝', text: `Let’s pray ${label} together`, hint: 'Start your streak today' },
        { emoji: '🤲', text: 'Pray for me too', hint: 'A soft reminder' },
      ]
    : [];

  return (
    <Sheet open={!!friend && !!open} onClose={onClose}>
      {friend ? (
        <View style={styles.head}>
          <UserAvatar userId={friend.id} name={friend.name} size={52} />
          <View style={styles.flex1}>
            <Text variant="title2">Nudge {friend.name}</Text>
            <Text variant="subhead" color={colors.textSecondary}>
              They haven’t sent {label} yet
            </Text>
          </View>
        </View>
      ) : null}
      <View style={styles.options}>
        {presets.map((p) => (
          <PressableScale
            key={p.text}
            accessibilityRole="button"
            accessibilityLabel={`Send: ${p.text}`}
            haptic="light"
            pressedScale={0.98}
            onPress={() => onSend(`${p.text} ${p.emoji}`)}
            style={styles.option}>
            <View style={styles.emojiWrap}>
              <Text style={styles.emoji}>{p.emoji}</Text>
            </View>
            <View style={styles.flex1}>
              <Text variant="headline">{p.text}</Text>
              <Text variant="footnote" color={colors.textSecondary}>
                {p.hint}
              </Text>
            </View>
          </PressableScale>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  flex1: { flex: 1 },
  options: { gap: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  emojiWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 24, lineHeight: 30 },
});
