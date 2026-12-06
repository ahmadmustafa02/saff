import * as Sharing from 'expo-sharing';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Share, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BrassButton } from '@/components/clay/BrassButton';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { useSaff } from '@/features/friends/SaffProvider';
import { ClayGarden } from '@/features/gardens/ClayGarden';
import { GardenShareCard, type CardHandle } from '@/features/gardens/GardenShareCard';
import { StageStrip } from '@/features/gardens/StageStrip';
import { stageFor } from '@/features/gardens/stages';
import { PRAYER_LABEL, type PrayerName, type PrayerWindow } from '@/features/prayer/times';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { useSettings } from '@/features/settings/SettingsProvider';
import { NudgeSheet } from '@/features/today/NudgeSheet';
import { useToday } from '@/features/today/TodayProvider';
import { formatCountdown } from '@/lib/format';
import { colors, space } from '@/theme/tokens';

const FLAME = require('@/assets/images/clay/icon-flame.png');
const BELL = require('@/assets/images/clay/icon-bell.png');
const WINDOW = {
  done: require('@/assets/images/clay/window-done.png'),
  open: require('@/assets/images/clay/window-open.png'),
  later: require('@/assets/images/clay/window-later.png'),
  missed: require('@/assets/images/clay/window-missed.png'),
} as const;

