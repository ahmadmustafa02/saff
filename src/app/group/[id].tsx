import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { GroupView } from '@/features/groups/GroupView';
import {
  groupInviteMessage,
  leaveGroup,
  nudgeMembers,
  removeGroupMember,
  setGroupAdmin,
  useGroupLastMessage,
  useGroups,
  useGroupToday,
  type GroupMember,
} from '@/features/groups/groups';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { localDateKey } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';

/** A group: the current prayer as a saff, the garden, the chat preview, members. Sheets live here. */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const me = session?.user.id ?? null;
  const { groups } = useGroups(me);
  const members = useGroupToday(id, me);
  const { sky, open, next } = usePrayerDay(15000);
  const last = useGroupLastMessage(id, me);
  const [nudging, setNudging] = useState(false);
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState<GroupMember | null>(null);
  const group = groups?.find((g) => g.id === id);
  const isAdmin = group?.isAdmin ?? false;
  const gone = groups !== null && !group;

  const leave = () => {
    setMenu(false);
    const otherAdmins = (members ?? []).some((m) => m.isAdmin && m.id !== me);
    const handover = isAdmin && !otherAdmins && (members?.length ?? 0) > 1;
    Alert.alert(
      `Leave ${group?.name ?? 'this group'}?`,
      handover
        ? 'You’re the only admin, so the member who has been here longest becomes admin. You can join again with the group code.'
        : (members?.length ?? 0) <= 1
          ? 'You’re the last one here, so the group and its chat will be deleted.'
          : 'You can join again later with the group code.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveGroup(id);
              toast.show({ message: `You left ${group?.name ?? 'the group'}` });
              if (router.canGoBack()) router.back();
              else router.replace('/chat');
            } catch (e) {
              toast.show({
                message: e instanceof Error ? e.message : 'Couldn’t leave',
              });
            }
          },
        },
      ],
    );
  };

  const toggleAdmin = async (m: GroupMember) => {
    setPicked(null);
    try {
      await setGroupAdmin(id, m.id, !m.isAdmin);
      toast.show({
        message: m.isAdmin ? `${m.name} is no longer an admin` : `${m.name} is now an admin`,
      });
    } catch (e) {
      toast.show({
        message: e instanceof Error ? e.message : 'Couldn’t change that',
      });
    }
  };

  const remove = (m: GroupMember) => {
    setPicked(null);
    Alert.alert(`Remove ${m.name}?`, 'They’ll leave the group and its chat. You can add them back later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeGroupMember(id, m.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toast.show({ message: `${m.name} was removed` });
          } catch (e) {
            toast.show({
              message: e instanceof Error ? e.message : 'Couldn’t remove them',
            });
          }
        },
      },
    ]);
  };

  const nudgeRest = async (ids: string[]) => {
    if (!open || nudging) return;
    setNudging(true);
    try {
      const n = await nudgeMembers(ids, open.name, localDateKey(open.start));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show({ message: n === 1 ? 'Nudge sent' : `${n} nudges sent` });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t send the nudges' });
    } finally {
      setNudging(false);
    }
  };

  const invite = () => {
    setMenu(false);
    if (group)
      Share.share({
        message: groupInviteMessage(group.name, group.inviteCode),
      });
  };

  if (gone) {
    return (
      <View style={[styles.screen, styles.goneWrap, { paddingTop: insets.top }]}>
        <View style={styles.goneNoor}>
          <Noor pose="worry" height={120} />
        </View>
        <Text variant="title2" weight="800" align="center">
          You’re not in this group
        </Text>
        <Text variant="subhead" color={colors.textSecondary} align="center">
          You left it, or an admin removed you. You can join again with its code.
        </Text>
        <ClayButton
          title="Back to chat"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/chat'))}
          style={styles.goneBtn}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GroupView
        group={group ?? null}
        members={members}
        me={me}
        open={open}
        next={next}
        sky={sky}
        lastMessage={
          last
            ? {
                senderName: last.sender === me ? 'You' : ((members ?? []).find((m) => m.id === last.sender)?.name ?? 'Member'),
                body: last.body,
                at: last.createdAt,
              }
            : null
        }
        nudging={nudging}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/chat'))}
        onMenu={() => setMenu(true)}
        onNudgeRest={nudgeRest}
        onOpenChat={() => router.push({ pathname: '/group-chat/[id]', params: { id, name: group?.name ?? '' } })}
        onAddPeople={() => router.push({ pathname: '/group/add', params: { id } })}
        onInvite={invite}
        onPickMember={setPicked}
      />

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <Text variant="headline" align="center" numberOfLines={1}>
          {group?.name}
        </Text>
        <View style={styles.sheetList}>
          {isAdmin ? (
            <>
              <SheetRow
                label="Add people"
                onPress={() => {
                  setMenu(false);
                  router.push({ pathname: '/group/add', params: { id } });
                }}
              />
              <SheetRow
                label="Rename group"
                onPress={() => {
                  setMenu(false);
                  router.push({
                    pathname: '/group/rename',
                    params: { id, name: group?.name ?? '' },
                  });
                }}
              />
            </>
          ) : null}
          <SheetRow label="Share invite" onPress={invite} />
          {group ? (
            <SheetRow
              label={`Copy group code · ${group.inviteCode}`}
              onPress={async () => {
                setMenu(false);
                await Clipboard.setStringAsync(group.inviteCode);
                toast.show({ message: 'Code copied' });
              }}
            />
          ) : null}
          <SheetRow label="Leave group" danger onPress={leave} />
        </View>
      </Sheet>

      <Sheet open={!!picked} onClose={() => setPicked(null)}>
        {picked ? (
          <>
            <View style={styles.pickedHead}>
              <UserAvatar userId={picked.id} name={picked.name} size={56} />
              <Text variant="headline" numberOfLines={1}>
                {picked.name}
              </Text>
              {picked.username ? (
                <Text variant="footnote" color={colors.textSecondary}>
                  @{picked.username}
                </Text>
              ) : null}
            </View>
            <View style={styles.sheetList}>
              <SheetRow label={picked.isAdmin ? 'Remove as admin' : 'Make admin'} onPress={() => toggleAdmin(picked)} />
              <SheetRow label="Remove from group" danger onPress={() => remove(picked)} />
            </View>
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

function SheetRow({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} pressedScale={0.98} style={styles.sheetRow}>
      <Text variant="body" weight="600" color={danger ? '#C0392B' : colors.text}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  goneNoor: { alignSelf: 'center', marginBottom: space.sm },
  sheetList: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  sheetRow: {
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  pickedHead: { alignItems: 'center', gap: 4 },
  goneWrap: { justifyContent: 'center', padding: space.xl, gap: space.md },
  goneBtn: { marginTop: space.md },
});
