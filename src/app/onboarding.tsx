import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOutLeft,
  FadeOutRight,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { inviteMessage } from '@/features/friends/invite';
import { requestNotificationPermission } from '@/features/notifications/prayerNotifications';
import { ClayButton } from '@/components/clay/ClayButton';
import {
  ChunkyButton,
  clayShadow,
  Confetti,
  NameTagStage,
  Noor,
  ob,
  PersonGlyph,
  ProgressBar,
  Segmented,
  StepHeader,
  SelectCard,
  type Mood,
} from '@/features/onboarding/kit';
import { CompassScene, TimesScene, TogetherScene } from '@/features/onboarding/StepScenes';
import { getPrayerWindows, PRAYER_LABEL, type CalculationMethodName } from '@/features/prayer/times';
import { locateDevice, METHOD_LABEL, METHOD_OPTIONS, PRESET_CITIES, suggestedMadhab, suggestedMethod, type Place } from '@/features/settings/location';
import { useSettings, type Gender } from '@/features/settings/SettingsProvider';
import { formatClock } from '@/lib/format';
import { colors, space } from '@/theme/tokens';

const STEPS = ['name', 'location', 'prayer', 'reminders', 'friend'] as const;

const up = (i: number) =>
  FadeInDown.delay(140 + i * 70)
    .springify()
    .damping(22)
    .stiffness(180);
const pop = (i: number) => FadeInDown.delay(160 + i * 45).duration(320);