export default function GardenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { friends, nudge, undoNudge } = useSaff();
  const { session, profile } = useAuth();
  const { settings } = useSettings();
  const { windows, open, now } = usePrayerDay();
  const { sent: mySent } = useToday();
  const toast = useToast();
  const garden = friends.find((f) => f.id === id);
  const card = useRef<CardHandle>(null);
  const [sharing, setSharing] = useState(false);
  const [nudging, setNudging] = useState(false);

  if (!garden) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text variant="headline">Garden not found</Text>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const s = stageFor(garden.streak);
  const name = garden.name;
  const myName = profile?.display_name || settings.name || 'You';
  const mine = windows.filter((w) => mySent[w.name]).length;
  const theirs = windows.filter((w) => garden.sent[w.name]).length;
  const sceneH = 330 + insets.top;
  const canNudge = !!open && !garden.sent[open.name] && !garden.paused;

  const sendNudge = async (message: string) => {
    if (!open) return;
    setNudging(false);
    try {
      await nudge(garden.id, open.name, open.start, message);
      toast.show({ message: `Nudge sent to ${name}`, onUndo: () => undoNudge(garden.id, open.name, open.start).catch(() => {}) });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t send the nudge', tone: 'error' });
    }
  };

  const share = async () => {
    const text = `${name} and I have prayed all five, side by side, for ${garden.streak} days on Saff. Our garden is ${s.stage.name.toLowerCase()}.`;
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      Share.share({ message: text });
      return;
    }
    setSharing(true);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your garden' });
    } catch {
      Share.share({ message: text });
    }
    setSharing(false);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={styles.sceneWrap}>
          <ClayGarden days={garden.streak} width={width} height={sceneH} flowers={Math.min(mine, theirs)} chips={false} noorPose="wave" noorHeight={110} treeScale={1.2} />
          <View style={[styles.duo, { top: insets.top + 14 }]} pointerEvents="none">
            <View style={styles.duoFaces}>
              <UserAvatar userId={session?.user.id} name={myName} size={24} style={styles.duoFace} />
              <UserAvatar userId={garden.id} name={name} size={24} style={[styles.duoFace, styles.duoBack]} />
            </View>
            <Text variant="subhead" weight="700" numberOfLines={1}>{`You & ${name}`}</Text>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={[styles.back, { top: insets.top + 8 }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M15 5l-7 7 7 7" stroke={colors.text} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </PressableScale>
        </View>

        <Animated.View entering={ZoomIn.duration(520).delay(450)} style={styles.count}>
          <Image source={FLAME} style={styles.countFlame} contentFit="contain" />
          <Text style={styles.countNum} weight="700" tabular>
            {garden.streak}
          </Text>
          <Text variant="subhead" weight="600" color={colors.brassText}>
            {garden.streak === 1 ? 'day together' : 'days together'}
          </Text>
        </Animated.View>

        <View style={styles.body}>
          <SectionHead title="Today together" right={mine === theirs ? `${mine} of 5 each` : `You ${mine} · ${name} ${theirs}`} />
          <Animated.View entering={FadeInDown.duration(480).delay(120)}>
            <Card style={styles.today}>
              <PersonRow userId={session?.user.id} name="You" status={statusFor(mySent, open, mine)} sent={mySent} windows={windows} open={open} now={now} />
              <PersonRow userId={garden.id} name={name} status={garden.paused ? 'Taking a pause today' : statusFor(garden.sent, open, theirs)} sent={garden.sent} windows={windows} open={open} now={now} />
              <View style={styles.note}>
                <Text variant="footnote" weight="500" color="#14693F">
                  {garden.streak === 0 && garden.hadGarden
                    ? 'Resting in winter. Pray all five together today and spring comes back.'
                    : 'The tree grows on days you both pray all five.'}
                </Text>
              </View>
            </Card>
          </Animated.View>

          {canNudge && open ? (
            <Animated.View entering={FadeInDown.duration(480).delay(160)}>
              <BrassButton
                title={`Nudge ${name}`}
                subtitle={`${PRAYER_LABEL[open.name]} closes in ${formatCountdown(open.end.getTime() - now.getTime())}`}
                icon={BELL}
                onPress={() => setNudging(true)}
                style={styles.nudge}
              />
            </Animated.View>
          ) : null}

          <SectionHead title="Growing together" right={s.next ? `${s.daysToNext} ${s.daysToNext === 1 ? 'day' : 'days'} to ${s.next.name.toLowerCase()}` : 'Fully grown'} />
          <Animated.View entering={FadeInDown.duration(480).delay(200)}>
            <Card style={styles.grow}>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${Math.max(4, Math.round(s.progress * 100))}%` }]} />
              </View>
              <StageStrip current={s.index} />
            </Card>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(480).delay(240)}>
            <Card style={styles.quote}>
              <Text variant="callout" weight="500" style={styles.quoteText}>
                “…two people who love each other for the sake of Allah, meeting for it and parting for it.”
              </Text>
              <Text variant="caption" color={colors.textSecondary}>
                Sahih al-Bukhari 660 · among the seven shaded by Allah
              </Text>
            </Card>
          </Animated.View>

          <Button title="Share our garden" loading={sharing} onPress={share} style={styles.share} />
        </View>
      </ScrollView>

      <View style={styles.offscreen} pointerEvents="none" aria-hidden>
        <GardenShareCard ref={card} me={settings.name || 'Me'} friend={name} days={garden.streak} stageName={s.stage.name} stageIndex={s.index} />
      </View>

      <NudgeSheet friend={nudging ? garden : null} open={open} now={now} onClose={() => setNudging(false)} onSend={sendNudge} />
    </View>
  );
}

function statusFor(sent: Partial<Record<PrayerName, Date>>, open: PrayerWindow | null, count: number) {
  if (count === 5) return 'All five today';
  if (!open) return `${count} of 5 today`;
  return sent[open.name] ? `Prayed ${PRAYER_LABEL[open.name]}` : `${PRAYER_LABEL[open.name]} not yet`;
}

function SectionHead({ title, right }: { title: string; right: string }) {
  return (
    <View style={styles.sec}>
      <Text variant="headline" weight="600">
        {title}
      </Text>
      <Text variant="footnote" weight="400" color={colors.textSecondary}>
        {right}
      </Text>
    </View>
  );
}

function PersonRow({
  userId,
  name,
  status,
  sent,
  windows,
  open,
  now,
}: {
  userId: string | undefined;
  name: string;
  status: string;
  sent: Partial<Record<PrayerName, Date>>;
  windows: PrayerWindow[];
  open: PrayerWindow | null;
  now: Date;
}) {
  return (
    <View style={styles.person}>
      <UserAvatar userId={userId} name={name} size={38} />
      <View style={styles.flex1}>
        <Text variant="subhead" weight="600" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="caption" weight="400" color={colors.textSecondary} numberOfLines={1}>
          {status}
        </Text>
      </View>
      <View style={styles.mini} accessibilityLabel={`${windows.filter((w) => sent[w.name]).length} of 5 prayed`}>
        {windows.map((w) => {
          const st = sent[w.name] && w.start <= now ? 'done' : open && open.name === w.name ? 'open' : w.end < now ? 'missed' : 'later';
          return <Image key={w.name} source={WINDOW[st]} style={[styles.win, st === 'missed' && styles.winMissed]} contentFit="contain" />;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.lg },
  flex1: { flex: 1, minWidth: 0 },
  sceneWrap: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  back: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' },
  duo: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '62%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 14,
    boxShadow: '0 2px 8px rgba(20,40,30,0.12)',
  },
  duoFaces: { flexDirection: 'row' },
  duoFace: { borderWidth: 2, borderColor: '#FFFFFF' },
  duoBack: { marginLeft: -6 },
  count: {
    alignSelf: 'center',
    marginTop: -24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    paddingVertical: 7,
    paddingLeft: 12,
    paddingRight: 18,
    backgroundColor: '#FDF4E0',
    experimental_backgroundImage: 'linear-gradient(180deg, #FFF9EC, #FBEFD3)',
    boxShadow: 'inset 0 0 0 1.5px #EAD3A0, 0 4px 0 #E3C98E, 0 10px 20px rgba(120,90,30,0.14)',
  },
  countFlame: { width: 25, height: 30 },
  countNum: { fontSize: 26, lineHeight: 32, color: colors.brassInk },
  body: { paddingHorizontal: 18, paddingTop: 6 },
  sec: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 20, marginBottom: 8, marginHorizontal: 6 },
  today: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 26 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  mini: { flexDirection: 'row', gap: 5 },
  win: { width: 22, height: 28 },
  winMissed: { opacity: 0.5 },
  note: { backgroundColor: '#E6F3EA', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, marginTop: 6 },
  nudge: { marginTop: 12 },
  grow: { padding: 12, borderRadius: 26 },
  bar: { height: 10, borderRadius: 9, backgroundColor: '#E9EEE4', overflow: 'hidden', marginHorizontal: 4, marginTop: 2 },
  barFill: { height: '100%', borderRadius: 9, backgroundColor: '#2A9D69', experimental_backgroundImage: 'linear-gradient(90deg, #3FB07C, #1F8A59)' },
  quote: { padding: space.lg, gap: space.sm, marginTop: 16, borderRadius: 26 },
  quoteText: { lineHeight: 23 },
  share: { marginTop: 16 },
});
