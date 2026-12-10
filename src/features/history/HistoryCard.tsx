import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Noor } from '@/components/clay/ClayScene';
import { Card } from '@/components/ui/Card';
import { Gradient } from '@/components/ui/Gradient';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useToday } from '@/features/today/TodayProvider';
import { currentPrayerDayKey } from '@/features/prayer/times';
import { DEV_PREVIEW } from '@/lib/devPreview';
import { localDateKey } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

type Day = { day: string; sent: number; paused: boolean };

const FLAME = require('@/assets/images/clay/icon-flame.png');

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Day verdicts walking back in time: one missed prayer a day is forgiven (grace). */
type Verdict = 'full' | 'paused' | 'grace' | 'no';

function verdict(d: Day | undefined): Verdict {
  if (!d) return 'no';
  if (d.sent >= 5) return 'full';
  if (d.paused) return 'paused';
  if (d.sent === 4) return 'grace';
  return 'no';
}

/** Days in a row with all five on time. Paused days keep it going; one miss a day is forgiven. */
export function personalStreak(days: Day[], todayKey: string) {
  const map = new Map(days.map((d) => [d.day, d]));
  let n = 0;
  const today = map.get(todayKey);
  if (today && today.sent >= 4) n++;
  let cursor = addDays(new Date(`${todayKey}T00:00:00`), -1);
  for (let i = 0; i < 4000; i++) {
    const key = localDateKey(cursor);
    const v = verdict(map.get(key));
    if (v === 'no') break;
    if (v !== 'paused') n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** Yesterday used the week's grace: remind gently to make the prayer up. */
export function missedYesterday(days: Day[], todayKey: string) {
  const y = localDateKey(addDays(new Date(`${todayKey}T00:00:00`), -1));
  const d = days.find((x) => x.day === y);
  return !!d && !d.paused && d.sent === 4;
}

function bestStreak(days: Day[]) {
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (d.sent >= 5) run++;
    else if (d.paused) continue;
    else if (d.sent === 4) run++;
    else run = 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Sample history for the web dev preview: 41 days, one with a missed prayer. */
function devDays(todayKey: string, sentToday: number): Day[] {
  const end = new Date(`${todayKey}T00:00:00`);
  return Array.from({ length: 42 }, (_, i) => {
    const k = localDateKey(addDays(end, i - 41));
    return { day: k, sent: i === 41 ? sentToday : i === 39 ? 4 : 5, paused: false };
  });
}

// The last history per account, so You shows it at once when opened again.
let lastHistory: { userId: string; days: Day[] } | null = null;

/** Your own prayer history (private): the last year or so of days, plus your streak and best. */
export function useMyHistory() {
  const { session } = useAuth();
  const { sent } = useToday();
  const userId = session?.user.id ?? null;
  const [fetched, setFetched] = useState<Day[] | null>(() => (userId && lastHistory?.userId === userId ? lastHistory.days : null));
  const sentCount = Object.keys(sent).length;

  useEffect(() => {
    if (!userId) return;
    const since = localDateKey(addDays(new Date(), -400));
    supabase.rpc('my_history', { since }).then(({ data }) => {
      if (!data) return;
      const days = (data as { day: string; sent: number; paused: boolean }[]).map((r) => ({ day: r.day, sent: r.sent, paused: r.paused }));
      lastHistory = { userId, days };
      setFetched(days);
    });
  }, [userId, sentCount]);

  const todayKey = currentPrayerDayKey();
  const days = !userId && DEV_PREVIEW ? devDays(todayKey, sentCount) : fetched;
  return {
    days,
    loaded: days !== null,
    todayKey,
    streak: days ? personalStreak(days, todayKey) : 0,
    best: days ? bestStreak(days) : 0,
  };
}

/** The big warm streak card: flame, days in a row, best, and Noor cheering. */
export function StreakCard({ streak, best }: { streak: number; best: number }) {
  const reduce = useReducedMotion();
  const flick = useSharedValue(0);
  useEffect(() => {
    if (reduce || streak === 0) return;
    flick.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(flick);
  }, [flick, reduce, streak]);
  const flame = useAnimatedStyle(() => ({ transform: [{ scale: 1 + flick.get() * 0.08 }, { rotate: `${flick.get() * 3}deg` }] }));

  return (
    <View style={styles.streak} accessible accessibilityLabel={`${streak} day streak, best ${Math.max(best, streak)}`}>
      <Gradient colors={['#FFF6DC', '#FFE7B0']} angle={120} />
      <Animated.View style={[styles.flameWrap, flame, streak === 0 && styles.off]}>
        <Image source={FLAME} style={styles.flame} contentFit="contain" />
      </Animated.View>
      <View>
        <Text style={styles.streakNum} weight="800" tabular>
          {streak}
        </Text>
        <Text variant="subhead" weight="600" color="#8A6516">
          day streak · best {Math.max(best, streak)}
        </Text>
      </View>
      <View style={styles.noor} pointerEvents="none">
        <Noor pose={streak > 0 ? 'cheer' : 'idle'} height={120} />
      </View>
    </View>
  );
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** This week as seven rings: gold with a tick for a full day, green arc for part of one. */
export function WeekCard({ days, todayKey }: { days: Day[] | null; todayKey: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const end = new Date(`${todayKey}T00:00:00`);
  const byKey = new Map((days ?? []).map((d) => [d.day, d]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(end, i - 6);
    const key = localDateKey(date);
    const d = byKey.get(key);
    return { key, date, sent: d?.sent ?? 0, paused: !!d?.paused && (d?.sent ?? 0) < 5, today: key === todayKey };
  });
  const sel = week.find((w) => w.key === picked);

  return (
    <View style={styles.weekWrap}>
      <Card style={styles.week}>
        {week.map((w) => (
          <PressableScale
            key={w.key}
            haptic="none"
            pressedScale={0.9}
            onPress={() => setPicked((p) => (p === w.key ? null : w.key))}
            accessibilityLabel={`${w.today ? 'Today' : WEEKDAY[w.date.getDay()]}: ${w.paused ? 'paused' : `${w.sent} of 5`}`}
            style={styles.day}>
            <Ring sent={w.sent} paused={w.paused} />
            <Text style={styles.dayLabel} weight="600" color={w.key === picked ? colors.accentStrong : colors.textSecondary}>
              {w.today ? 'Today' : WEEKDAY[w.date.getDay()]}
            </Text>
          </PressableScale>
        ))}
      </Card>
      {sel ? (
        <Text variant="footnote" color={colors.textSecondary} style={styles.note}>
          {`${sel.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })} · ${sel.paused ? 'Paused' : `${sel.sent} of 5 on time`}`}
        </Text>
      ) : null}
      {days && missedYesterday(days, todayKey) ? (
        <View style={styles.qada}>
          <Text variant="footnote" weight="600" color={colors.accentStrong}>
            Your streak is safe
          </Text>
          <Text variant="footnote" color={colors.textSecondary}>
            You missed one prayer yesterday. One missed prayer a day won’t break your streak, but the prayer itself is still owed: pray it as qada today.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const R = 17;
const STROKE = 5;
const C = 2 * Math.PI * (R - STROKE / 2);

function Ring({ sent, paused }: { sent: number; paused: boolean }) {
  if (sent >= 5) {
    return (
      <View style={styles.ring}>
        {/* A vector circle: Android can drop a View's round corners when it redraws, leaving a square. */}
        <Svg pointerEvents="none" width={R * 2} height={R * 2} style={StyleSheet.absoluteFill}>
          <Circle cx={R} cy={R} r={R} fill="#F9CF5A" />
        </Svg>
        <Text style={styles.tick} weight="800" color="#7A4E00">
          ✓
        </Text>
      </View>
    );
  }
  const p = paused ? 0 : sent / 5;
  return (
    <View style={styles.ring}>
      <Svg width={R * 2} height={R * 2}>
        <Circle cx={R} cy={R} r={R - STROKE / 2} stroke={paused ? '#E7E3EE' : '#E6EBE1'} strokeWidth={STROKE} fill="none" />
        {p > 0 ? (
          <Circle
            cx={R}
            cy={R}
            r={R - STROKE / 2}
            stroke="#1F8A59"
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${C * p} ${C}`}
            transform={`rotate(-90 ${R} ${R})`}
          />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 26,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#FFEFC6',
    boxShadow: '0 1px 0 rgba(255,255,255,0.8) inset, 0 6px 18px rgba(122,78,0,0.10)',
  },
  flameWrap: { marginRight: 10, transformOrigin: 'bottom' },
  off: { opacity: 0.4 },
  flame: { width: 38, height: 44 },
  streakNum: { fontSize: 46, lineHeight: 48, color: '#7A4E00' },
  noor: { position: 'absolute', right: 14, bottom: -12 },
  weekWrap: { gap: 8 },
  week: { flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 10, borderRadius: 26 },
  day: { flex: 1, alignItems: 'center', gap: 5 },
  dayLabel: { fontSize: 12, lineHeight: 15 },
  ring: { width: R * 2, height: R * 2, borderRadius: R, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 15, lineHeight: 18 },
  note: { paddingHorizontal: 8 },
  qada: { gap: 2, padding: 14, borderRadius: 18, backgroundColor: colors.accentSoft },
});
