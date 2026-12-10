import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { dayOfPause, maxPauseDays, pauseLength, useExcused, type PauseKind } from '@/features/excused/ExcusedProvider';
import { useSettings } from '@/features/settings/SettingsProvider';

const INK = '#14323B';
const SUB = '#626D69';
const LAVENDER = '#EEE9F6';
const PURPLE = '#5B4290';
const VIOLET = '#8A72C2';
const CLAY = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

/** Private excused mode for sisters (haid and nifas), with madhab limits. */
export default function ExcusedScreen() {
  const insets = useSafeAreaInsets();
  const { current, lastEnded, start, end } = useExcused();
  const { settings } = useSettings();
  const toast = useToast();
  const [busy, setBusy] = useState<PauseKind | 'end' | null>(null);

  const hanafi = settings.madhab === 'hanafi';
  const school = hanafi ? 'Hanafi' : 'Shafi‘i, Maliki, Hanbali';
  const haidMin = hanafi ? 3 : 1;
  const haidMax = maxPauseDays('haid', settings.madhab);
  const nifasMax = maxPauseDays('nifas', settings.madhab);

  const run = async (what: PauseKind | 'end') => {
    setBusy(what);
    try {
      if (what === 'end') {
        const days = current ? dayOfPause(current) - 1 : 0;
        await end();
        toast.show({
          message:
            days === 0
              ? 'Pause cancelled. Today counts as a normal day.'
              : current?.kind === 'haid' && days < haidMin
                ? `Paused for less than ${haidMin} days, so it isn’t counted as haid. Those prayers should be made up.`
                : 'Welcome back. Your streaks carry on from today.',
        });
      } else {
        await start(what);
        toast.show({ message: 'Paused. Your streaks are safe.' });
      }
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Something went wrong' });
    }
    setBusy(null);
  };

  const day = current ? dayOfPause(current) : 0;
  const total = current ? pauseLength(current) : 1;
  const label = current?.kind === 'haid' ? 'Period' : current?.kind === 'nifas' ? 'After childbirth (nifas)' : 'Excused';

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.back}>
            <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
          </View>
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeIn.duration(320)} style={styles.hero}>
          <View style={styles.stage}>
            <View style={styles.glow} />
            <Noor pose="sleep" height={104} />
          </View>
          <Text style={styles.h1} weight="800" color={INK} align="center" accessibilityRole="header">
            {current ? 'Your streaks are paused' : 'Excused mode'}
          </Text>
          <Text style={styles.intro} weight="600" color={SUB} align="center">
            On days you don’t pray, streaks pause instead of breaking. Your saff only sees “Paused”, never why.
          </Text>
        </Animated.View>

        {current ? (
          <Animated.View entering={FadeInDown.delay(80).duration(340)} style={styles.card}>
            <View style={styles.statusHead}>
              <View style={styles.flex}>
                <Text style={styles.kicker} weight="800" color={PURPLE}>
                  {label}
                </Text>
                <Text style={styles.big} weight="800" color={INK}>
                  Day {day}{' '}
                  <Text style={styles.big} weight="800" color="#A3ABA7">
                    of {total}
                  </Text>
                </Text>
              </View>
              <View style={styles.pill}>
                <Text style={styles.pillText} weight="800" color={PURPLE}>
                  Paused
                </Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (day / total) * 100)}%` }]} />
            </View>
            <Text style={styles.p} weight="500" color={SUB}>
              Ends by itself after {total} days, the most it can last. If bleeding continues past that, it’s istihada and prayer is due again.
            </Text>
            <ClayButton title="It has ended, I’m praying again" loading={busy === 'end'} onPress={() => run('end')} />
          </Animated.View>
        ) : (
          <View style={styles.choices}>
            <Choice delay={80} title="Period (haid)" body={`Pauses for up to ${haidMax} days`} loading={busy === 'haid'} onPress={() => run('haid')} />
            <Choice
              delay={130}
              title="After childbirth (nifas)"
              body={`Pauses for up to ${nifasMax} days`}
              loading={busy === 'nifas'}
              onPress={() => run('nifas')}
            />
            {lastEnded ? (
              <Text style={styles.small} weight="600" color={SUB} align="center">
                Your last period ended on {new Date(`${lastEnded}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.
              </Text>
            ) : null}
          </View>
        )}

        <Animated.View entering={FadeInDown.delay(180).duration(340)} style={styles.card}>
          <Text style={styles.h2} weight="800" color={INK}>
            How it works · {school}
          </Text>
          <Rule text={`A period lasts ${haidMin} to ${haidMax} days, with at least 15 days of purity before the next one.`} />
          <Rule text={`Nifas lasts up to ${nifasMax} days.`} />
          <Rule text="Whether it’s a period or nifas stays on your phone. The server only knows the dates you were paused." />
          <Text style={styles.note} weight="500" color="#8C9792">
            Based on common fiqh rulings. Ask a scholar you trust about your own situation.
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

function Choice({ title, body, loading, delay, onPress }: { title: string; body: string; loading: boolean; delay: number; onPress: () => void }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(340)}>
      <PressableScale accessibilityRole="button" accessibilityLabel={title} disabled={loading} onPress={onPress} pressedScale={0.98} style={styles.choice}>
        <View style={styles.choiceIcon}>
          <Icon name="moon" color={PURPLE} size={20} strokeWidth={2} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.h2} weight="800" color={INK}>
            {title}
          </Text>
          <Text style={styles.small} weight="600" color={SUB}>
            {loading ? 'Pausing…' : body}
          </Text>
        </View>
        <Icon name="chevron" color="#A3ABA7" size={16} strokeWidth={2.4} />
      </PressableScale>
    </Animated.View>
  );
}

function Rule({ text }: { text: string }) {
  return (
    <View style={styles.rule}>
      <View style={styles.dot} />
      <Text style={[styles.p, styles.flex]} weight="500" color={SUB}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  top: { paddingHorizontal: 18 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: CLAY },
  back: { transform: [{ rotate: '180deg' }] },
  body: { paddingHorizontal: 18, gap: 14 },
  hero: { alignItems: 'center', gap: 6, marginBottom: 6 },
  stage: { width: 150, height: 122, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 2, width: 118, height: 118, borderRadius: 59, backgroundColor: LAVENDER },
  h1: { fontSize: 28, lineHeight: 34, letterSpacing: -0.4, marginTop: 6 },
  intro: { fontSize: 15.5, lineHeight: 21, maxWidth: 330 },
  card: { padding: 18, gap: 14, borderRadius: 26, borderCurve: 'continuous', backgroundColor: '#FFFFFF', boxShadow: CLAY },
  statusHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  kicker: { fontSize: 13.5, lineHeight: 18 },
  big: { fontSize: 28, lineHeight: 34 },
  pill: { height: 28, paddingHorizontal: 12, borderRadius: 14, justifyContent: 'center', backgroundColor: LAVENDER },
  pillText: { fontSize: 12.5, lineHeight: 16 },
  track: { height: 10, borderRadius: 5, backgroundColor: '#EEF1EA', overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: VIOLET },
  choices: { gap: 12 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: CLAY,
  },
  choiceIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: LAVENDER, alignItems: 'center', justifyContent: 'center' },
  h2: { fontSize: 17, lineHeight: 22 },
  p: { fontSize: 14.5, lineHeight: 21 },
  small: { fontSize: 13.5, lineHeight: 18 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: VIOLET, marginTop: 7 },
  note: { fontSize: 12.5, lineHeight: 17 },
});
