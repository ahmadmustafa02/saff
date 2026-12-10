import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Image } from 'expo-image';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { useToast } from '@/components/Toast';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Icon } from '@/components/ui/Icon';
import { OptionsSheet } from '@/components/ui/OptionsSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { EmojiPanel, EmojiToggle, useEmojiPanel } from '@/features/chat/EmojiPanel';
import { blockUser, formatChatTime, reportUser, useThread, type Message } from '@/features/chat/chat';
import { useSaff } from '@/features/friends/SaffProvider';
import { ChatWallpaper, useChatWallpaper } from '@/features/chat/wallpapers';
import { WallpaperSheet } from '@/features/chat/WallpaperSheet';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { colors, radius, space } from '@/theme/tokens';

const FLAME = require('@/assets/images/clay/icon-flame.png');

/** One conversation with a friend from your saff. */
export default function ThreadScreen() {
  const { id, name: nameParam } = useLocalSearchParams<{
    id: string;
    name?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { friends, reload, removeFriend } = useSaff();
  const toast = useToast();
  const me = session?.user.id ?? (DEV_PREVIEW ? 'me' : null);
  const friend = friends.find((f) => f.id === id);
  const name = friend?.name ?? nameParam ?? 'Friend';
  const { messages, send, remove } = useThread(me, id);
  const [draft, setDraft] = useState('');
  const emoji = useEmojiPanel();
  const [wallpaper, setWallpaper] = useChatWallpaper(`dm:${id}`);
  const [picking, setPicking] = useState(false);
  const onWall = wallpaper.id !== 'plain';

  const lastMine = messages ? [...messages].reverse().find((m) => m.sender === me) : undefined;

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

  type Pending = { kind: 'report' | 'block' | 'remove' | 'delete'; message?: Message };
  const [menuOpen, setMenuOpen] = useState(false);
  const [held, setHeld] = useState<Message | null>(null);
  const [confirm, setConfirm] = useState<Pending | null>(null);

  const fail = (e: unknown, fallback: string) => toast.show({ message: e instanceof Error ? e.message : fallback, tone: 'error' });

  const run = async (p: Pending) => {
    try {
      if (p.kind === 'report') {
        const m = p.message;
        await reportUser(id, m ? `Message reported from chat: ${m.body}`.slice(0, 500) : 'User reported from chat', m?.id);
        toast.show({ message: 'Thanks. We’ll take a look.', tone: 'success' });
      } else if (p.kind === 'block') {
        await blockUser(id);
        await reload();
        toast.show({ message: `${name} is blocked` });
        router.back();
      } else if (p.kind === 'remove') {
        await removeFriend(id);
        toast.show({ message: `${name} was removed` });
        router.back();
      } else if (p.message) {
        await remove(p.message.id);
      }
    } catch (e) {
      fail(e, 'Something went wrong');
    }
  };

  const CONFIRM = {
    report: {
      icon: 'bell' as const,
      title: confirm?.message ? 'Report this message?' : `Report ${name}?`,
      message: 'Our team will review it. They won’t know you reported them.',
      confirmTitle: 'Report',
    },
    block: { icon: 'close' as const, title: `Block ${name}?`, message: 'They’ll be removed from your saff and can’t message you or add you again.', confirmTitle: 'Block' },
    remove: { icon: 'you' as const, title: `Remove ${name} from your saff?`, message: 'Your streak and garden together will stop. You can add each other again later.', confirmTitle: 'Remove' },
    delete: { icon: 'close' as const, title: 'Delete this message?', message: 'It will be removed for both of you.', confirmTitle: 'Delete' },
  };

  const onLongPress = (m: Message) => {
    if (m.pending) return;
    setHeld(m);
  };

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: wallpaper.bg }]} behavior="padding">
      <ChatWallpaper wallpaper={wallpaper} />
      <View style={[styles.header, { paddingTop: insets.top + space.xs }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.flip}>
            <Icon name="chevron" color={colors.text} size={18} strokeWidth={2.2} />
          </View>
        </PressableScale>
        <UserAvatar userId={id} name={name} size={34} />
        <View style={styles.headerMeta}>
          <Text variant="headline" weight="700" numberOfLines={1}>
            {name}
          </Text>
          {friend ? (
            <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>
              {friend.streak > 0 ? `${friend.streak} day streak together` : friend.username ? `@${friend.username}` : 'In your saff'}
            </Text>
          ) : null}
        </View>
        <PressableScale accessibilityRole="button" accessibilityLabel="Chat wallpaper" onPress={() => setPicking(true)} style={styles.round}>
          <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
            <Path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8.2-9-8.2z" stroke={colors.text} strokeWidth={1.9} fill="none" strokeLinejoin="round" />
            <Circle cx={7.5} cy={11} r={1.4} fill={colors.text} />
            <Circle cx={10.5} cy={7.2} r={1.4} fill={colors.text} />
            <Circle cx={15.2} cy={7.8} r={1.4} fill={colors.text} />
          </Svg>
        </PressableScale>
        <PressableScale accessibilityRole="button" accessibilityLabel="More options" onPress={() => setMenuOpen(true)} style={styles.round}>
          <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
            <Circle cx={5} cy={12} r={1.8} fill={colors.text} />
            <Circle cx={12} cy={12} r={1.8} fill={colors.text} />
            <Circle cx={19} cy={12} r={1.8} fill={colors.text} />
          </Svg>
        </PressableScale>
      </View>

      {messages === null ? (
        // Only shows if loading is slow, so a quick open never flashes a spinner.
        <Animated.View entering={FadeIn.delay(350).duration(200)} style={styles.loadingWrap}>
          <ActivityIndicator color={colors.accentStrong} />
        </Animated.View>
      ) : messages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text variant="subhead" color={wallpaper.label} align="center">
            Say salam to {name}. Messages are only between you two.
          </Text>
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(220)} style={styles.listWrap}>
        <FlatList
          data={[...messages].reverse()}
          inverted
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          ListFooterComponent={
            friend && friend.streak > 0 ? (
              <Animated.View entering={FadeIn.duration(300)} style={styles.event}>
                <Image source={FLAME} style={styles.eventFlame} contentFit="contain" />
                <Text variant="footnote" weight="600" color="#14693F">{`Day ${friend.streak} together`}</Text>
              </Animated.View>
            ) : undefined
          }
          renderItem={({ item: m, index }) => {
            const mine = m.sender === me;
            const list = [...messages].reverse();
            const older = list[index + 1];
            const showTime = !older || m.createdAt.getTime() - older.createdAt.getTime() > 15 * 60000;
            return (
              <Animated.View entering={m.pending ? FadeIn.duration(160) : undefined}>
                {showTime ? (
                  <Text variant="caption" color={onWall ? '#5F6B66' : colors.textSecondary} align="center" style={[styles.timeSep, onWall && styles.timePill]}>
                    {formatChatTime(m.createdAt)}
                  </Text>
                ) : null}
                <PressableScale
                  onLongPress={() => onLongPress(m)}
                  pressedScale={0.98}
                  accessibilityHint={mine ? 'Long press to delete' : 'Long press to report'}
                  style={[styles.bubble, mine ? [styles.mine, wallpaper.mine && { backgroundColor: wallpaper.mine.bg }] : styles.theirs, m.pending && styles.pending]}>
                  <Text variant="callout" weight="400" color={mine ? (wallpaper.mine?.text ?? '#FFFFFF') : colors.text}>
                    {m.body}
                  </Text>
                </PressableScale>
                {mine && lastMine?.id === m.id && m.readAt ? (
                  <Text variant="caption" color={wallpaper.label} style={styles.seen}>
                    Seen
                  </Text>
                ) : null}
              </Animated.View>
            );
          }}
        />
        </Animated.View>
      )}

      <View style={[styles.composer, { paddingBottom: emoji.open ? space.sm : insets.bottom + space.sm }]}>
        <EmojiToggle open={emoji.open} onPress={emoji.toggle} />
        <TextInput
          onFocus={emoji.close}
          value={draft}
          onChangeText={setDraft}
          placeholder="Message"
          placeholderTextColor="#9A9AA0"
          multiline
          maxLength={1000}
          style={styles.input}
          accessibilityLabel={`Message ${name}`}
        />
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={!draft.trim()}
          haptic="light"
          onPress={onSend}
          style={[styles.send, !draft.trim() && styles.sendOff]}>
          <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
            <Path d="M12 19V5M6 11l6-6 6 6" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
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
        open={menuOpen}
        title={name}
        onClose={() => setMenuOpen(false)}
        options={[
          { emoji: '🎨', title: 'Chat wallpaper', hint: 'Pick a look for this chat', onPress: () => setPicking(true) },
          { emoji: '👋', title: 'Remove from my saff', hint: 'Your streak together stops', onPress: () => setConfirm({ kind: 'remove' }) },
          { emoji: '🚩', title: 'Report', hint: 'Something rude or not right', danger: true, onPress: () => setConfirm({ kind: 'report' }) },
          { emoji: '🚫', title: 'Block', hint: 'They can’t message or add you', danger: true, onPress: () => setConfirm({ kind: 'block' }) },
        ]}
      />
      <OptionsSheet
        open={!!held}
        title={held?.sender === me ? 'Your message' : `${name}’s message`}
        onClose={() => setHeld(null)}
        options={
          held?.sender === me
            ? [{ emoji: '🗑️', title: 'Delete', hint: 'Removed for both of you', danger: true, onPress: () => held && setConfirm({ kind: 'delete', message: held }) }]
            : [{ emoji: '🚩', title: 'Report this message', hint: 'Our team will review it', danger: true, onPress: () => held && setConfirm({ kind: 'report', message: held }) }]
        }
      />
      <ConfirmSheet
        open={!!confirm}
        icon={confirm ? CONFIRM[confirm.kind].icon : 'close'}
        title={confirm ? CONFIRM[confirm.kind].title : ''}
        message={confirm ? CONFIRM[confirm.kind].message : ''}
        confirmTitle={confirm ? CONFIRM[confirm.kind].confirmTitle : ''}
        danger
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const p = confirm;
          setConfirm(null);
          if (p) await run(p);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 1px 0 #E9EEE4',
    zIndex: 1,
  },
  round: {
    width: 40,
    height: 40,
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ rotate: '180deg' }] },
  headerMeta: { flex: 1, minWidth: 0 },
  loadingWrap: { flex: 1, justifyContent: 'center' },
  listWrap: { flex: 1 },
  list: {
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    gap: 4,
    flexGrow: 1,
  },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: space.xxl },
  timeSep: { marginVertical: space.sm },
  timePill: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.88)' },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 2,
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: '#1F8A59',
    borderBottomRightRadius: 6,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 6,
  },
  pending: { opacity: 0.6 },
  seen: { alignSelf: 'flex-end', marginTop: 2, marginRight: 4 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 23,
    backgroundColor: colors.bg,
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 16,
    color: colors.text,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1F8A59',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.4 },
  event: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E6F3EA', borderRadius: 99, paddingVertical: 5, paddingHorizontal: 12, marginBottom: 8 },
  eventFlame: { width: 13, height: 16 },
});
