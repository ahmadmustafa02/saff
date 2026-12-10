import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Image, Platform, Pressable, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useSettings } from '@/features/settings/SettingsProvider';
import { bestMonth, useWrapped, wrappedSeason, type Wrapped, type WrappedMode } from '@/features/wrapped/wrapped';
import { Crescent, GrowBar, Heatmap, Lanterns, Masjid, Pulse, RisingSun, Sky, Stars, useCountUp, YearCalendar, type SkyName } from '@/features/wrapped/WrappedArt';
import { WRAP_H, WRAP_W, WrappedShareCard, type WrappedHandle } from '@/features/wrapped/WrappedShareCard';

const FLAME = require('@/assets/images/clay/icon-flame.png');
const GOLD = '#F7D27A';
const SOFT = '#CFE0DA';
const SLIDE_MS = 6000;

type SlideKey = 'intro' | 'total' | 'fajr' | 'streak' | 'months' | 'saff' | 'madeup' | 'final';

const SKY_FOR: Record<SlideKey, SkyName> = {
  intro: 'night',
  total: 'emerald',
  fajr: 'dawn',
  streak: 'dusk',
  months: 'deep',
  saff: 'emerald',
  madeup: 'night',
  final: 'night',
};

/** Year in Saff / Ramadan in Saff: a short story, slide by slide, ending in a card to share. */
export default function WrappedScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const { settings } = useSettings();
  const mode: WrappedMode = params.mode === 'ramadan' || params.mode === 'year' ? params.mode : (wrappedSeason(new Date(), settings.hijriOffset) ?? 'year');
  const { data, loaded } = useWrapped(mode, settings.hijriOffset);

  if (!loaded) return <View style={styles.screen} />;
  if (!data) return <Empty mode={mode} />;
  return <Story data={data} />;
}

function Story({ data }: { data: Wrapped }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The window height stops above Android's navigation bar; paint the sky behind it too.
  const fullH = Math.max(height, Dimensions.get('screen').height);

  const slides = useMemo<SlideKey[]>(() => {
    const s: SlideKey[] = ['intro', 'total'];
    // No Fajr slide for a year without one: the story celebrates, it never points at a gap.
    if (data.perPrayer.fajr > 0) s.push('fajr');
    if (data.longestStreak > 1) s.push('streak');
    if (data.mode === 'year' ? data.months.length > 1 : true) s.push('months');
    if (data.friends > 0) s.push('saff');
    if (data.madeUp > 0) s.push('madeup');
    s.push('final');
    return s;
  }, [data]);

  // Dev only: ?slide=final jumps straight to a slide (checking layouts, recording reels).
  const { slide: startAt } = useLocalSearchParams<{ slide?: string }>();
  const [index, setIndex] = useState(() => (__DEV__ && startAt ? Math.max(0, slides.indexOf(startAt as SlideKey)) : 0));
  const key = slides[index];

  // Mount the first slide just after the screen appears, so its entrance plays (not mid-transition).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 120);
    return () => clearTimeout(t);
  }, []);
  const last = index === slides.length - 1;

  // Progress for the current slide, and the timer that moves on.
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);
  const remaining = useRef(SLIDE_MS);

  const go = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(slides.length - 1, to));
      if (next !== index) Haptics.selectionAsync();
      setIndex(next);
    },
    [index, slides.length],
  );

  const run = useCallback(
    (ms: number) => {
      if (timer.current) clearTimeout(timer.current);
      startedAt.current = Date.now();
      remaining.current = ms;
      progress.set(withTiming(1, { duration: ms, easing: Easing.linear }));
      timer.current = setTimeout(() => setIndex((i) => Math.min(slides.length - 1, i + 1)), ms);
    },
    [progress, slides.length],
  );

  useEffect(() => {
    progress.set(0);
    if (!last) run(SLIDE_MS);
    else progress.set(1);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [index, last, run, progress]);

  const pause = () => {
    if (last) return;
    if (timer.current) clearTimeout(timer.current);
    cancelAnimation(progress);
    remaining.current = Math.max(300, remaining.current - (Date.now() - startedAt.current));
  };
  const resume = () => {
    if (!last) run(remaining.current);
  };

  const pressAt = useRef(0);
  const onPressIn = () => {
    pressAt.current = Date.now();
    pause();
  };
  const onPressOut = (x: number) => {
    const held = Date.now() - pressAt.current > 260;
    if (held) resume();
    else go(x < width * 0.33 ? index - 1 : index + 1);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Animated.View key={`sky-${key}`} entering={FadeIn.duration(500)} style={StyleSheet.absoluteFill}>
        <Sky name={SKY_FOR[key]} width={width} height={fullH} id={key} />
        {key === 'intro' || key === 'final' || key === 'madeup' || key === 'months' ? <Stars width={width} height={fullH} /> : null}
      </Animated.View>

      {/* Tap left for back, right for next; hold to pause. */}
      {!last ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Next"
          onPressIn={onPressIn}
          onPressOut={(e) => onPressOut(e.nativeEvent.pageX)}
        />
      ) : null}

      <View pointerEvents="box-none" style={[styles.slide, { paddingTop: insets.top + 64, paddingBottom: insets.bottom + 24 }]}>
        {ready ? <Slide key={key} k={key} data={data} width={width} height={height} /> : null}
      </View>

      {/* Progress bars + close */}
      <View pointerEvents="box-none" style={[styles.chrome, { paddingTop: insets.top + 10 }]}>
        <View style={styles.bars}>
          {slides.map((s, i) => (
            <Bar key={s} state={i < index ? 'done' : i === index ? 'now' : 'next'} progress={progress} />
          ))}
        </View>
        <View style={styles.chromeRow}>
          <View style={styles.chromeLeft}>
            {last ? (
              <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => go(index - 1)} style={styles.close}>
                <View style={styles.flip}>
                  <Icon name="chevron" color="#FFFFFF" size={16} strokeWidth={2.6} />
                </View>
              </PressableScale>
            ) : null}
            <Text weight="800" color="rgba(255,255,255,0.85)" style={styles.brandSmall}>
              {data.title} in Saff
            </Text>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.close}>
            <Icon name="close" color="#FFFFFF" size={16} strokeWidth={2.6} />
          </PressableScale>
        </View>
      </View>

    </View>
  );
}

