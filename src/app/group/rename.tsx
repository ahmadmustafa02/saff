import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { renameGroup } from '@/features/groups/groups';
import { colors, radius, space } from '@/theme/tokens';

/** Admins rename a group. */
export default function RenameGroupScreen() {
  const { id, name: current } = useLocalSearchParams<{
    id: string;
    name?: string;
  }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [name, setName] = useState(current ?? '');
  const [busy, setBusy] = useState(false);
  const changed = !!name.trim() && name.trim() !== (current ?? '').trim();

  const save = async () => {
    if (!changed) return;
    setBusy(true);
    try {
      await renameGroup(id, name);
      toast.show({ message: 'Group renamed' });
      router.back();
    } catch (e) {
      toast.show({
        message: e instanceof Error ? e.message : 'Couldn’t rename the group',
      });
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.round}>
          <Icon name="close" color={colors.text} size={18} strokeWidth={2.2} />
        </PressableScale>
        <Text variant="headline">Rename group</Text>
        <View style={styles.spacer} />
      </View>
      <View style={styles.body}>
        <TextField label="Group name" value={name} onChangeText={setName} maxLength={40} autoFocus returnKeyType="done" onSubmitEditing={save} />
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <Button title="Save" disabled={!changed} loading={busy} onPress={save} />
      </View>
    </KeyboardAvoidingView>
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
  body: { flex: 1, padding: space.lg },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
