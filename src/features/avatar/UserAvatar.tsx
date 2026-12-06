import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { avatarColors, initialOf } from '@/lib/avatar';

import { AvatarArt } from './AvatarArt';
import { useAvatar } from './avatarStore';
import type { AvatarConfig } from './model';

/**
 * A person's face in Saff: their built avatar, or their initial on a soft colour until they make one.
 * Pass `avatar` to draw a known recipe (the editor, my own profile); otherwise it's looked up by id.
 */
export function UserAvatar({
  userId,
  name,
  size,
  avatar,
  style,
}: {
  userId: string | null | undefined;
  name: string | null | undefined;
  size: number;
  avatar?: AvatarConfig | null;
  style?: StyleProp<ViewStyle>;
}) {
  const looked = useAvatar(avatar === undefined ? userId : null);
  const recipe = avatar === undefined ? looked : avatar;
  const col = avatarColors(userId ?? name ?? 'me');
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (recipe) {
    return (
      <View style={[styles.base, box, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <AvatarArt config={recipe} size={size} />
      </View>
    );
  }
  return (
    <View style={[styles.base, box, { backgroundColor: col.bg }, style]}>
      <Text weight="600" color={col.fg} style={{ fontSize: Math.round(size * 0.4), lineHeight: Math.round(size * 0.5) }}>
        {initialOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