function Bar({ state, progress }: { state: 'done' | 'now' | 'next'; progress: { get: () => number } }) {
  const style = useAnimatedStyle(() => ({ width: `${(state === 'done' ? 1 : state === 'now' ? progress.get() : 0) * 100}%` }));
  return (
    <View style={styles.barTrack}>
      <Animated.View style={[styles.barFill, style]} />
    </View>
  );
}

function Slide({ k, data, width, height }: { k: SlideKey; data: Wrapped; width: number; height: number }) {
  switch (k) {
    case 'intro':
      return <Intro data={data} width={width} />;
    case 'total':
      return <Total data={data} width={width} height={height} />;
    case 'fajr':
      return <Fajr data={data} width={width} height={height} />;
    case 'streak':
      return <Streak data={data} />;
    case 'months':
      return <Months data={data} width={width} />;
    case 'saff':
      return <Saff data={data} />;
    case 'madeup':
      return <MadeUp data={data} />;
    case 'final':
      return <Final data={data} width={width} height={height} />;
  }
}

/* ───────────────────────── slides ───────────────────────── */

function Intro({ data, width }: { data: Wrapped; width: number }) {
  const ramadan = data.mode === 'ramadan';
  const insets = useSafeAreaInsets();
  const W = width + 48;
  return (
    <View style={styles.fill}>
      {ramadan ? <Lanterns width={width} /> : null}
      <View style={styles.center}>
        <Animated.View entering={FadeIn.duration(700).delay(100)}>
          <Crescent size={84} />
        </Animated.View>
        <Animated.View entering={FadeInDown.duration(600).delay(450)}>
          <Text weight="800" color={GOLD} style={styles.kicker} align="center">
            {ramadan ? 'YOUR RAMADAN' : 'YOUR YEAR'} IN SAFF
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.duration(700).delay(650)}>
          <Text color="#FFFFFF" style={styles.hero} align="center">
            {data.title}
          </Text>
        </Animated.View>
        <Animated.View entering={FadeIn.duration(700).delay(1100)}>
          <Text weight="600" color={SOFT} style={styles.body} align="center">
            Bismillah. Let’s look back at every time you stood for salah.
          </Text>
        </Animated.View>
      </View>
      <Animated.View entering={FadeInUp.duration(900).delay(300)} style={[styles.horizon, { bottom: -(insets.bottom + 24) - 20 }]}>
        <Masjid width={W} />
        {/* Noor stands on the ground, between the left minaret and the dome. */}
        <View style={[styles.noorOnMasjid, { left: (W * 86) / 360 - 50, top: (W * 110) / 360 - 72 }]}>
          <Noor pose="wave" height={72} />
        </View>
      </Animated.View>
    </View>
  );
}

