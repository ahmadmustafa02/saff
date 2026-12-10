import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { readAvatar } from '@/features/avatar/model';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { useExcused } from '@/features/excused/ExcusedProvider';
import { DuaSection } from '@/features/duas/DuaSection';
import { RequestsBanner } from '@/features/friends/RequestsBanner';
import { useSaff } from '@/features/friends/SaffProvider';
import { usePendingInvite } from '@/features/friends/usePendingInvite';
import { useMilestoneCheck } from '@/features/gardens/useMilestoneCheck';
import { useMyStreak } from '@/features/gardens/useMyStreak';
import { useIntroDone } from '@/features/intro/IntroContext';
import { RecapTeaser } from '@/features/recap/RecapTeaser';
import { wrappedSeason } from '@/features/wrapped/wrapped';
import { WrappedTeaser } from '@/features/wrapped/WrappedTeaser';
import type { PrayerName } from '@/features/prayer/times';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { ramadanDay } from '@/features/ramadan/hijri';
import { RamadanCard } from '@/features/ramadan/RamadanCard';
import { useSettings } from '@/features/settings/SettingsProvider';
import { HadithCard } from '@/features/today/HadithCard';
import { MakeUpSheet } from '@/features/today/MakeUpSheet';
import { PrayerStrip } from '@/features/today/PrayerStrip';
import { SaffList } from '@/features/today/SaffList';
import { SkyCard } from '@/features/today/SkyCard';
import { useToday } from '@/features/today/TodayProvider';
import { useTourScroll, useTourStep, useTourTarget } from '@/features/tour/AppTour';
import type { SaffFriend } from '@/features/friends/SaffProvider';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { useReveal } from '@/hooks/useReveal';
import { colors, space } from '@/theme/tokens';

/**
 * Today: a greeting, the sky card with the prayer that matters now (and its Snap button),
 * the day's five prayers, and your saff. Nothing floats over the content.
 */
/** Sample friends the tour shows when your saff is still empty, so you can see how it works. */
const FLAME = require('@/assets/images/clay/icon-flame.png');

