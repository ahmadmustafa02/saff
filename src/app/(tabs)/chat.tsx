import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { formatChatTime, useChatList } from '@/features/chat/chat';
import { useSaff } from '@/features/friends/SaffProvider';
import { useGroups } from '@/features/groups/groups';
import { useTourScroll, useTourTarget } from '@/features/tour/AppTour';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { colors, space } from '@/theme/tokens';

const LANTERN = require('@/assets/images/clay/noor-idle.png');
const FLAME = require('@/assets/images/clay/icon-flame.png');

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';

/** Conversations with your saff and your groups. Friends only. */
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { contentBottom } = useFloatingInsets();
  const { session } = useAuth();
  const chats = useChatList(session?.user.id ?? null);
  const { groups } = useGroups(session?.user.id ?? null);
  const { friends } = useSaff();
  const scroll = useTourScroll('chat');
  const target = useTourTarget('groups');
  const streakOf = new Map(friends.map((f) => [f.id, f.streak]));
  const unread = (chats ?? []).reduce((n, c) => n + c.unread, 0);
  const groupList = groups ?? [];
  // Nothing pops in: placeholders hold the space while the lists load, then the real ones fade in.
  // Coming back with the lists already known shows them at once.
  const loaded = chats !== null && groups !== null;
  const [startedLoaded] = useState(loaded);
  const fade = useSharedValue(startedLoaded ? 1 : 0);
  useEffect(() => {
    if (loaded) fade.set(withTiming(1, { duration: 320, easing: Easing.out(Easing.quad) }));
  }, [loaded, fade]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: 8 * (1 - fade.get()) }] }));

  const invite = (
    <View style={styles.invite}>
      <View style={styles.inviteTop}>
        <View style={styles.noorStage}>
          <View style={styles.noorGlow} />
          <Noor pose="wave" height={96} />
        </View>
        <View style={styles.meta}>
          <Text style={styles.inviteTitle} weight="800" color={INK}>
            {chats && chats.length > 0 ? 'Grow your saff' : 'No one to chat with yet'}
          </Text>
          <Text style={styles.preview} weight="500" color={SUB}>
            {chats && chats.length > 0
              ? 'Invite a friend. Streaks only grow when you both pray.'
              : 'Chat is just for your saff. Add a friend and you can message each other here.'}
          </Text>
        </View>
      </View>
      <ClayButton title="Add a friend" accessibilityLabel="Add a friend to your saff" onPress={() => router.push('/add-friend')} />
    </View>
  );

  return (
    <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: contentBottom }]}>
      <View style={styles.header}>
        <Text style={styles.h1} weight="800" color={INK} accessibilityRole="header">
          Chat
        </Text>
        <Text style={styles.lede} weight="500" color={SUB}>
          {unread > 0 ? `${unread} new ${unread === 1 ? 'message' : 'messages'} from your saff` : 'Keep each other going, one salam at a time'}
        </Text>
      </View>

      {!loaded ? <ChatSkeleton /> : null}
      {loaded ? (
        <Animated.View style={[styles.body, fadeStyle]}>
          {/* The tour's "Chat and groups" tip spotlights your chats and groups together. */}
          <View {...target} style={styles.body}>
            {chats.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.label} weight="800" color={SUB}>
                  YOUR SAFF
                </Text>
                <View style={styles.card}>
                  {chats.map((c, i) => {
                    const streak = streakOf.get(c.friendId) ?? 0;
                    return (
                      <PressableScale
                        key={c.friendId}
                        accessibilityRole="button"
                        accessibilityLabel={`Chat with ${c.name}${c.unread ? `, ${c.unread} unread` : ''}`}
                        pressedScale={0.98}
                        onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.friendId, name: c.name } })}
                        style={[styles.row, i > 0 && styles.rowLine]}>
                        <View style={[styles.avatarRing, c.unread > 0 && styles.avatarRingOn]}>
                          <UserAvatar userId={c.friendId} name={c.name} size={50} />
                        </View>
                        <View style={styles.meta}>
                          <View style={styles.nameRow}>
                            <Text style={styles.name} weight="800" color={INK} numberOfLines={1}>
                              {c.name}
                            </Text>
                            {streak > 0 ? (
                              <View style={styles.streak}>
                                <Image source={FLAME} style={styles.flame} contentFit="contain" />
                                <Text style={styles.streakText} weight="800" color="#8A5A00" tabular>
                                  {streak}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.preview} weight={c.unread ? '700' : '500'} color={c.unread ? INK : SUB} numberOfLines={1}>
                            {c.lastBody ? `${c.lastFromMe ? 'You: ' : ''}${c.lastBody}` : 'Say salam 👋'}
                          </Text>
                        </View>
                        {c.unread ? (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText} weight="800" color="#FFFFFF" tabular>
                              {c.unread}
                            </Text>
                          </View>
                        ) : c.lastAt ? (
                          <Text style={styles.time} weight="600" color={SUB}>
                            {formatChatTime(c.lastAt)}
                          </Text>
                        ) : (
                          <Icon name="chevron" size={16} strokeWidth={2.4} color="#B8C2BC" />
                        )}
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={styles.label} weight="800" color={SUB}>
                GROUPS
              </Text>
              <View style={styles.card}>
                {/* Start or join first, as two quiet rows; your groups follow underneath. */}
                <GroupActions />
                {groupList.map((g) => (
                  <PressableScale
                    key={g.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${g.name}, ${g.members} ${g.members === 1 ? 'member' : 'members'}, ${g.doneToday} prayed all five today`}
                    pressedScale={0.98}
                    onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })}
                    style={[styles.row, styles.rowLine]}>
                    <View style={styles.groupFace}>
                      <Image source={LANTERN} style={styles.groupLantern} contentFit="contain" />
                    </View>
                    <View style={styles.meta}>
                      <Text style={styles.name} weight="800" color={INK} numberOfLines={1}>
                        {g.name}
                      </Text>
                      <Text style={styles.preview} weight="500" color={SUB} numberOfLines={1}>
                        {g.members} {g.members === 1 ? 'member' : 'members'} · {g.doneToday} prayed all five{g.isAdmin ? ' · Admin' : ''}
                      </Text>
                    </View>
                    <Icon name="chevron" size={16} strokeWidth={2.4} color="#B8C2BC" />
                  </PressableScale>
                ))}
                {groupList.length === 0 ? (
                  <View style={[styles.groupEmpty, styles.rowLine]}>
                    <View style={styles.groupFace}>
                      <Image source={LANTERN} style={styles.groupLantern} contentFit="contain" />
                    </View>
                    <View style={styles.meta}>
                      <Text style={styles.name} weight="800" color={INK}>
                        Pray as a group
                      </Text>
                      <Text style={styles.preview} weight="500" color={SUB}>
                        Family, roommates, your masjid friends.
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>

            {chats.length === 0 ? invite : null}
          </View>
          {chats.length > 0 ? invite : null}
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

/** The shape of the Chat list while it loads: same sections, soft grey rows. */
function ChatSkeleton() {
  return (
    <View style={styles.body} accessibilityLabel="Loading chats">
      <View style={styles.section}>
        <View style={[styles.skelLine, styles.skelLabel]} />
        <View style={styles.card}>
          {[0, 1].map((i) => (
            <View key={i} style={[styles.row, i > 0 && styles.rowLine]}>
              <View style={styles.skelAvatar} />
              <View style={styles.meta}>
                <View style={[styles.skelLine, { width: '40%' }]} />
                <View style={[styles.skelLine, { width: '62%', height: 10 }]} />
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <View style={[styles.skelLine, styles.skelLabel]} />
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.skelAvatar} />
            <View style={styles.meta}>
              <View style={[styles.skelLine, { width: '35%' }]} />
              <View style={[styles.skelLine, { width: '55%', height: 10 }]} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function GroupActions() {
  return (
    <View>
      <ActionRow label="Start a new group" onPress={() => router.push('/group/new')}>
        <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24">
          <Path d="M12 5v14M5 12h14" stroke={GREEN} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      </ActionRow>
      <ActionRow label="Join with a code" line onPress={() => router.push('/group/join')}>
        <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth={2.2} strokeLinecap="round">
          <Circle cx={8} cy={12} r={4} />
          <Path d="M12 12h9M18 12v3M21 12v2" />
        </Svg>
      </ActionRow>
    </View>
  );
}

function ActionRow({ label, line, onPress, children }: { label: string; line?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      pressedScale={0.98}
      onPress={onPress}
      style={[styles.actionRow, line && styles.rowLine]}>
      <View style={styles.actionIcon}>{children}</View>
      <Text style={styles.actionText} weight="800" color={GREEN}>
        {label}
      </Text>
      <Icon name="chevron" size={16} strokeWidth={2.4} color="#B8C2BC" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: 20 },
  header: { paddingHorizontal: space.xs, gap: 2 },
  h1: { fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  lede: { fontSize: 15, lineHeight: 20 },
  body: { gap: 20 },
  skelAvatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#EEF1EA' },
  skelLine: { height: 13, borderRadius: 7, backgroundColor: '#EEF1EA', marginVertical: 3 },
  skelLabel: { width: 70, height: 11, marginLeft: space.sm },
  section: { gap: 8 },
  label: { fontSize: 12.5, lineHeight: 16, letterSpacing: 0.8, paddingHorizontal: space.sm },
  card: { backgroundColor: '#FFFFFF', borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden', boxShadow: '0 6px 18px rgba(30,60,30,0.07)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowLine: { borderTopWidth: 1, borderTopColor: '#EEF1EA' },
  avatarRing: { padding: 2, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  avatarRingOn: { borderColor: GREEN },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2, flexShrink: 1 },
  preview: { fontSize: 14, lineHeight: 19 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 4, paddingRight: 7, height: 22, borderRadius: 11, backgroundColor: '#FFF3D6' },
  flame: { width: 14, height: 16 },
  streakText: { fontSize: 12.5, lineHeight: 16 },
  time: { fontSize: 12.5, lineHeight: 16 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 12.5, lineHeight: 16 },
  groupFace: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  groupLantern: { width: 30, height: 50, marginBottom: -7 },
  groupEmpty: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 11 },
  actionIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' },
  actionText: { flex: 1, fontSize: 16, lineHeight: 21 },
  invite: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderCurve: 'continuous',
    padding: 16,
    paddingBottom: 21,
    gap: 14,
    boxShadow: '0 6px 18px rgba(30,60,30,0.07)',
  },
  inviteTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  noorStage: { width: 84, height: 104, alignItems: 'center', justifyContent: 'flex-end' },
  noorGlow: { position: 'absolute', bottom: 0, width: 84, height: 84, borderRadius: 42, backgroundColor: '#E3F4FD' },
  inviteTitle: { fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
});