function Total({ data, width, height }: { data: Wrapped; width: number; height: number }) {
  const insets = useSafeAreaInsets();
  const n = useCountUp(data.onTime, 1800, 350);
  const possible = data.days.length * 5;
  const pct = possible ? Math.round((data.onTime / possible) * 100) : 0;
  const ramadan = data.mode === 'ramadan';
  return (
    <View style={styles.fill}>
      <Animated.View entering={FadeInDown.duration(500)}>
        <Text weight="800" color={GOLD} style={styles.kicker}>
          {ramadan ? 'THIS RAMADAN' : `IN ${data.title}`} YOU PRAYED
        </Text>
      </Animated.View>
      <Text color="#FFFFFF" style={styles.huge} tabular>
        {n.toLocaleString()}
      </Text>
      <Animated.View entering={FadeInDown.duration(500).delay(300)}>
        <Text weight="700" color="#E9F1EE" style={styles.title}>
          {data.onTime === 1 ? 'prayer on time' : 'prayers on time'}
        </Text>
        <Text weight="600" color={SOFT} style={styles.body}>
          That’s {pct}% of them. Every square below is a day: the brighter, the more prayers on time.
        </Text>
      </Animated.View>
      <View style={styles.grow} />
      {ramadan ? (
        <Animated.View entering={FadeIn.duration(600).delay(500)} style={styles.centerSelf}>
          <Heatmap days={data.days} from={data.from} width={Math.min(width - 64, 300)} mode="ramadan" />
        </Animated.View>
      ) : (
        <YearCalendar days={data.days} from={data.from} width={width - 48} maxHeight={height - insets.top - insets.bottom - 370} Label={MonthLabel} />
      )}
      <Legend />
    </View>
  );
}

function MonthLabel({ children }: { children: string }) {
  return (
    <Text weight="800" color={SOFT} style={styles.monthLabel}>
      {children}
    </Text>
  );
}

function Legend() {
  const c = ['rgba(255,255,255,0.08)', '#5B4A2A', '#8A6A2E', '#B98A3E', '#E0AE4E', '#F7D27A'];
  return (
    <Animated.View entering={FadeIn.duration(500).delay(1600)} style={styles.legend}>
      <Text weight="700" color={SOFT} style={styles.legendText}>
        0
      </Text>
      {c.map((x) => (
        <View key={x} style={[styles.legendDot, { backgroundColor: x }]} />
      ))}
      <Text weight="700" color={SOFT} style={styles.legendText}>
        5 on time
      </Text>
    </Animated.View>
  );
}

function Fajr({ data, width, height }: { data: Wrapped; width: number; height: number }) {
  const insets = useSafeAreaInsets();
  const n = useCountUp(data.perPrayer.fajr, 1600, 900);
  return (
    <View style={styles.fill}>
      <Animated.View entering={FadeInDown.duration(500)}>
        <Text weight="800" color="#FFE9C2" style={styles.kicker}>
          WHILE THE WORLD SLEPT
        </Text>
      </Animated.View>
      <Text color="#FFFFFF" style={styles.huge} tabular>
        {n.toLocaleString()}
      </Text>
      <Animated.View entering={FadeInDown.duration(500).delay(400)}>
        <Text weight="700" color="#FFFFFF" style={styles.title}>
          {data.perPrayer.fajr === 1 ? 'Fajr, on time' : 'Fajrs, on time'}
        </Text>
        <Text weight="600" color="#FFE9C2" style={styles.body}>
          “Prayer is better than sleep.” You chose it {data.perPrayer.fajr === 1 ? 'once' : `${data.perPrayer.fajr.toLocaleString()} times`}.
        </Text>
      </Animated.View>
      <View style={[styles.sunWrap, { top: height * 0.5 }]} pointerEvents="none">
        <RisingSun size={width * 0.9} />
      </View>
      <View style={[styles.horizon, { bottom: -(insets.bottom + 24) - 30 }]} pointerEvents="none">
        <Masjid width={width + 48} color="#2A1838" glow="#FFD98E" />
      </View>
    </View>
  );
}

