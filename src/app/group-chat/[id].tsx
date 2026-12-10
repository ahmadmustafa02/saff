import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Icon } from '@/components/ui/Icon';
import { OptionsSheet } from '@/components/ui/OptionsSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { EmojiPanel, EmojiToggle, useEmojiPanel } from '@/features/chat/EmojiPanel';
import { formatChatTime, reportUser } from '@/features/chat/chat';
import { ChatWallpaper, useChatWallpaper } from '@/features/chat/wallpapers';
import { WallpaperSheet } from '@/features/chat/WallpaperSheet';
import { useGroups, useGroupThread, useGroupToday, type GroupMessage } from '@/features/groups/groups';
import { avatarColors } from '@/lib/avatar';

const NOOR_IDLE = require('@/assets/images/clay/noor-idle.png');
const FLAME = require('@/assets/images/clay/icon-flame.png');
const BG = '#F6F7F3';
const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';

/** Group chat for members only: who said what, with a small face and name on each run of messages. */
export default function GroupChatScreen() {
  const { id, name: nameParam } = useLocalSearchParams<{ id: string; name?: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const me = session?.user.id ?? null;
  const { groups } = useGroups(me);
  const group = groups?.find((g) => g.id === id);
  const members = useGroupToday(id, me);
  const { messages, send, remove } = useGroupThread(id, me);
  const toast = useToast();
  const [draft, setDraft] = useState('');
  const emoji = useEmojiPanel();
  const [wallpaper, setWallpaper] = useChatWallpaper(`group:${id}`);
  const [picking, setPicking] = useState(false);
  const onWall = wallpaper.id !== 'plain';
  const names = new Map((members ?? []).map((m) => [m.id, m.name]));
  const name = group?.name || nameParam || 'Group chat';
  const count = group?.members ?? members?.length ?? null;
  const streak = group?.streak ?? 0;

  const onSend = async () => {
    const text = draft;
    setDraft('');
    try {
      await send(text);
    } catch (e) {
      setDraft(text);
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t send' });
    }
  };

  const [held, setHeld] = useState<GroupMessage | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'report'; m: GroupMessage } | null>(null);
  const onLongPress = (m: GroupMessage) => {
    if (!m.pending) setHeld(m);
  };
  const heldWho = held ? (names.get(held.sender) ?? 'this member') : '';

  const list = messages ? [...messages].reverse() : [];

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: wallpaper.bg }]} behavior="padding">
      <ChatWallpaper wallpaper={wallpaper} />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.flip}>
            <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
          </View>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Open ${name}`}
          pressedScale={0.98}
          onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/group/[id]', params: { id } }))}
          style={styles.headerMain}>
          <View style={styles.groupIcon}>
            <Image source={NOOR_IDLE} style={styles.groupNoor} contentFit="contain" />
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.headerName} weight="800" color={INK} numberOfLines={1}>
              {name}
            </Text>
            <View style={styles.headerSub}>
              <Text style={styles.headerSubText} weight="600" color={SUB} numberOfLines={1}>
                {count !== null ? `${count} ${count === 1 ? 'member' : 'members'}` : ' '}
                {streak > 0 ? ' · ' : ''}
              </Text>
              {streak > 0 ? (
                <>
                  <Image source={FLAME} style={styles.headerFlame} contentFit="contain" />
                  <Text style={styles.headerSubText} weight="600" color={SUB}>
                    {streak} {streak === 1 ? 'day' : 'days'} together
                  </Text>
                </>
              ) : null}
            </View>
          </View>
        </PressableScale>
        <PressableScale accessibilityRole="button" accessibilityLabel="Chat wallpaper" onPress={() => setPicking(true)} style={styles.round}>
          <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
            <Path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8.2-9-8.2z" stroke={INK} strokeWidth={1.9} fill="none" strokeLinejoin="round" />
            <Circle cx={7.5} cy={11} r={1.4} fill={INK} />
            <Circle cx={10.5} cy={7.2} r={1.4} fill={INK} />
            <Circle cx={15.2} cy={7.8} r={1.4} fill={INK} />
          </Svg>
        </PressableScale>
      </View>

      {messages === null ? (
        // Only shows if loading is slow, so a quick open never flashes a spinner.
        <Animated.View entering={FadeIn.delay(350).duration(200)} style={styles.loadingWrap}>
          <ActivityIndicator color={GREEN} />
        </Animated.View>
      ) : messages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.empty}>
            <Noor pose="wave" height={84} />
            <View style={styles.flex1}>
              <Text style={styles.emptyTitle} weight="800" color={INK}>
                Say salam to {name}
              </Text>
              <Text style={styles.emptyText} weight="600" color={SUB}>
                Everyone in the group sees what you write here.
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(220)} style={styles.listWrap}>
        <FlatList
          data={list}
          inverted
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          ListFooterComponent={
            streak > 0 ? (
              <View style={styles.event}>
                <Image source={FLAME} style={styles.eventFlame} contentFit="contain" />
                <Text style={styles.eventText} weight="700" color="#14693F">{`Day ${streak} together`}</Text>
              </View>
            ) : undefined
          }
          renderItem={({ item: m, index }) => {
            const mine = m.sender === me;
            const older = list[index + 1];
            const newer = list[index - 1];
            const showTime = !older || m.createdAt.getTime() - older.createdAt.getTime() > 15 * 60000;
            const firstOfRun = showTime || !older || older.sender !== m.sender;
            const newerShowsTime = !!newer && newer.createdAt.getTime() - m.createdAt.getTime() > 15 * 60000;
            const lastOfRun = !newer || newer.sender !== m.sender || newerShowsTime;
            const who = names.get(m.sender) ?? 'Member';
            const bubble = (
              <PressableScale
                onLongPress={() => onLongPress(m)}
                pressedScale={0.98}
                accessibilityHint={mine ? 'Long press to delete' : 'Long press to report'}
                style={[styles.bubble, mine ? [styles.mine, wallpaper.mine && { backgroundColor: wallpaper.mine.bg }] : styles.theirs, lastOfRun && (mine ? styles.mineTail : styles.theirsTail), m.pending && styles.pending]}>
                <Text style={styles.body} weight="500" color={mine ? (wallpaper.mine?.text ?? '#FFFFFF') : INK}>
                  {m.body}
                </Text>
              </PressableScale>
            );
            return (
              <Animated.View entering={m.pending ? FadeIn.duration(160) : undefined}>
                {showTime ? (
                  <Text style={[styles.timeSep, onWall && styles.timePill]} weight="700" color={onWall ? '#5F6B66' : SUB} align="center">
                    {formatChatTime(m.createdAt)}
                  </Text>
                ) : null}
                {mine ? (
                  bubble
                ) : (
                  <View style={styles.theirRow}>
                    <View style={styles.faceSlot}>{lastOfRun ? <UserAvatar userId={m.sender} name={who} size={30} /> : null}</View>
                    <View style={styles.theirCol}>
                      {firstOfRun ? (
                        <Text style={[styles.sender, wallpaper.dark && styles.senderPill]} weight="800" color={avatarColors(m.sender).fg} numberOfLines={1}>
                          {who}
                        </Text>
                      ) : null}
                      {bubble}
                    </View>
                  </View>
                )}
              </Animated.View>
            );
          }}
        />
        </Animated.View>
      )}

      <View style={[styles.composer, { paddingBottom: emoji.open ? 10 : insets.bottom + 10 }]}>
        <EmojiToggle open={emoji.open} onPress={emoji.toggle} />
        <TextInput
          onFocus={emoji.close}
          value={draft}
          onChangeText={setDraft}
          placeholder={`Message ${name}`}
          placeholderTextColor="#9AA39F"
          multiline
          maxLength={1000}
          style={styles.input}
          accessibilityLabel="Message the group"
        />
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={!draft.trim()}
          haptic="light"
          onPress={onSend}
          style={[styles.send, !draft.trim() && styles.sendOff]}>
          <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
            <Path d="M12 19V5M6 11l6-6 6 6" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </PressableScale>
      </View>
      {emoji.open ? (
        <View style={{ paddingBottom: insets.bottom }}>
          <EmojiPanel onPick={(e) => setDraft((d) => d + e)} />
        </View>
      ) : null}
      <WallpaperSheet open={picking} current={wallpaper} onPick={setWallpaper} onClose={() => setPicking(false)} />
      <OptionsSheet
        open={!!held}
        title={held?.sender === me ? 'Your message' : `${heldWho}’s message`}
        onClose={() => setHeld(null)}
        options={
          held?.sender === me
            ? [{ emoji: '🗑️', title: 'Delete', hint: 'Removed for everyone', danger: true, onPress: () => held && setConfirm({ kind: 'delete', m: held }) }]
            : [{ emoji: '🚩', title: 'Report this message', hint: 'Our team will review it', danger: true, onPress: () => held && setConfirm({ kind: 'report', m: held }) }]
        }
      />
      <ConfirmSheet
        open={!!confirm}
        icon={confirm?.kind === 'report' ? 'bell' : 'close'}
        title={confirm?.kind === 'report' ? 'Report this message?' : 'Delete this message?'}
        message={confirm?.kind === 'report' ? 'Our team will review it. They won’t know you reported them.' : 'It will be removed for everyone.'}
        confirmTitle={confirm?.kind === 'report' ? 'Report' : 'Delete'}
        danger
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const c = confirm;
          setConfirm(null);
          if (!c) return;
          if (c.kind === 'delete') return remove(c.m.id);
          await reportUser(c.m.sender, `Group message reported (group ${id}): ${c.m.body}`.slice(0, 500))
            .then(() => toast.show({ message: 'Thanks. We’ll take a look.', tone: 'success' }))
            .catch(() => toast.show({ message: 'Couldn’t report', tone: 'error' }));
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 1px 0 #E9EEE4',
    zIndex: 1,
  },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: BG, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ rotate: '180deg' }] },
  headerMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  groupIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E6F3EA', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  groupNoor: { width: 26, height: 44, marginBottom: -8 },
  headerMeta: { flex: 1, minWidth: 0 },
  headerName: { fontSize: 17.5, lineHeight: 23 },
  headerSub: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  headerSubText: { fontSize: 13, lineHeight: 18 },
  headerFlame: { width: 11, height: 13 },
  loadingWrap: { flex: 1, justifyContent: 'center' },
  listWrap: { flex: 1 },
  list: { paddingHorizontal: 14, paddingVertical: 14, gap: 3, flexGrow: 1 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 16 },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)',
  },
  flex1: { flex: 1, minWidth: 0 },
  emptyTitle: { fontSize: 16.5, lineHeight: 22 },
  emptyText: { fontSize: 14.5, lineHeight: 20 },
  event: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E6F3EA',
    borderRadius: 99,
    paddingVertical: 6,
    paddingHorizontal: 13,
    marginBottom: 8,
  },
  eventFlame: { width: 12, height: 15 },
  eventText: { fontSize: 13, lineHeight: 18 },
  timeSep: { fontSize: 12.5, lineHeight: 17, marginVertical: 8 },
  timePill: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.88)' },
  senderPill: { alignSelf: 'flex-start', paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.9)' },
  theirRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  faceSlot: { width: 30 },
  theirCol: { flex: 1, minWidth: 0 },
  sender: { fontSize: 12.5, lineHeight: 17, marginLeft: 12, marginTop: 6, marginBottom: 2 },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderCurve: 'continuous', marginVertical: 1 },
  mine: { alignSelf: 'flex-end', backgroundColor: GREEN },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF' },
  mineTail: { borderBottomRightRadius: 6 },
  theirsTail: { borderBottomLeftRadius: 6 },
  pending: { opacity: 0.6 },
  body: { fontSize: 15.5, lineHeight: 21 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingHorizontal: 12, paddingTop: 10, backgroundColor: '#FFFFFF' },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 23,
    backgroundColor: BG,
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 16,
    color: INK,
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 #14693F' },
  sendOff: { opacity: 0.4 },
});