export default function OnboardingScreen({ initialStep = 0 }: { initialStep?: number }) {
  const insets = useSafeAreaInsets();
  const { update } = useSettings();
  const { profile, session, updateProfile } = useAuth();

  const [index, setIndex] = useState(initialStep);
  const [direction, setDirection] = useState<1 | -1>(1);
  // Prefill from the profile, or the name Google gave us (first name only feels friendlier).
  const googleName = (session?.user.user_metadata?.full_name as string | undefined)?.split(' ')[0] ?? '';
  const [name, setName] = useState(profile?.display_name || googleName);
  const [gender, setGender] = useState<Gender | null>(profile?.gender ?? null);
  const [place, setPlace] = useState<Place | null>(null);
  const [method, setMethod] = useState<CalculationMethodName>('Karachi');
  const [madhab, setMadhab] = useState<'hanafi' | 'shafi'>('hanafi');
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);
  const [focused, setFocused] = useState(false);

  const step = STEPS[index];
  const first = name.trim().split(' ')[0];
  const city = (place ?? PRESET_CITIES[0]).city;

  const go = (delta: 1 | -1) => {
    setDirection(delta);
    setIndex((i) => Math.min(STEPS.length - 1, Math.max(0, i + delta)));
  };

  const choosePlace = (p: Place) => {
    setPlace(p);
    setMethod(suggestedMethod(p.isoCountryCode));
    setMadhab(suggestedMadhab(p.isoCountryCode));
    setLocateError(null);
  };

  const chooseReminders = async (on: boolean) => {
    setRemindersOn(on ? await requestNotificationPermission().catch(() => false) : false);
    go(1);
  };

  /** Save everything, celebrate, then enter the app (optionally opening add-friend on top). */
  const finish = async (then?: 'add-friend' | 'add-friend?open=qr') => {
    if (finishing) return;
    setFinishing(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const p = place ?? PRESET_CITIES[0];
    update({
      onboarded: true,
      name: name.trim(),
      gender,
      city: p.city,
      country: p.country,
      latitude: p.latitude,
      longitude: p.longitude,
      method,
      madhab,
      notifications: remindersOn,
    });
    // Friends see your name and city; keep the server profile in sync (best effort).
    updateProfile({
      display_name: name.trim(),
      gender,
      city: p.city,
      onboarded: true,
    }).catch(() => {});
    setTimeout(() => {
      router.replace('/');
      if (then) setTimeout(() => router.push(`/${then}`), 350);
    }, 1900);
  };

  const guide: Record<(typeof STEPS)[number], { mood: Mood; title: string; body: string }> = {
    name: {
      mood: first ? 'wink' : 'happy',
      title: 'What should friends call you?',
      body: 'Assalamu alaikum! Your saff sees this next to your streaks.',
    },
    location: {
      mood: 'happy',
      title: first ? `Nice to meet you, ${first}! Where do you pray?` : 'Where do you pray?',
      body: 'So your prayer times match your city.',
    },
    prayer: {
      mood: 'wow',
      title: `Here are today’s prayer times in ${city}`,
      body: 'Matched to what most mosques there use.',
    },
    reminders: {
      mood: 'wink',
      title: 'Want me to nudge you at each prayer?',
      body: 'When it opens, and 20 minutes before it ends if you haven’t prayed.',
    },
    friend: {
      mood: 'wow',
      title: 'Last thing! Prayer is better side by side.',
      body: 'Add a friend. Every day you both pray all five, your streak and garden grow.',
    },
  };
  const g = guide[step];

  const canContinue = step === 'name' ? name.trim().length > 0 : step === 'location' ? place !== null : true;
  const entering = (direction === 1 ? FadeInRight : FadeInLeft).springify().damping(20).stiffness(160);
  const exiting = (direction === 1 ? FadeOutLeft : FadeOutRight).duration(150);
  const customPlace = place && !PRESET_CITIES.some((c) => c.city === place.city) ? place : null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <StatusBar style="dark" />
      <View style={[styles.topBar, { paddingTop: insets.top + space.sm }]}>
        {index > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => go(-1)} hitSlop={12} style={styles.back}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d="M15 5l-7 7 7 7" stroke={ob.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Pressable>
        ) : (
          <View style={styles.backSpacer} />
        )}
        <ProgressBar value={(index + 1) / STEPS.length} />
      </View>

      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* The name step opens big: Noor holding a name tag that fills in as you type. Later steps
            use a calm header, Noor beside the title, hopping each time you move on. */}
        {step === 'name' ? (
          <View>
            <NameTagStage text={first} placeholder="Your name" mood={g.mood} hop={index + 1} />
            <View style={styles.titles}>
              <Text style={styles.h1} weight="800" color={ob.ink} align="center" accessibilityRole="header">
                {g.title}
              </Text>
              <Text style={styles.sub} weight="600" color={ob.sub} align="center">
                {g.body}
              </Text>
            </View>
          </View>
        ) : (
          <StepHeader title={g.title} body={g.body} mood={g.mood} hop={index + 1} />
        )}

        <Animated.View key={step} entering={entering} exiting={exiting} style={styles.stepWrap}>
          {step === 'name' ? (
            <>
              <Animated.View entering={up(0)}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder="Your name"
                  placeholderTextColor="#A3ABA7"
                  autoCapitalize="words"
                  autoComplete="name"
                  returnKeyType="done"
                  maxLength={32}
                  style={[styles.input, (focused || !!name.trim()) && styles.inputOn]}
                  accessibilityLabel="Your name"
                />
              </Animated.View>
              <Animated.View entering={up(1)}>
                <Text style={styles.ask} weight="800" color={ob.ink}>
                  Are you a brother or a sister?
                </Text>
              </Animated.View>
              <View style={styles.row}>
                {(['brother', 'sister'] as const).map((k, i) => {
                  const on = gender === k;
                  return (
                    <Animated.View key={k} entering={pop(2 + i)} style={styles.flex1}>
                      <SelectCard label={k} selected={on} onPress={() => setGender(on ? null : k)} faceStyle={styles.genderFace}>
                        <PersonGlyph kind={k} color={k === 'brother' ? '#3F6FB5' : '#8B5BA8'} size={64} />
                        <Text variant="headline" color={on ? ob.greenLip : ob.ink}>
                          {k === 'brother' ? 'Brother' : 'Sister'}
                        </Text>
                        {on ? (
                          <Animated.View entering={FadeIn.duration(180)} style={styles.tick}>
                            <Icon name="check" size={13} strokeWidth={3.2} color="#FFFFFF" />
                          </Animated.View>
                        ) : null}
                      </SelectCard>
                    </Animated.View>
                  );
                })}
              </View>
              <Animated.View entering={up(4)} style={styles.note}>
                <Icon name="moon" size={16} color={ob.sub} />
                <Text variant="footnote" color={ob.sub} style={styles.flex1}>
                  You can skip this, and only you see it. Sisters get excused mode, which pauses your streak on days you don’t pray without telling anyone why.
                </Text>
              </Animated.View>
            </>
          ) : null}

          {step === 'location' ? (
            <>
              <Animated.View entering={up(0)}>
                <CompassScene city={place?.city ?? null} />
              </Animated.View>
              <Animated.View entering={up(1)}>
                <SelectCard
                  label="Use my location"
                  selected={!!customPlace}
                  onPress={async () => {
                    setLocating(true);
                    const r = await locateDevice();
                    setLocating(false);
                    if (r.ok) choosePlace(r.place);
                    else setLocateError(r.reason === 'denied' ? 'Location is off. Pick your city below instead.' : 'Couldn’t find you. Pick your city below.');
                  }}>
                  <View style={styles.inline}>
                    <HoppingPin busy={locating} />
                    <View style={styles.flex1}>
                      <Text variant="headline" color={ob.ink}>
                        {customPlace ? customPlace.city : 'Use my location'}
                      </Text>
                      <Text variant="footnote" color={ob.sub}>
                        {locating ? 'Finding you…' : customPlace ? customPlace.country : 'Most accurate prayer times'}
                      </Text>
                    </View>
                  </View>
                </SelectCard>
              </Animated.View>
              {locateError ? (
                <Animated.View entering={FadeIn}>
                  <Text variant="footnote" color="#B25E00">
                    {locateError}
                  </Text>
                </Animated.View>
              ) : null}
              <View style={styles.grid}>
                {PRESET_CITIES.map((c, i) => {
                  const on = place?.city === c.city;
                  return (
                    <Animated.View key={c.city} entering={pop(2 + i)} style={styles.gridItem}>
                      <SelectCard label={c.city} selected={on} onPress={() => choosePlace(c)} faceStyle={styles.cityFace}>
                        <Dome on={on} />
                        <View style={styles.flex1}>
                          <Text variant="subhead" weight="600" color={on ? ob.greenLip : ob.ink} numberOfLines={1}>
                            {c.city}
                          </Text>
                          <Text variant="caption" color={ob.sub} numberOfLines={1}>
                            {c.country}
                          </Text>
                        </View>
                      </SelectCard>
                    </Animated.View>
                  );
                })}
              </View>
            </>
          ) : null}

          {step === 'prayer' ? (
            <PrayerStep place={place ?? PRESET_CITIES[0]} method={method} setMethod={setMethod} madhab={madhab} setMadhab={setMadhab} />
          ) : null}

          {step === 'reminders' ? <PhoneDemo name={first} /> : null}

          {step === 'friend' ? (
            <>
              <Animated.View entering={up(0)}>
                <TogetherScene />
              </Animated.View>
              <View style={styles.options}>
                {[
                  {
                    key: 'wa',
                    tile: '#E7F8EE',
                    icon: <Icon name="chat" size={22} strokeWidth={2.1} color="#1FA855" />,
                    title: 'Invite on WhatsApp',
                    body: 'Send your invite link',
                    onPress: async () => {
                      if (profile?.invite_code)
                        await Share.share({
                          message: inviteMessage(profile.username, profile.invite_code),
                        }).catch(() => {});
                      finish();
                    },
                  },
                  {
                    key: 'user',
                    tile: ob.greenSoft,
                    icon: <Icon name="addPerson" size={22} strokeWidth={2} color={ob.greenLip} />,
                    title: 'Add by @username',
                    body: 'A friend already on Saff',
                    onPress: () => finish('add-friend'),
                  },
                  {
                    key: 'qr',
                    tile: '#EEF1F7',
                    icon: <QrGlyph />,
                    title: 'Show my QR code',
                    body: 'For a friend next to you',
                    onPress: () => finish('add-friend?open=qr'),
                  },
                ].map((o, i) => (
                  <Animated.View
                    key={o.key}
                    entering={FadeInUp.delay(900 + i * 110)
                      .springify()
                      .damping(20)}>
                    <SelectCard label={o.title} selected={false} onPress={o.onPress}>
                      <View style={styles.inline}>
                        <View style={[styles.tile, { backgroundColor: o.tile }]}>{o.icon}</View>
                        <View style={styles.flex1}>
                          <Text variant="headline" color={ob.ink}>
                            {o.title}
                          </Text>
                          <Text variant="footnote" color={ob.sub}>
                            {o.body}
                          </Text>
                        </View>
                        <Icon name="chevron" size={18} strokeWidth={2.4} color="#C4BFB5" />
                      </View>
                    </SelectCard>
                  </Animated.View>
                ))}
              </View>
            </>
          ) : null}
        </Animated.View>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        {step === 'reminders' ? (
          <>
            <ChunkyButton title="Yes, remind me" icon="bell" onPress={() => chooseReminders(true)} />
            <TextLink title="Not now" onPress={() => chooseReminders(false)} />
          </>
        ) : step === 'friend' ? (
          <TextLink title="I’ll do this later" onPress={() => finish()} />
        ) : step === 'name' ? (
          <>
            <ChunkyButton title="Continue" disabled={!canContinue} onPress={() => go(1)} />
            <Text variant="caption" color={ob.sub} align="center" style={styles.terms}>
              By continuing you confirm you’re 13 or older and agree to our{' '}
              <Text
                variant="caption"
                weight="600"
                color={ob.greenLip}
                onPress={() =>
                  router.push({
                    pathname: '/legal/[doc]',
                    params: { doc: 'terms' },
                  })
                }>
                Terms
              </Text>{' '}
              and{' '}
              <Text
                variant="caption"
                weight="600"
                color={ob.greenLip}
                onPress={() =>
                  router.push({
                    pathname: '/legal/[doc]',
                    params: { doc: 'privacy' },
                  })
                }>
                Privacy Policy
              </Text>
              .
            </Text>
          </>
        ) : (
          <ChunkyButton title={step === 'prayer' ? 'Looks right' : 'Continue'} disabled={!canContinue} onPress={() => go(1)} />
        )}
      </View>

      {finishing ? <Celebration name={first} /> : null}
    </KeyboardAvoidingView>
  );
}

