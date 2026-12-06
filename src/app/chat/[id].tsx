import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { EmojiPanel, EmojiToggle, useEmojiPanel } from '@/features/chat/EmojiPanel';
import { blockUser, formatChatTime, reportUser, useThread, type Message } from '@/features/chat/chat';
import { useSaff } from '@/features/friends/SaffProvider';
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

  const report = (messageId?: number) =>
    Alert.alert(`Report ${name}?`, 'Our team will review this conversation. They won’t know you reported them.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          try {
            await reportUser(id, messageId ? 'Message reported from chat' : 'User reported from chat', messageId);
            toast.show({ message: 'Thanks. We’ll take a look.' });
          } catch (e) {
            toast.show({
              message: e instanceof Error ? e.message : 'Couldn’t report',
            });
          }
        },
      },
    ]);

  const block = () =>
    Alert.alert(`Block ${name}?`, 'They’ll be removed from your saff and can’t message you or add you again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          try {
            await blockUser(id);
            await reload();
            toast.show({ message: `${name} is blocked` });
            router.back();
          } catch (e) {
            toast.show({
              message: e instanceof Error ? e.message : 'Couldn’t block',
            });
          }
        },
      },
    ]);

  const removeFromSaff = () =>
    Alert.alert(`Remove ${name} from your saff?`, 'Your streak and garden together will stop. You can add each other again later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeFriend(id);
            toast.show({ message: `${name} was removed` });
            router.back();
          } catch (e) {
            toast.show({
              message: e instanceof Error ? e.message : 'Couldn’t remove',
            });
          }
        },
      },
    ]);

  const menu = () =>
    Alert.alert(name, undefined, [
      { text: 'Remove from my saff', onPress: removeFromSaff },
      { text: 'Report', onPress: () => report() },
      { text: 'Block', style: 'destructive', onPress: block },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const onLongPress = (m: Message) => {
    if (m.pending) return;
    if (m.sender === me) {
      Alert.alert('Delete this message?', 'It will be removed for both of you.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove(m.id) },
      ]);
    } else {
      report(m.id);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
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
        <PressableScale accessibilityRole="button" accessibilityLabel="More options" onPress={menu} style={styles.round}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Circle cx={5} cy={12} r={1.8} fill={colors.text} />
            <Circle cx={12} cy={12} r={1.8} fill={colors.text} />
            <Circle cx={19} cy={12} r={1.8} fill={colors.text} />
          </Svg>
        </PressableScale>
      </View>

      {messages === null ? (
        <ActivityIndicator color={colors.accentStrong} style={styles.loading} />
      ) : messages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text variant="subhead" color={colors.textSecondary} align="center">
            Say salam to {name}. Messages are only between you two.
          </Text>
        </View>
      ) : (
        <FlatList
          data={[...messages].reverse()}
          inverted
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          ListFooterComponent={
            friend && friend.streak > 0 ? (
              <Animated.View entering={FadeInUp.duration(400)} style={styles.event}>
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
                  <Text variant="caption" color={colors.textSecondary} align="center" style={styles.timeSep}>
                    {formatChatTime(m.createdAt)}
                  </Text>
                ) : null}
                <PressableScale
                  onLongPress={() => onLongPress(m)}
                  pressedScale={0.98}
                  accessibilityHint={mine ? 'Long press to delete' : 'Long press to report'}
                  style={[styles.bubble, mine ? styles.mine : styles.theirs, m.pending && styles.pending]}>
                  <Text variant="callout" weight="400" color={mine ? '#FFFFFF' : colors.text}>
                    {m.body}
                  </Text>
                </PressableScale>
                {mine && lastMine?.id === m.id && m.readAt ? (
                  <Text variant="caption" color={colors.textSecondary} style={styles.seen}>
                    Seen
                  </Text>
                ) : null}
              </Animated.View>
            );
          }}
        />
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
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path d="M12 19V5M6 11l6-6 6 6" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </PressableScale>
      </View>
      {emoji.open ? (
        <View style={{ paddingBottom: insets.bottom }}>
          <EmojiPanel onPick={(e) => setDraft((d) => d + e)} />
        </View>
      ) : null}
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
  loading: { marginTop: space.xxxl },
  list: {
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    gap: 4,
    flexGrow: 1,
  },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: space.xxl },
  timeSep: { marginVertical: space.sm },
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