function Streak({ data }: { data: Wrapped }) {
  const n = useCountUp(data.longestStreak, 1200, 500);
  return (
    <View style={[styles.fill, styles.center]}>
      <Animated.View entering={FadeIn.duration(600).delay(150)}>
        <Pulse>
          <Image source={FLAME} style={styles.flame} resizeMode="contain" />
        </Pulse>
      </Animated.View>
      <Text color="#FFFFFF" style={styles.huge} align="center" tabular>
        {n}
      </Text>
      <Animated.View entering={FadeInDown.duration(500).delay(500)}>
        <Text weight="700" color="#FFFFFF" style={styles.title} align="center">
          {data.longestStreak === 1 ? 'day with all five' : 'days in a row, all five'}
        </Text>
        <Text weight="600" color="#F3C9B8" style={styles.body} align="center">
          Your longest streak. And {data.fullDays.toLocaleString()} {data.fullDays === 1 ? 'day' : 'days'} with all five prayers in total.
        </Text>
      </Animated.View>
    </View>
  );
}

const PRAYER_ROWS = [
  ['fajr', 'Fajr'],
  ['dhuhr', 'Dhuhr'],
  ['asr', 'Asr'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isha'],
] as const;

function Months({ data, width }: { data: Wrapped; width: number }) {
  const year = data.mode === 'year';
  const best = bestMonth(data);
  const chartH = 190;
  if (year && best) {
    const max = Math.max(...data.months.map((m) => m.n), 1);
    const barW = Math.floor((width - 48 - 11 * 6) / 12);
    const all = Array.from({ length: 12 }, (_, m) => data.months.find((x) => x.month.getMonth() === m)?.n ?? 0);
    return (
      <View style={styles.fill}>
        <Animated.View entering={FadeInDown.duration(500)}>
          <Text weight="800" color={GOLD} style={styles.kicker}>
            YOUR STRONGEST MONTH
          </Text>
          <Text color="#FFFFFF" style={styles.hero}>
            {best.month.toLocaleDateString('en-GB', { month: 'long' })}
          </Text>
          <Text weight="600" color={SOFT} style={styles.body}>
            {best.n.toLocaleString()} prayers on time. Here’s how your year grew.
          </Text>
        </Animated.View>
        <View style={styles.grow} />
        <View style={[styles.chart, { height: chartH + 24 }]}>
          {all.map((n, m) => (
            <View key={m} style={styles.chartCol}>
              <GrowBar height={Math.max(4, (n / max) * chartH)} width={barW} delay={300 + m * 70} color={best.month.getMonth() === m ? GOLD : 'rgba(247,210,122,0.38)'} />
              <Text weight="800" color={best.month.getMonth() === m ? GOLD : SOFT} style={styles.chartLabel}>
                {'JFMAMJJASOND'[m]}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  // Ramadan: on time per prayer.
  const days = data.days.length || 1;
  const top = PRAYER_ROWS.reduce((a, [k]) => (data.perPrayer[k] > data.perPrayer[a] ? k : a), 'fajr' as (typeof PRAYER_ROWS)[number][0]);
  return (
    <View style={styles.fill}>
      <Animated.View entering={FadeInDown.duration(500)}>
        <Text weight="800" color={GOLD} style={styles.kicker}>
          YOUR MOST FAITHFUL PRAYER
        </Text>
        <Text color="#FFFFFF" style={styles.hero}>
          {PRAYER_ROWS.find(([k]) => k === top)?.[1]}
        </Text>
        <Text weight="600" color={SOFT} style={styles.body}>
          On time {data.perPrayer[top]} of {days} days this Ramadan.
        </Text>
      </Animated.View>
      <View style={styles.grow} />
      <View style={[styles.chart, { height: chartH + 24 }]}>
        {PRAYER_ROWS.map(([k, label], i) => (
          <View key={k} style={styles.chartCol}>
            <GrowBar height={Math.max(4, (data.perPrayer[k] / days) * chartH)} width={40} delay={300 + i * 120} color={k === top ? GOLD : 'rgba(247,210,122,0.38)'} radius={12} />
            <Text weight="800" color={k === top ? GOLD : SOFT} style={styles.chartLabel}>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Saff({ data }: { data: Wrapped }) {
  const tiles = [
    { value: data.friends, label: data.friends === 1 ? 'friend in your saff' : 'friends in your saff', emoji: '🤝' },
    { value: data.duasMade, label: 'duas you made for them', emoji: '🤲' },
    { value: data.duasReceived, label: 'duas made for you', emoji: '💛' },
    { value: data.nudgesSent, label: 'gentle nudges to pray', emoji: '🔔' },
  ].filter((t) => t.value > 0);
  return (
    <View style={styles.fill}>
      <Animated.View entering={FadeInDown.duration(500)}>
        <Text weight="800" color={GOLD} style={styles.kicker}>
          YOU DIDN’T PRAY ALONE
        </Text>
        <Text color="#FFFFFF" style={styles.heroSm}>
          Your saff held you, and you held them.
        </Text>
      </Animated.View>
      <View style={styles.tiles}>
        {tiles.map((t, i) => (
          <Animated.View key={t.label} entering={FadeInDown.duration(500).delay(350 + i * 180)} style={styles.tile}>
            <Text style={styles.tileEmoji}>{t.emoji}</Text>
            <TileNumber value={t.value} delay={450 + i * 220} />
            <Text weight="700" color={SOFT} style={styles.tileLabel}>
              {t.label}
            </Text>
          </Animated.View>
        ))}
      </View>
      <Animated.View entering={FadeIn.duration(600).delay(1500)}>
        <Text weight="600" color={SOFT} style={styles.body}>
          “The believers are like one body.” (Bukhari &amp; Muslim)
        </Text>
      </Animated.View>
    </View>
  );
}

function TileNumber({ value, delay }: { value: number; delay: number }) {
  const n = useCountUp(value, 1100, delay);
  return (
    <Text color="#FFFFFF" style={styles.tileValue} tabular>
      {n.toLocaleString()}
    </Text>
  );
}

function MadeUp({ data }: { data: Wrapped }) {
  const n = useCountUp(data.madeUp, 1200, 400);
  return (
    <View style={[styles.fill, styles.center]}>
      <Animated.View entering={FadeIn.duration(600)}>
        <Noor pose="flower" height={130} />
      </Animated.View>
      <Text color="#FFFFFF" style={styles.huge} align="center" tabular>
        {n.toLocaleString()}
      </Text>
      <Animated.View entering={FadeInDown.duration(500).delay(400)}>
        <Text weight="700" color="#FFFFFF" style={styles.title} align="center">
          {data.madeUp === 1 ? 'prayer made up' : 'prayers made up'}
        </Text>
        <Text weight="600" color={SOFT} style={styles.body} align="center">
          Late, but never left behind. Coming back is part of the path.
        </Text>
      </Animated.View>
    </View>
  );
}

function Final({ data, width, height }: { data: Wrapped; width: number; height: number }) {
  const insets = useSafeAreaInsets();
  const ref = useRef<WrappedHandle>(null);
  const [sharing, setSharing] = useState(false);
  const scale = Math.min((width - 64) / WRAP_W, (height - insets.top - insets.bottom - 240) / WRAP_H, 1);

  const share = async () => {
    const parts = [`${data.onTime.toLocaleString()} ${data.onTime === 1 ? 'prayer' : 'prayers'} on time`];
    if (data.perPrayer.fajr > 1) parts.push(`${data.perPrayer.fajr.toLocaleString()} Fajrs`);
    if (data.longestStreak > 1) parts.push(`${data.longestStreak} days in a row`);
    const text = `My ${data.title} in Saff: ${parts.join(', ')} 🌙 Pray with me on Saff`;
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      Share.share({ message: text }).catch(() => {});
      return;
    }
    setSharing(true);
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: WRAP_W * 3, height: WRAP_H * 3 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Share your ${data.title} in Saff` });
    } catch {
      Share.share({ message: text }).catch(() => {});
    }
    setSharing(false);
  };

  return (
    <View style={[styles.fill, styles.finalWrap]}>
      <Animated.View entering={FadeIn.duration(500)} style={{ width: WRAP_W * scale, height: WRAP_H * scale }}>
        <View style={[styles.preview, { transform: [{ scale }] }]}>
          <WrappedShareCard ref={ref} data={data} />
        </View>
      </Animated.View>
      <Animated.View entering={FadeInUp.duration(500).delay(300)} style={styles.actions}>
        <ClayButton title={Platform.OS === 'web' ? 'Share' : 'Share to your story'} loading={sharing} onPress={share} style={styles.btn} />
        <Text weight="600" color={SOFT} style={styles.note} align="center">
          {data.mode === 'ramadan' ? 'May Allah accept it all, and let us reach the next Ramadan.' : 'May Allah accept every prayer, and make next year even closer to Him.'}
        </Text>
      </Animated.View>
    </View>
  );
}

function Empty({ mode }: { mode: WrappedMode }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const fullH = Math.max(height, Dimensions.get('screen').height);
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Sky name="night" width={width} height={fullH} id="empty" />
      <Stars width={width} height={fullH} />
      <View style={[styles.emptyBody, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
        <Noor pose="sleep" height={120} />
        <Text color="#FFFFFF" style={styles.heroSm} align="center">
          {mode === 'ramadan' ? 'Your Ramadan story is waiting' : 'Your year is still being written'}
        </Text>
        <Text weight="600" color={SOFT} style={styles.body} align="center">
          Scan your prayers on time and your {mode === 'ramadan' ? 'Ramadan' : 'year'} in Saff will appear here, ready to share.
        </Text>
        <ClayButton title="Back" tone="light" onPress={() => router.back()} style={styles.btn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#081A24' },
  slide: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  centerSelf: { alignSelf: 'center' },
  grow: { flex: 1, minHeight: 20 },
  chrome: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12, gap: 10 },
  bars: { flexDirection: 'row', gap: 4 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  barFill: { height: 3, borderRadius: 2, backgroundColor: '#FFFFFF' },
  chromeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 6 },
  brandSmall: { fontSize: 14, lineHeight: 18 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  chromeLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flip: { transform: [{ rotate: '180deg' }] },
  kicker: { fontSize: 13, lineHeight: 17, letterSpacing: 1.8 },
  hero: { fontSize: 54, lineHeight: 60, letterSpacing: -2, fontFamily: 'Nunito_900Black', marginTop: 4 },
  heroSm: { fontSize: 30, lineHeight: 36, letterSpacing: -0.8, fontFamily: 'Nunito_900Black', marginTop: 6 },
  huge: { fontSize: 96, lineHeight: 104, letterSpacing: -4, fontFamily: 'Nunito_900Black', marginTop: 4 },
  title: { fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  body: { fontSize: 16, lineHeight: 23, marginTop: 8 },
  horizon: { position: 'absolute', left: -24, right: -24 },
  noorOnMasjid: { position: 'absolute', width: 100, alignItems: 'center' },
  sunWrap: { position: 'absolute', alignSelf: 'center', left: 0, right: 0, alignItems: 'center' },
  monthLabel: { fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'center', marginTop: 4 },
  legendDot: { width: 12, height: 12, borderRadius: 4 },
  legendText: { fontSize: 11.5, lineHeight: 14 },
  flame: { width: 150, height: 150 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 30 },
  chartCol: { alignItems: 'center', gap: 8 },
  chartLabel: { fontSize: 12, lineHeight: 15 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 28 },
  tile: { width: '47%', flexGrow: 1, padding: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', gap: 2 },
  tileEmoji: { fontSize: 26, lineHeight: 32 },
  tileValue: { fontSize: 38, lineHeight: 44, letterSpacing: -1, fontFamily: 'Nunito_900Black' },
  tileLabel: { fontSize: 13.5, lineHeight: 18 },
  finalWrap: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  preview: { width: WRAP_W, height: WRAP_H, transformOrigin: 'top left', borderRadius: 28, overflow: 'hidden', boxShadow: '0 24px 60px rgba(0,0,0,0.45)' },
  actions: { alignSelf: 'stretch', gap: 12 },
  btn: { alignSelf: 'stretch' },
  note: { fontSize: 13.5, lineHeight: 19 },
  emptyBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
});
