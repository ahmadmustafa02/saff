import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, radius, space } from '@/theme/tokens';

const SETS: { name: string; emojis: string[] }[] = [
  { name: 'Saff', emojis: ['🤲', '🕌', '🌙', '⭐', '📿', '✨', '🕋', '📖', '💚', '🌿', '🌸', '🌳', '🔥', '✅', '⏳', '☀️'] },
  { name: 'Faces', emojis: ['😊', '😂', '🥹', '😍', '🥰', '😇', '🙂', '😅', '😌', '😴', '🤔', '😮', '😢', '😭', '😤', '🫡', '🤗', '🙃', '😎', '🥳'] },
  { name: 'Hearts & hands', emojis: ['❤️', '🤍', '💛', '💙', '🩷', '💯', '👍', '👏', '🙌', '🤝', '💪', '🫶', '👋', '☝️', '✌️', '🙏'] },
  { name: 'Things', emojis: ['🍽️', '🍉', '🫖', '☕', '🎉', '🎁', '📚', '🏃', '⚽', '🏏', '🚗', '✈️', '🏠', '📍', '⏰', '📸'] },
];

/** Smiley button for the composer. */
export function EmojiToggle({ open, onPress }: { open: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={open ? 'Show keyboard' : 'Emoji'} onPress={onPress} style={styles.toggle}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={9.2} stroke={open ? colors.accentStrong : colors.textSecondary} strokeWidth={1.8} />
        <Circle cx={9} cy={10} r={1.2} fill={open ? colors.accentStrong : colors.textSecondary} />
        <Circle cx={15} cy={10} r={1.2} fill={open ? colors.accentStrong : colors.textSecondary} />
        <Path d="M8.3 14.2c.9 1.3 2.2 2 3.7 2s2.8-.7 3.7-2" stroke={open ? colors.accentStrong : colors.textSecondary} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </PressableScale>
  );
}

/** A panel of emojis that sits where the keyboard was. Tapping one adds it to the message. */
export function EmojiPanel({ onPick }: { onPick: (emoji: string) => void }) {
  const [set, setSet] = useState(0);
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.panel}>
      <View style={styles.tabs}>
        {SETS.map((s, i) => (
          <PressableScale key={s.name} accessibilityRole="tab" accessibilityState={{ selected: set === i }} onPress={() => setSet(i)} style={[styles.tab, set === i && styles.tabOn]}>
            <Text variant="footnote" weight="600" color={set === i ? colors.text : colors.textSecondary}>
              {s.name}
            </Text>
          </PressableScale>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="always">
        {SETS[set].emojis.map((e) => (
          <PressableScale key={e} accessibilityRole="button" accessibilityLabel={e} haptic="selection" pressedScale={0.85} onPress={() => onPick(e)} style={styles.cell}>
            <Text style={styles.emoji}>{e}</Text>
          </PressableScale>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

/** Small state helper: opening the panel hides the keyboard, and the other way round. */
export function useEmojiPanel() {
  const [open, setOpen] = useState(false);
  const toggle = () => {
    if (!open) Keyboard.dismiss();
    setOpen((o) => !o);
  };
  return { open, toggle, close: () => setOpen(false) };
}

const styles = StyleSheet.create({
  toggle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  panel: { height: 250, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(0,0,0,0.1)' },
  tabs: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm },
  tab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  tabOn: { backgroundColor: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.sm, paddingBottom: space.xl },
  cell: { width: '12.5%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 28, lineHeight: 36 },
});
