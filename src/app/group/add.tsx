import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSaff } from '@/features/friends/SaffProvider';
import { FriendPicker } from '@/features/groups/FriendPicker';
import { addGroupMembers, useGroupToday } from '@/features/groups/groups';
import { colors, radius, space } from '@/theme/tokens';

/** Admins add people from their saff to a group. */
export default function AddToGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session } = useAuth();
  const { friends } = useSaff();
  const members = useGroupToday(id, session?.user.id ?? null);
  const already = new Set((members ?? []).map((m) => m.id));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const n = picked.size;

  const toggle = (fid: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(fid)) next.delete(fid);
      else next.add(fid);
      return next;
    });

  const add = async () => {
    setBusy(true);
    try {
      const added = await addGroupMembers(id, [...picked]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show({
        message: added === 1 ? 'Added 1 person' : added > 0 ? `Added ${added} people` : 'No one new to add',
      });
      router.back();
    } catch (e) {
      toast.show({
        message: e instanceof Error ? e.message : 'Couldn’t add them',
      });
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.round}>
          <Icon name="close" color={colors.text} size={18} strokeWidth={2.2} />
        </PressableScale>
        <Text variant="headline">Add people</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {friends.length > 0 ? (
          <FriendPicker friends={friends} selected={picked} onToggle={toggle} already={already} />
        ) : (
          <Card style={styles.empty}>
            <Text variant="subhead" color={colors.textSecondary}>
              Your saff is empty. Add friends first, or share the group code so people can join.
            </Text>
          </Card>
        )}
        <Text variant="footnote" color={colors.textSecondary} style={styles.note}>
          You can add people from your saff. Anyone else can join with the group code.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <Button title={n > 0 ? `Add ${n} ${n === 1 ? 'person' : 'people'}` : 'Add'} disabled={n === 0} loading={busy} onPress={add} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  spacer: { width: 44 },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: space.lg, gap: space.md, paddingBottom: space.xxxl },
  empty: { padding: space.lg },
  note: { paddingHorizontal: space.xs },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
