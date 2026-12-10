import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { useSaff } from '@/features/friends/SaffProvider';
import { FriendPicker } from '@/features/groups/FriendPicker';
import { createGroup } from '@/features/groups/groups';

const BG = '#F6F7F3';
const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const MAX = 40;
const IDEAS = ['Family', 'Uni friends', 'Masjid crew', 'Sisters', 'Brothers'];

/** Start a group: name it, pick people from your saff, and you're its admin. */
export default function NewGroupScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session } = useAuth();
  const { friends } = useSaff();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const create = async () => {
    setBusy(true);
    try {
      const id = await createGroup(name, [...picked]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: '/group/[id]', params: { id } });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t create the group' });
      setBusy(false);
    }
  };

  const n = picked.size;
  const pickedFriends = friends.filter((f) => picked.has(f.id));

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <KeyboardAwareScrollView bottomOffset={24}
        contentContainerStyle={[styles.body, { paddingTop: insets.top + 8 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.round}>
          <Icon name="close" color={INK} size={18} strokeWidth={2.4} />
        </PressableScale>

        <View style={styles.hero}>
          <View style={styles.noorStage}>
            <View style={styles.glow} />
            <Noor pose="cheer" height={110} />
          </View>
          <View style={styles.heroText}>
            <Text style={styles.h1} weight="800" color={INK} accessibilityRole="header">
              Start a group
            </Text>
            <Text style={styles.sub} weight="500" color={SUB}>
              Pray together. Your garden grows on days everyone prays.
            </Text>
          </View>
        </View>

        <Text style={styles.label} weight="800" color={SUB}>
          GROUP NAME
        </Text>
        <View style={styles.field}>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={MAX}
            placeholder="e.g. Family, Uni friends"
            placeholderTextColor="#A3ABA7"
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel="Group name"
          />
          {name.length > 0 ? (
            <Text style={styles.count} weight="700" color="#9AA39F">
              {name.length}/{MAX}
            </Text>
          ) : null}
        </View>
        <View style={styles.chips}>
          {IDEAS.map((idea) => (
            <Pressable
              key={idea}
              accessibilityRole="button"
              accessibilityLabel={`Name it ${idea}`}
              onPress={() => {
                Haptics.selectionAsync();
                setName(idea);
              }}
              style={({ pressed }) => [styles.chip, name === idea && styles.chipOn, pressed && styles.chipPressed]}>
              <Text style={styles.chipText} weight="700" color={name === idea ? '#FFFFFF' : '#14693F'}>
                {idea}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.label} weight="800" color={SUB}>
            ADD FROM YOUR SAFF
          </Text>
          {n > 0 ? (
            <Text style={styles.pickedText} weight="800" color={GREEN}>
              {n} picked
            </Text>
          ) : null}
        </View>

        {friends.length > 0 ? (
          <FriendPicker
            friends={friends}
            selected={picked}
            onToggle={toggle}
            header={
              n > 0 ? (
                <View style={styles.stack} accessibilityLabel={`You and ${n} picked`}>
                  <UserAvatar userId={session?.user.id} name="You" size={44} style={styles.stackFace} />
                  {pickedFriends.slice(0, 7).map((f) => (
                    <UserAvatar key={f.id} userId={f.id} name={f.name} size={44} style={[styles.stackFace, styles.stackOver]} />
                  ))}
                </View>
              ) : undefined
            }
          />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText} weight="600" color={SUB}>
              Your saff is empty. Create the group now and share its code, or add friends first and pick them here.
            </Text>
          </View>
        )}

        <Text style={styles.note} weight="500" color={SUB}>
          You’ll be the group’s admin. You can add or remove people later, and anyone can join with the group code.
        </Text>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <ClayButton
          title={n > 0 ? `Create group with ${n} ${n === 1 ? 'person' : 'people'}` : 'Create group'}
          disabled={!name.trim()}
          loading={busy}
          onPress={create}
        />
        <Pressable accessibilityRole="button" onPress={() => router.replace('/group/join')} style={styles.joinRow}>
          <Text style={styles.joinText} weight="600" color={SUB}>
            Have a code?{' '}
            <Text style={styles.joinText} weight="800" color={GREEN}>
              Join a group
            </Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  body: { paddingHorizontal: 18, paddingBottom: 32 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(20,40,30,0.08)',
  },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginTop: 6, marginHorizontal: 4 },
  noorStage: { width: 86, height: 118, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 86, height: 86, borderRadius: 43, backgroundColor: '#FFF4D6' },
  heroText: { flex: 1, paddingBottom: 10, gap: 2 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  sub: { fontSize: 15.5, lineHeight: 21 },
  label: { fontSize: 12.5, lineHeight: 16, letterSpacing: 0.8, marginTop: 22, marginBottom: 8, marginHorizontal: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  pickedText: { fontSize: 13.5, lineHeight: 18, marginHorizontal: 8 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderCurve: 'continuous',
    boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)',
  },
  input: { flex: 1, height: 58, fontFamily: 'Nunito_800ExtraBold', fontSize: 19, color: INK },
  count: { fontSize: 13, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginHorizontal: 4 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 99, backgroundColor: '#E6F3EA' },
  chipOn: { backgroundColor: GREEN },
  chipPressed: { opacity: 0.7 },
  chipText: { fontSize: 14, lineHeight: 19 },
  stack: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  stackFace: { borderWidth: 3, borderColor: '#FFFFFF' },
  stackOver: { marginLeft: -10 },
  empty: { padding: 18, borderRadius: 22, backgroundColor: '#FFFFFF' },
  emptyText: { fontSize: 14.5, lineHeight: 20 },
  note: { fontSize: 13.5, lineHeight: 19, marginTop: 14, marginHorizontal: 8 },
  footer: { paddingHorizontal: 18, paddingTop: 10, backgroundColor: BG },
  joinRow: { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  joinText: { fontSize: 15, lineHeight: 20 },
});
