import { Image } from 'expo-image';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { formatChatTime } from '@/features/chat/chat';
import { ClayGarden } from '@/features/gardens/ClayGarden';
import { stageFor } from '@/features/gardens/stages';
import { PRAYERS, PRAYER_LABEL, type PrayerWindow, type SkyPeriod } from '@/features/prayer/times';
import { useReveal } from '@/hooks/useReveal';
import { formatClockFull } from '@/lib/format';

import type { GroupMember } from './groups';

export type GroupSummary = { id: string; name: string; members: number; streak: number; doneToday: number; isAdmin: boolean; inviteCode: string };
export type LastMessage = { senderName: string; body: string; at: Date } | null;

const FLAME = require('@/assets/images/clay/icon-flame.png');
const BG = '#F6F7F3';
const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const HERO_H = 300;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const first = (name: string) => name.replace(/^@/, '').split(' ')[0];
const listNames = (names: string[]) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/**
 * A group, top to bottom: the shared garden as the big picture, who has prayed the current prayer
 * (standing on prayer mats in a row like a real saff, no ranking), the chat, the members, the code.
 */
export function GroupView({
  group,
  members,
  me,
  open,
  next,
  lastMessage,
  nudging,
  onBack,
  onMenu,
  onNudgeRest,
  onOpenChat,
  onAddPeople,
  onInvite,
  onPickMember,
}: {
  group: GroupSummary | null;
  members: GroupMember[] | null;
  me: string | null;
  open: PrayerWindow | null;
  next: PrayerWindow | null;
  sky: SkyPeriod;
  lastMessage: LastMessage;
  nudging: boolean;
  onBack: () => void;
  onMenu: () => void;
  onNudgeRest: (ids: string[]) => void;
  onOpenChat: () => void;
  onAddPeople: () => void;
  onInvite: () => void;
  onPickMember: (m: GroupMember) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const list = members ?? [];
  const isAdmin = group?.isAdmin ?? false;
  const heroH = HERO_H + insets.top;
  const growth = stageFor(group?.streak ?? 0);

  // The current prayer: who has prayed it, and who could use a gentle nudge.
  const prayed = open ? list.filter((m) => m.sent.includes(open.name)) : [];
  const waiting = open ? list.filter((m) => !m.sent.includes(open.name) && !m.paused && m.id !== me) : [];
  const counted = list.filter((m) => !m.paused).length;
  // Up to six fit side by side across the card; more than that scroll sideways.
  const inner = width - 16 * 2 - 14 * 2;
  const spotW = list.length > 0 && list.length <= 6 ? Math.min(64, Math.floor((inner - (list.length - 1) * 4) / list.length)) : 56;
  // Everything under the garden waits for the people, then fades in as one, so nothing pops in.
  const reveal = useReveal(members !== null && group !== null);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
      {/* The shared garden, edge to edge. */}
      <View style={[styles.hero, { height: heroH }]}>
        {group ? <ClayGarden days={group.streak} width={width} height={heroH} chips={false} /> : null}
        <View style={[styles.heroBar, { top: insets.top + 8 }]}>
          <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.round}>
            <View style={styles.flip}>
              <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
            </View>
          </PressableScale>
          {group ? (
            <View style={styles.dayChip} pointerEvents="none">
              <Image source={FLAME} style={styles.dayFlame} contentFit="contain" />
              <Text style={styles.dayText} weight="800" color={INK}>
                Day {group.streak} · {growth.stage.name}
              </Text>
            </View>
          ) : null}
          <PressableScale accessibilityRole="button" accessibilityLabel="Group options" onPress={onMenu} style={styles.round} disabled={!group}>
            <View style={styles.more}>
              <View style={styles.moreDot} />
              <View style={styles.moreDot} />
              <View style={styles.moreDot} />
            </View>
          </PressableScale>
        </View>
      </View>

      <View style={styles.title}>
        <Text style={styles.h1} weight="800" color={INK} accessibilityRole="header" numberOfLines={2}>
          {group?.name ?? ' '}
        </Text>
        <Text style={styles.lede} weight="600" color={SUB}>
          {group ? `${plural(group.members, 'member', 'members')} · grows on days everyone prays all five` : ' '}
        </Text>
        {group && growth.next ? (
          <View style={styles.prog}>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(4, growth.progress * 100)}%` }]} />
            </View>
            <Text style={styles.progText} weight="700" color={SUB}>
              {plural(growth.daysToNext, 'day', 'days')} to {growth.next.name}
            </Text>
          </View>
        ) : null}
      </View>

      <Animated.View style={[styles.body, reveal]}>
        {/* The saff: everyone side by side; a mat turns gold when that person has prayed. */}
        <View style={[styles.card, styles.saff]}>
          <View style={styles.saffHead}>
            <Text style={styles.cardTitle} weight="800" color={INK}>
              {open ? `${PRAYER_LABEL[open.name]} · ${prayed.length} of ${counted} prayed` : next ? `Next: ${PRAYER_LABEL[next.name]}` : 'Today'}
            </Text>
            <Text style={styles.saffWhen} weight="700" color={GREEN}>
              {open ? `until ${formatClockFull(open.end)}` : next ? `at ${formatClockFull(next.start)}` : ''}
            </Text>
          </View>
          <ScrollView
            horizontal
            scrollEnabled={list.length > 6}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.row, list.length <= 6 && styles.rowFit]}>
            {list.map((m) => (
              <SaffSpot key={m.id} width={spotW} member={m} me={m.id === me} prayedNow={!!open && m.sent.includes(open.name)} active={!!open} />
            ))}
          </ScrollView>
          {open ? (
            waiting.length > 0 ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Nudge ${waiting.length} who haven't prayed ${PRAYER_LABEL[open.name]} yet`}
                disabled={nudging}
                haptic="light"
                onPress={() => onNudgeRest(waiting.map((m) => m.id))}
                style={styles.nudge}>
                {nudging ? (
                  <ActivityIndicator color="#6B4A00" />
                ) : (
                  <>
                    <Icon name="bell" size={18} strokeWidth={2.2} color="#6B4A00" />
                    <Text style={styles.nudgeText} weight="800" color="#6B4A00" numberOfLines={1}>
                      {waiting.length <= 2 ? `Nudge ${listNames(waiting.map((m) => first(m.name)))}` : `Nudge the rest · ${waiting.length}`}
                    </Text>
                  </>
                )}
              </PressableScale>
            ) : list.length > 1 ? (
              <Animated.View entering={FadeIn.duration(300)} style={styles.allDone}>
                <Icon name="check" size={16} strokeWidth={2.8} color={GREEN} />
                <Text style={styles.allDoneText} weight="700" color={GREEN}>
                  Everyone has prayed {PRAYER_LABEL[open.name]}. MashaAllah!
                </Text>
              </Animated.View>
            ) : null
          ) : null}
        </View>

        {/* The latest message, one tap into the chat. */}
        <PressableScale accessibilityRole="button" accessibilityLabel="Open group chat" onPress={onOpenChat} pressedScale={0.98} style={[styles.card, styles.chat]}>
          <View style={styles.chatIcon}>
            <Icon name="chat" size={22} color={GREEN} />
          </View>
          <View style={styles.flex1}>
            <View style={styles.chatHead}>
              <Text style={styles.cardTitle} weight="800" color={INK}>
                Group chat
              </Text>
              {lastMessage ? (
                <Text style={styles.chatTime} weight="700" color={SUB}>
                  {formatChatTime(lastMessage.at)}
                </Text>
              ) : null}
            </View>
            <Text style={styles.chatLine} weight="600" color={SUB} numberOfLines={1}>
              {lastMessage ? `${first(lastMessage.senderName)}: ${lastMessage.body}` : 'Say salam to the group'}
            </Text>
          </View>
          <Icon name="chevron" size={16} strokeWidth={2.4} color="#B8C2BC" />
        </PressableScale>

        <View>
          <View style={styles.labelRow}>
            <Text style={styles.label} weight="800" color={SUB}>
              MEMBERS
            </Text>
            <Text style={styles.labelNote} weight="800" color={GREEN}>
              {group ? `${group.doneToday} prayed all five today` : ''}
            </Text>
          </View>
          <View style={[styles.card, styles.list]}>
            {isAdmin ? (
              <PressableScale accessibilityRole="button" onPress={onAddPeople} pressedScale={0.98} style={styles.member}>
                <View style={styles.addCircle}>
                  <Svg width={20} height={20} viewBox="0 0 24 24">
                    <Path d="M12 5v14M5 12h14" stroke={GREEN} strokeWidth={2.6} strokeLinecap="round" />
                  </Svg>
                </View>
                <Text style={styles.memberName} weight="800" color={GREEN}>
                  Add people
                </Text>
              </PressableScale>
            ) : null}
            {list.map((m, i) => {
              const manageable = isAdmin && m.id !== me;
              return (
                <PressableScale
                  key={m.id}
                  accessibilityRole={manageable ? 'button' : undefined}
                  disabled={!manageable}
                  pressedScale={0.98}
                  onPress={() => onPickMember(m)}
                  style={[styles.member, (i > 0 || isAdmin) && styles.line]}>
                  <UserAvatar userId={m.id} name={m.name} size={40} />
                  <View style={[styles.flex1, styles.nameRow]}>
                    <Text style={[styles.memberName, styles.shrink]} weight="700" color={INK} numberOfLines={1}>
                      {m.id === me ? `${m.name} (you)` : m.name}
                    </Text>
                    {m.isAdmin ? (
                      <View style={styles.adminPill}>
                        <Text style={styles.adminText} weight="800" color="#14693F">
                          Admin
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.wins} accessibilityLabel={m.paused ? 'Paused today' : `${m.sent.length} of 5 prayers today`}>
                    {m.paused ? (
                      <Text style={styles.paused} weight="700" color={SUB}>
                        Paused
                      </Text>
                    ) : (
                      PRAYERS.map((p) => <View key={p} style={[styles.win, m.sent.includes(p) && styles.winOn]} />)
                    )}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {group ? (
          <View style={styles.code}>
            <View style={styles.flex1}>
              <Text style={styles.codeTitle} weight="800" color={INK}>
                Invite with the code
              </Text>
              <Text style={styles.codeText} weight="800" color="#7A5A12" selectable>
                {group.inviteCode}
              </Text>
            </View>
            <PressableScale accessibilityRole="button" accessibilityLabel="Share the group invite" onPress={onInvite} style={styles.share}>
              <Text style={styles.shareText} weight="800" color="#FFFFFF">
                Share
              </Text>
            </PressableScale>
          </View>
        ) : null}
      </Animated.View>
    </ScrollView>
  );
}

/** One person in the saff: their avatar standing on a prayer mat that turns gold once they've prayed. */
function SaffSpot({ width, member, me, prayedNow, active }: { width: number; member: GroupMember; me: boolean; prayedNow: boolean; active: boolean }) {
  const lit = prayedNow;
  const id = lit ? 'matLit' : member.paused ? 'matPaused' : 'matWait';
  const [top, bottom, trim] = lit ? ['#FBDB7A', '#EDB53A', '#FFF3C8'] : member.paused ? ['#EEEAF5', '#E1DBEC', '#D3CBE3'] : ['#F4EEE2', '#E9E1D2', '#DDD3C1'];
  return (
    <View style={[styles.spot, { width }]} accessibilityLabel={`${member.name}: ${member.paused ? 'paused' : lit ? 'prayed' : active ? 'not yet' : ''}`}>
      <View style={styles.spotFace}>
        <UserAvatar userId={member.id} name={member.name} size={44} style={styles.spotAvatar} />
        {lit ? (
          <Animated.View entering={ZoomIn.duration(260)} style={styles.badge}>
            <Icon name="check" size={10} strokeWidth={3.4} color="#FFFFFF" />
          </Animated.View>
        ) : null}
      </View>
      <Svg width={50} height={58} viewBox="0 0 40 46">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Path d="M4 46 V16 C4 7 12 2 20 0 C28 2 36 7 36 16 V46 Z" fill={`url(#${id})`} />
        <Path d="M10 40 V18 C10 12 15 8 20 6.5 C25 8 30 12 30 18 V40 Z" fill="none" stroke={trim} strokeWidth={1.8} />
      </Svg>
      <Text style={[styles.spotName, { maxWidth: width }]} weight="700" color={lit || me ? INK : SUB} numberOfLines={1}>
        {me ? 'You' : first(member.name)}
      </Text>
    </View>
  );
}

const card = {
  backgroundColor: '#FFFFFF',
  borderRadius: 26,
  borderCurve: 'continuous' as const,
  boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)',
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  hero: { borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', backgroundColor: '#DDEFD8' },
  heroBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(20,40,30,0.12)',
  },
  flip: { transform: [{ rotate: '180deg' }] },
  more: { flexDirection: 'row', gap: 3.5 },
  moreDot: { width: 4.5, height: 4.5, borderRadius: 2.25, backgroundColor: INK },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 10,
    paddingRight: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(20,40,30,0.1)',
  },
  dayFlame: { width: 16, height: 19 },
  dayText: { fontSize: 14, lineHeight: 19 },
  title: { paddingHorizontal: 22, paddingTop: 16, gap: 2 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  lede: { fontSize: 15, lineHeight: 20 },
  prog: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  bar: { flex: 1, height: 10, borderRadius: 9, backgroundColor: '#E3E9DE', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 9, backgroundColor: GREEN },
  progText: { fontSize: 13, lineHeight: 18 },
  body: { gap: 14, paddingHorizontal: 16, paddingTop: 18 },
  card,
  saff: { paddingHorizontal: 14, paddingTop: 18, paddingBottom: 16, gap: 14 },
  saffHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginHorizontal: 6 },
  cardTitle: { fontSize: 17, lineHeight: 22 },
  saffWhen: { fontSize: 13.5, lineHeight: 18 },
  row: { gap: 4 },
  rowFit: { flexGrow: 1, justifyContent: 'space-between' },
  spot: { alignItems: 'center' },
  spotFace: { zIndex: 2, marginBottom: -14 },
  spotAvatar: { borderWidth: 3, borderColor: '#FFFFFF' },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: GREEN,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotName: { fontSize: 13, lineHeight: 17, marginTop: 5 },
  nudge: {
    height: 50,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: '#FCD98A',
    boxShadow: '0 4px 0 #E5BD5C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 4,
    paddingHorizontal: 16,
  },
  nudgeText: { fontSize: 16, lineHeight: 21, flexShrink: 1 },
  allDone: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  allDoneText: { fontSize: 15, lineHeight: 20 },
  chat: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  chatIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' },
  chatHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  chatTime: { fontSize: 12.5, lineHeight: 17 },
  chatLine: { fontSize: 14, lineHeight: 19 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginHorizontal: 8, marginTop: 8, marginBottom: 8 },
  label: { fontSize: 12.5, lineHeight: 16, letterSpacing: 0.8 },
  labelNote: { fontSize: 13.5, lineHeight: 18 },
  list: { overflow: 'hidden' },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: 16, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: '#EEF1EA' },
  addCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' },
  memberName: { fontSize: 16, lineHeight: 21 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  adminPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: '#E6F3EA' },
  adminText: { fontSize: 11.5, lineHeight: 15 },
  flex1: { flex: 1, minWidth: 0 },
  wins: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  win: { width: 9, height: 12, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: '#F1E6D3' },
  winOn: { backgroundColor: '#F3C64C' },
  paused: { fontSize: 12.5, lineHeight: 17 },
  code: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 26, borderCurve: 'continuous', backgroundColor: '#FFF8EA' },
  codeTitle: { fontSize: 15.5, lineHeight: 20 },
  codeText: { fontSize: 20, lineHeight: 26, letterSpacing: 3 },
  share: { backgroundColor: GREEN, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 9, boxShadow: '0 3px 0 #14693F' },
  shareText: { fontSize: 15, lineHeight: 20 },
});