function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return <ClayButton ghost title={title} onPress={onPress} />;
}

/** A small masjid dome that lights up green on the chosen city. */
function Dome({ on }: { on: boolean }) {
  const c = on ? ob.green : '#CFC6B4';
  return (
    <Svg width={30} height={30} viewBox="0 0 30 30">
      <Path d="M6 26 V17 C6 11 10 8 15 6 C20 8 24 11 24 17 V26 Z" fill={c} />
      <Path d="M15 6 V2" stroke={c} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M12.5 26 V21 a2.5 2.5 0 0 1 5 0 V26 Z" fill="#FFFFFF" opacity={0.8} />
    </Svg>
  );
}

/** A map pin that hops while we look for you, and now and then for fun. */
function HoppingPin({ busy }: { busy: boolean }) {
  const y = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    y.set(
      busy
        ? withRepeat(withSequence(withTiming(-7, { duration: 200 }), withTiming(0, { duration: 200 })), -1, false)
        : withRepeat(withSequence(withDelay(1800, withTiming(-6, { duration: 170 })), withSpring(0, { damping: 14 })), -1, false),
    );
  }, [busy, reduce, y]);
  const hop = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
  }));
  return (
    <View style={[styles.tile, { backgroundColor: '#FDEDEA' }]}>
      <Animated.View style={hop}>
        <Icon name="pin" size={22} strokeWidth={2.2} color="#E0533D" />
      </Animated.View>
    </View>
  );
}

