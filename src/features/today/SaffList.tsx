import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useToast } from '@/components/Toast';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSaff, type SaffFriend } from '@/features/friends/SaffProvider';
import { PRAYER_LABEL, type PrayerWindow } from '@/features/prayer/times';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { NudgeSheet } from '@/features/today/NudgeSheet';
import { useScreenNow } from '@/features/prayer/usePrayerDay';
import { useReveal } from '@/hooks/useReveal';
import { formatClockFull } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';

/** You can nudge the same friend again after this long. Matches the server's check. */
const NUDGE_COOLDOWN_MS = 5 * 60 * 1000;
/** When I last nudged each friend; kept across screens for this app session. */
const lastNudged: Record<string, number> = {};

export function SaffList({ friends, open, loading = false }: { friends: SaffFriend[]; open: PrayerWindow | null; loading?: boolean }) {
  const toast = useToast();
  const { nudge, undoNudge } = useSaff();
  const [nudged, setNudged] = useState<Record<string, number>>(() => ({ ...lastNudged }));
  const [nudgeFor, setNudgeFor] = useState<SaffFriend | null>(null);
  const now = useScreenNow(15000);

  const mark = (id: string, at: number | null) => {
    if (at === null) delete lastNudged[id];
    else lastNudged[id] = at;
    setNudged({ ...lastNudged });
  };

  const sendNudge = async (f: SaffFriend, message: string) => {
    if (!open) return;
    setNudgeFor(null);
    mark(f.id, Date.now());
    try {
      await nudge(f.id, open.name, open.start, message);
      toast.show({
        message: `Nudge sent to ${f.name}`,
        onUndo: () => {
          mark(f.id, null);
          undoNudge(f.id, open.name, open.start).catch(() => {});
        },
      });
    } catch (e) {
      const cooldown = e instanceof Error && e.message.startsWith('You can nudge again');
      if (!cooldown) mark(f.id, null);
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t send the nudge', tone: cooldown ? 'info' : 'error' });
    }
  };

  // After the placeholder rows, the real list fades in rather than snapping in.
  const reveal = useReveal(!(friends.length === 0 && loading));
  if (friends.length === 0 && loading) return <SaffSkeleton />;
  if (friends.length === 0) return <EmptySaff />;

  const sentCount = open ? friends.filter((f) => f.sent[open.name]).length : 0;

  return (
    <Animated.View style={[styles.section, reveal]}>
      <View style={styles.sectionHeader}>
        <Text variant="subhead" weight="700">
          Your saff
        </Text>
      </View>
      {open ? (
        <Text variant="footnote" color={colors.textSecondary} style={styles.progress}>
          {sentCount} of {friends.length} prayed {PRAYER_LABEL[open.name]}
        </Text>
      ) : null}
      <Card style={styles.list}>
        {friends.map((f, i) => {
          const sentAt = open ? f.sent[open.name] : undefined;
          // Friends on an excused pause show a neutral "paused" and can't be nudged; never the reason.
          const waiting = open !== null && !sentAt && !f.paused;
          const since = nudged[f.id] ? now.getTime() - nudged[f.id] : Infinity;
          const isNudged = since < NUDGE_COOLDOWN_MS;
          const minsLeft = Math.max(1, Math.ceil((NUDGE_COOLDOWN_MS - since) / 60000));
          // Prayers they made up today (qada) are said honestly, after today's status.
          const madeNote = f.madeUp?.length ? ` · made up ${f.madeUp.map((p) => PRAYER_LABEL[p]).join(', ')}` : '';
          const status =
            f.paused && !sentAt
              ? '⏸ Paused today'
              : !open
                ? (f.city ?? 'In your saff')
                : sentAt
                  ? `Prayed · ${formatClockFull(sentAt)}`
                  : isNudged
                    ? `Nudged · again in ${minsLeft} min`
                    : 'Not prayed yet';
          const statusLine = f.paused && !sentAt ? status : `${status}${madeNote}`;
          return (
            <View key={f.id} style={styles.row}>
              <View style={[styles.avatarRing, waiting ? styles.ringWaiting : styles.ringSent]}>
                <UserAvatar userId={f.id} name={f.name} size={36} />
              </View>
              <View style={styles.meta}>
                <Text variant="body" weight="500" numberOfLines={1}>
                  {f.name}
                </Text>
                <Text variant="footnote" color={colors.textSecondary} numberOfLines={1}>
                  {statusLine}
                </Text>
              </View>
              {waiting && !isNudged ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Nudge ${f.name}`}
                  hitSlop={6}
                  onPress={() => setNudgeFor(f)}
                  style={styles.nudge}>
                  <Text variant="subhead" weight="700" color="#8A5A00">
                    Nudge
                  </Text>
                </PressableScale>
              ) : null}
              <View style={styles.streak} accessible accessibilityLabel={`${f.streak} day streak together`}>
                <Icon name="flame" size={15} color={f.streak > 0 && !waiting ? colors.flame : colors.flameOff} />
                <Text variant="body" weight="500" tabular>
                  {f.streak}
                </Text>
              </View>
              {i < friends.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          );
        })}
      </Card>
      <View style={styles.invite}>
        <Noor pose="wave" height={62} still />
        <View style={styles.meta}>
          <Text style={styles.inviteTitle} weight="800" color="#14323B">
            Pray with one more friend
          </Text>
          <Text variant="footnote" color={colors.textSecondary} numberOfLines={1}>
            Streaks grow when you both pray
          </Text>
        </View>
        <ClayButton small title="Add" accessibilityLabel="Add a friend" onPress={() => router.push('/add-friend')} />
      </View>
      <NudgeSheet friend={nudgeFor} open={open} now={new Date()} onClose={() => setNudgeFor(null)} onSend={(m) => nudgeFor && sendNudge(nudgeFor, m)} />
    </Animated.View>
  );
}

/** While the saff loads: quiet placeholder rows, never the "empty" card. */
function SaffSkeleton() {
  return (
    <View style={styles.section} accessibilityLabel="Loading your saff">
      <View style={styles.sectionHeader}>
        <Text variant="subhead" weight="600">
          Your saff
        </Text>
      </View>
      <Card style={styles.list}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.row}>
            <View style={[styles.avatarRing, styles.skelAvatar]} />
            <View style={styles.meta}>
              <View style={[styles.skelLine, { width: '45%' }]} />
              <View style={[styles.skelLine, { width: '30%', height: 10 }]} />
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

/** First-run state: a saff is a prayer row, so show yours with you on it and the spots beside you open. */
function EmptySaff() {
  return (
    <Card style={styles.empty}>
      <View style={styles.row3} accessible accessibilityLabel="Your prayer row: you, and two open spots for friends">
        <OpenSpot />
        <MySpot />
        <OpenSpot />
      </View>
      <View style={styles.emptyCopy}>
        <Text style={styles.emptyTitle} weight="800" color="#14323B" align="center">
          Your saff is empty
        </Text>
        <Text variant="subhead" color={colors.textSecondary} align="center">
          Add a friend to start a streak together. Every day you both pray all five, your shared garden grows.
        </Text>
      </View>
      <ClayButton title="Add a friend" onPress={() => router.push('/add-friend')} />
    </Card>
  );
}

const MAT = 'M4 46 V16 C4 7 12 2 20 0 C28 2 36 7 36 16 V46 Z';
const MAT_TRIM = 'M10 40 V18 C10 12 15 8 20 6.5 C25 8 30 12 30 18 V40 Z';

function MySpot() {
  const { session } = useAuth();
  return (
    <View style={styles.spot}>
      <UserAvatar userId={session?.user.id} name="You" size={46} style={styles.spotAvatar} />
      <Svg width={60} height={70} viewBox="0 0 40 46">
        <Defs>
          <LinearGradient id="myMat" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2FA56C" />
            <Stop offset="1" stopColor="#1F8A59" />
          </LinearGradient>
        </Defs>
        <Path d={MAT} fill="url(#myMat)" />
        <Path d={MAT_TRIM} fill="none" stroke="#F3C64C" strokeWidth={1.8} />
      </Svg>
      <Text style={styles.spotName} weight="700" color="#14323B">
        You
      </Text>
    </View>
  );
}

function OpenSpot() {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Add a friend"
      onPress={() => router.push('/add-friend')}
      style={[styles.spot, styles.spotSide]}>
      <View style={styles.plus}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M12 5v14M5 12h14" stroke="#1F8A59" strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </View>
      <Svg width={50} height={58} viewBox="0 0 40 46">
        <Path d={MAT} fill="#F6F3EC" stroke="#D9D2C2" strokeWidth={1.6} strokeDasharray="4 3" />
      </Svg>
      <Text style={styles.spotName} weight="700" color={colors.textSecondary}>
        Friend
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.xs },
  progress: { paddingHorizontal: space.lg, marginTop: -4 },
  list: { overflow: 'hidden' },
  row: { height: 68, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 14, paddingRight: space.md },
  avatarRing: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ringSent: { borderColor: colors.accent },
  ringWaiting: { borderColor: '#D9D9D4', borderStyle: 'dashed' },
  meta: { flex: 1, minWidth: 0, gap: 1 },
  nudge: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: '#FFE9A8',
    borderWidth: 1,
    borderColor: '#F3D27A',
    justifyContent: 'center',
  },
  nudged: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 3, minWidth: 34, justifyContent: 'flex-end' },
  divider: { position: 'absolute', left: 72, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.12)' },
  skelAvatar: { borderWidth: 0, backgroundColor: '#EEEEEB' },
  skelLine: { height: 13, borderRadius: 6, backgroundColor: '#EEEEEB', marginVertical: 3 },
  empty: { padding: space.xxl, alignItems: 'center', gap: space.lg },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 14px rgba(30,60,30,0.06)',
  },
  inviteTitle: { fontSize: 15.5, lineHeight: 20 },
  emptyCopy: { gap: space.sm, maxWidth: 300 },
  row3: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginTop: -4 },
  spot: { alignItems: 'center' },
  spotSide: { marginBottom: 0 },
  spotAvatar: { marginBottom: -20, zIndex: 1, borderWidth: 3, borderColor: '#FFFFFF' },
  plus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginBottom: -16,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F3EA',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  spotName: { fontSize: 13.5, lineHeight: 18, marginTop: 4 },
  emptyTitle: { fontSize: 21, lineHeight: 26, letterSpacing: -0.3 },
  emptyBtn: { alignSelf: 'stretch' },
});