const DEMO_FRIENDS: SaffFriend[] = [
  {
    id: 'demo-1',
    name: 'Yusuf',
    city: null,
    streak: 12,
    username: null,
    paused: false,
    hadGarden: true,
    since: new Date(0),
    sent: { fajr: new Date(), dhuhr: new Date(), asr: new Date(), maghrib: new Date(), isha: new Date() },
  },
  { id: 'demo-2', name: 'Maryam', city: null, streak: 4, username: null, paused: false, hadGarden: true, since: new Date(0), sent: {} },
];

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { tabBarBottom } = useFloatingInsets();
  // The page only needs a coarse clock; the countdown cards below tick every second on their own,
  // so the whole screen doesn't re-render each second.
  const { now, windows, open, next, sky } = usePrayerDay(15000);
  const { sent, madeUp } = useToday();
  const [makeUp, setMakeUp] = useState<PrayerName[]>([]);
  const { settings, prayer } = useSettings();
  const season = wrappedSeason(now, settings.hijriOffset);
  const { friends, loading: saffLoading } = useSaff();
  const { profile } = useAuth();
  usePendingInvite();
  const { current: pausedNow } = useExcused();
  /** Content mounts after the launch intro so its entrance plays as the intro lifts away. */
  const ready = useIntroDone();
  useMilestoneCheck(ready);

  const name = settings.name.trim();
  const myStreak = useMyStreak();
  const streak = myStreak?.streak ?? 0;
  // The streak chip keeps its spot while the number loads, then fades in (no jump, no flash of 0).
  const streakReveal = useReveal(myStreak !== null);

  // The app tour points at these, and fills in sample content where yours is still empty.
  const scroll = useTourScroll('index');
  const skyTarget = useTourTarget('sky');
  const stripTarget = useTourTarget('strip');
  const saffTarget = useTourTarget('saff');
  const duaTarget = useTourTarget('duas');
  const tourStep = useTourStep();
  const canScan = !!open && !sent[open.name] && !pausedNow;
  const demoScan = tourStep === 'sky' && !canScan;
  const demoWindow = next ?? windows[0];
  // Sample friends appear one tip early (still under the dim), so the saff tip doesn't stutter.
  const demoSaff = (tourStep === 'strip' || tourStep === 'saff') && friends.length === 0;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: tabBarBottom + 96 }]}>
        <View style={styles.header}>
          <View style={styles.flex1}>
            <Text variant="title" weight="700" numberOfLines={1} adjustsFontSizeToFit>
              {name ? `Salam, ${name.split(' ')[0]}` : 'Salam'}
            </Text>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.navigate('/you')}>
            <UserAvatar userId={profile?.id} name={name || 'You'} size={44} avatar={readAvatar(profile?.avatar)} />
          </PressableScale>
          {streak || myStreak === null ? (
            <Animated.View style={[styles.streak, streakReveal]} accessible accessibilityLabel={`${streak} day streak`}>
              <Image source={FLAME} style={styles.flame} contentFit="contain" />
              <Text variant="subhead" weight="700" tabular>
                {streak}
              </Text>
            </Animated.View>
          ) : null}
        </View>

        {ready ? (
          <>
            <Animated.View {...skyTarget} entering={FadeInDown.duration(520)}>
              {demoScan ? (
                <SkyCard now={demoWindow.start} open={demoWindow} next={null} sky={sky} sent={{}} paused={false} />
              ) : (
                <LiveSkyCard sent={sent} paused={!!pausedNow} />
              )}
            </Animated.View>
            {/* Only during Ramadan, so it never leaves an empty gap. */}
            {ramadanDay(now, settings.hijriOffset) !== null ? (
              <Animated.View entering={FadeInDown.duration(520).delay(80)}>
                <LiveRamadanCard prayer={prayer} offset={settings.hijriOffset} />
              </Animated.View>
            ) : null}
            <Animated.View {...stripTarget} entering={FadeInDown.duration(520).delay(120)}>
              <PrayerStrip windows={windows} sent={sent} madeUp={madeUp} open={open} now={now} onMakeUp={pausedNow ? undefined : setMakeUp} />
            </Animated.View>
            <RequestsBanner />
            <Animated.View {...saffTarget} entering={FadeInDown.duration(520).delay(200)}>
              <SaffList friends={demoSaff ? DEMO_FRIENDS : friends} open={demoSaff ? (open ?? demoWindow) : open} loading={saffLoading && !demoSaff} />
            </Animated.View>
            {/* December, or the end of Ramadan: your Year / Ramadan in Saff. */}
            {season ? (
              <Animated.View entering={FadeInDown.duration(520).delay(220)}>
                <WrappedTeaser mode={season} offset={settings.hijriOffset} />
              </Animated.View>
            ) : null}
            {/* Friday to Sunday: the saff's week, ready to share. */}
            {friends.length && [5, 6, 0].includes(now.getDay()) ? (
              <Animated.View entering={FadeInDown.duration(520).delay(240)}>
                <RecapTeaser />
              </Animated.View>
            ) : null}
            {/* Shown to new users during the tour too, so it can point at it. */}
            {friends.length || tourStep === 'duas' ? (
              <Animated.View {...duaTarget} entering={FadeInDown.duration(520).delay(260)}>
                <DuaSection />
              </Animated.View>
            ) : null}
            <Animated.View entering={FadeInDown.duration(520).delay(300)}>
              <HadithCard now={now} />
            </Animated.View>
          </>
        ) : null}
      </ScrollView>
      <MakeUpSheet prayers={makeUp} onClose={() => setMakeUp([])} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.xs },
  flex1: { flex: 1 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
    boxShadow: '0 1px 2px rgba(20,40,30,0.06), 0 4px 12px rgba(20,40,30,0.08)',
  },
  flame: { width: 18, height: 22 },
});

/** The sky card with its own one-second clock, so only it re-renders for the countdown. */
function LiveSkyCard({ sent, paused }: { sent: Parameters<typeof SkyCard>[0]['sent']; paused: boolean }) {
  const { now, open, next, sky } = usePrayerDay();
  return <SkyCard now={now} open={open} next={next} sky={sky} sent={sent} paused={paused} />;
}

function LiveRamadanCard({ prayer, offset }: { prayer: Parameters<typeof RamadanCard>[0]['prayer']; offset: number }) {
  const { now, windows } = usePrayerDay();
  return <RamadanCard now={now} windows={windows} prayer={prayer} offset={offset} />;
}