/** Where the sun sits for each prayer: low at dawn, high at noon, set at night. */
const SUN: Record<string, { y: number; sky: string; sun: string; moon?: boolean }> = {
  fajr: { y: 22, sky: '#E9DDEF', sun: '#F4B98C' },
  dhuhr: { y: 8, sky: '#DCEEF7', sun: '#F8C94E' },
  asr: { y: 13, sky: '#FBE7CF', sun: '#F2A65A' },
  maghrib: { y: 24, sky: '#F7D3C4', sun: '#E9724C' },
  isha: { y: 10, sky: '#2B3A5C', sun: '#EFE7CC', moon: true },
};

function SkyTile({ name }: { name: string }) {
  const s = SUN[name] ?? SUN.dhuhr;
  return (
    <Svg width={40} height={40} viewBox="0 0 40 40">
      <Rect width={40} height={40} rx={12} fill={s.sky} />
      <Circle cx={20} cy={s.y + 6} r={6} fill={s.sun} />
      {s.moon ? <Circle cx={23} cy={s.y + 4} r={5.2} fill={s.sky} /> : null}
      <Rect y={30} width={40} height={10} fill="#FFFFFF" opacity={0.6} />
    </Svg>
  );
}

function PrayerStep({
  place,
  method,
  setMethod,
  madhab,
  setMadhab,
}: {
  place: Place;
  method: CalculationMethodName;
  setMethod: (m: CalculationMethodName) => void;
  madhab: 'hanafi' | 'shafi';
  setMadhab: (m: 'hanafi' | 'shafi') => void;
}) {
  const [showMethods, setShowMethods] = useState(false);
  const windows = getPrayerWindows(new Date(), {
    latitude: place.latitude,
    longitude: place.longitude,
    method,
    madhab,
  });
  return (
    <>
      <Animated.View entering={up(0)}>
        <TimesScene windows={windows} />
      </Animated.View>
      <View style={styles.timesCard}>
        {windows.map((w, i) => (
          <Animated.View
            key={w.name}
            entering={FadeInRight.delay(260 + i * 110)
              .springify()
              .damping(20)}
            style={[styles.timeRow, i > 0 && styles.timeDivider]}>
            <SkyTile name={w.name} />
            <Text variant="headline" color={ob.ink} style={styles.flex1}>
              {PRAYER_LABEL[w.name]}
            </Text>
            <Animated.View key={formatClock(w.start).time} entering={ZoomIn.springify().damping(20)}>
              <Text variant="headline" color={ob.ink} tabular>
                {formatClock(w.start).time}{' '}
                <Text variant="footnote" color={ob.sub}>
                  {formatClock(w.start).period}
                </Text>
              </Text>
            </Animated.View>
          </Animated.View>
        ))}
      </View>
      <Animated.View entering={up(6)} style={styles.block}>
        <Text style={styles.ask} weight="800" color={ob.ink}>
          Asr time
        </Text>
        <Segmented
          value={madhab}
          onChange={setMadhab}
          options={[
            { value: 'hanafi', label: 'Hanafi', sub: 'Later Asr' },
            { value: 'shafi', label: 'Shafi‘i & others', sub: 'Earlier Asr' },
          ]}
        />
      </Animated.View>
      <Animated.View entering={up(7)}>
        <Pressable accessibilityRole="button" onPress={() => setShowMethods((v) => !v)} style={styles.methodRow}>
          <View style={styles.flex1}>
            <Text style={styles.label} weight="800" color={ob.sub}>
              CALCULATION METHOD
            </Text>
            <Text variant="subhead" weight="600" color={ob.ink}>
              {METHOD_LABEL[method] ?? method}
            </Text>
          </View>
          <Text variant="subhead" weight="600" color={ob.greenLip}>
            {showMethods ? 'Done' : 'Change'}
          </Text>
        </Pressable>
      </Animated.View>
      {showMethods ? (
        <View style={styles.block}>
          {METHOD_OPTIONS.map((m, i) => (
            <Animated.View
              key={m}
              entering={FadeInDown.delay(i * 40)
                .springify()
                .damping(20)}>
              <SelectCard label={METHOD_LABEL[m] ?? m} selected={method === m} onPress={() => setMethod(m)}>
                <Text variant="subhead" weight="600" color={method === m ? ob.greenLip : ob.ink}>
                  {METHOD_LABEL[m] ?? m}
                </Text>
              </SelectCard>
            </Animated.View>
          ))}
        </View>
      ) : null}
    </>
  );
}

/** A phone where real-looking notifications arrive one by one and stack up. */
function PhoneDemo({ name }: { name: string }) {
  const all = [
    {
      key: 'open',
      icon: 'bell' as const,
      tint: ob.greenSoft,
      color: ob.greenLip,
      title: 'Asr is open',
      body: 'Your saff is waiting. Scan your mat.',
    },
    {
      key: 'friend',
      icon: 'flame' as const,
      tint: '#FFF1D6',
      color: colors.flame,
      title: 'Aisha prayed Asr',
      body: `Your turn${name ? `, ${name}` : ''}. Keep your streak alive.`,
    },
    {
      key: 'close',
      icon: 'moon' as const,
      tint: '#EEF1F7',
      color: '#3F5A8A',
      title: '20 minutes left for Isha',
      body: 'Still time. Bismillah.',
    },
  ];
  const [shown, setShown] = useState(1);
  useEffect(() => {
    const t1 = setTimeout(() => setShown(2), 1300);
    const t2 = setTimeout(() => setShown(3), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);
  useEffect(() => {
    if (shown > 1) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [shown]);
  const visible = all.slice(0, shown).reverse();
  return (
    <Animated.View entering={up(0)} style={styles.phone}>
      <View style={styles.notch} />
      <Text variant="largeTitle" color="#FFFFFF" align="center" style={styles.clock}>
        3:42
      </Text>
      <Text variant="footnote" color="rgba(255,255,255,0.8)" align="center">
        Friday, 12 Rajab
      </Text>
      <View style={styles.stack}>
        {visible.map((n, i) => (
          <Animated.View
            key={n.key}
            entering={FadeInDown.springify().damping(20)}
            layout={LinearTransition.springify().damping(20)}
            style={[styles.notif, i > 0 && styles.notifOld]}>
            <View style={[styles.notifIcon, { backgroundColor: n.tint }]}>
              <RingingIcon name={n.icon} color={n.color} ring={i === 0} />
            </View>
            <View style={styles.flex1}>
              <View style={styles.notifTop}>
                <Text variant="caption" weight="600" color={ob.sub}>
                  SAFF
                </Text>
                <Text variant="caption" color={ob.sub}>
                  {i === 0 ? 'now' : `${i * 2}m ago`}
                </Text>
              </View>
              <Text variant="subhead" weight="600" color={ob.ink}>
                {n.title}
              </Text>
              <Text variant="footnote" color={ob.sub} numberOfLines={1}>
                {n.body}
              </Text>
            </View>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

function RingingIcon({ name, color, ring }: { name: 'bell' | 'flame' | 'moon'; color: string; ring: boolean }) {
  const r = useSharedValue(0);
  useEffect(() => {
    if (!ring) return;
    r.set(
      withDelay(
        250,
        withSequence(withTiming(16, { duration: 80 }), withTiming(-13, { duration: 100 }), withTiming(8, { duration: 90 }), withTiming(0, { duration: 90 })),
      ),
    );
  }, [ring, r]);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${r.get()}deg` }],
  }));
  return (
    <Animated.View style={[style, { transformOrigin: 'top' }]}>
      <Icon name={name} size={18} strokeWidth={2.1} color={color} fill={name === 'flame' ? color : undefined} />
    </Animated.View>
  );
}

/** Full-screen "you're ready" moment before the app opens. */
function Celebration({ name }: { name: string }) {
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.celebrate}>
      <Animated.View entering={ZoomIn.delay(80).springify().damping(20)} style={styles.celebrateCard}>
        <Noor size={110} mood="wow" hop={1} />
        <Text style={styles.doneTitle} weight="800" color={ob.ink} align="center">
          {name ? `You’re all set, ${name}!` : 'You’re all set!'}
        </Text>
        <Text style={styles.doneText} weight="600" color={ob.sub} align="center">
          Your saff is ready. Bismillah.
        </Text>
      </Animated.View>
      <Confetti count={44} />
    </Animated.View>
  );
}

function QrGlyph() {
  const c = '#3F5A8A';
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" stroke={c} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" stroke={c} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ob.bg },
  flex1: { flex: 1, minWidth: 0 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  backSpacer: { width: 44, height: 44 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(20,40,30,0.08)',
  },
  body: {
    padding: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xxxl,
    gap: space.lg,
  },
  titles: { gap: 6, marginTop: 6 },
  h1: { fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  sub: { fontSize: 15.5, lineHeight: 21 },
  stepWrap: { gap: space.lg },
  input: {
    height: 58,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    fontSize: 19,
    fontFamily: 'Nunito_800ExtraBold',
    color: ob.ink,
    boxShadow: clayShadow,
  },
  inputOn: { boxShadow: `0 0 0 2px ${ob.green}, 0 4px 0 ${ob.green}` },
  ask: { fontSize: 16, lineHeight: 21, marginHorizontal: 4 },
  label: { fontSize: 12, lineHeight: 16, letterSpacing: 0.8 },
  doneTitle: { fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  doneText: { fontSize: 16, lineHeight: 22 },
  row: { flexDirection: 'row', gap: space.md },
  genderFace: { alignItems: 'center', gap: 8, paddingVertical: 18 },
  tick: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ob.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  gridItem: { width: '47%', flexGrow: 1 },
  cityFace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  timesCard: {
    paddingHorizontal: space.md,
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: clayShadow,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 10,
  },
  timeDivider: { borderTopWidth: 1, borderTopColor: '#EEF1EA' },
  block: { gap: space.sm },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: clayShadow,
  },
  phone: {
    alignSelf: 'center',
    width: '86%',
    height: 380,
    borderRadius: 42,
    borderCurve: 'continuous',
    borderWidth: 8,
    borderColor: '#1E2322',
    backgroundColor: '#1C4A38',
    padding: 12,
    paddingTop: 14,
    overflow: 'hidden',
    experimental_backgroundImage: 'linear-gradient(180deg, #24543F 0%, #12432F 55%, #0C2E21 100%)',
  },
  notch: {
    alignSelf: 'center',
    width: 86,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1E2322',
    marginBottom: 10,
  },
  clock: { fontSize: 48, lineHeight: 54 },
  stack: { marginTop: space.lg, gap: 8 },
  notif: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  notifOld: { opacity: 0.88 },
  notifIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTop: { flexDirection: 'row', justifyContent: 'space-between' },
  options: { gap: space.sm },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.xs,
    backgroundColor: ob.bg,
  },
  terms: { paddingHorizontal: space.md },
  textLink: { height: 48, alignItems: 'center', justifyContent: 'center' },
  celebrate: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(241,244,236,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  celebrateCard: { alignItems: 'center', gap: space.sm },
});
