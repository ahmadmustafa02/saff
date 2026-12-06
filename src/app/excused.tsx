import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { dayOfPause, pauseLength, useExcused, type PauseKind } from '@/features/excused/ExcusedProvider';
import { useSettings } from '@/features/settings/SettingsProvider';
import { colors, radius, space } from '@/theme/tokens';

const LAVENDER = '#EEE9F6';
const PURPLE = '#5B4290';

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
  const haidMax = hanafi ? 10 : 15;
  const nifasMax = hanafi ? 40 : 60;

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

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.backIcon}>
            <Icon name="chevron" color={colors.text} size={18} strokeWidth={2.2} />
          </View>
        </PressableScale>
        <Text variant="headline">Excused mode</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xxl }]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Icon name="moon" color={PURPLE} size={26} strokeWidth={1.8} />
          </View>
          <Text variant="title2" align="center">
            {current ? 'Your streaks are paused' : 'Pause without breaking'}
          </Text>
          <Text variant="subhead" color={colors.textSecondary} align="center" style={styles.heroBody}>
            On days you don’t pray, streaks pause instead of breaking. Your saff only sees “Paused”, never why.
          </Text>
        </View>

        {current ? (
          <Animated.View entering={FadeIn.duration(220)}>
            <Card style={styles.status}>
              <View style={styles.statusHead}>
                <View>
                  <Text variant="footnote" weight="600" color={PURPLE}>
                    {current.kind === 'haid' ? 'Period' : 'After childbirth (nifas)'}
                  </Text>
                  <Text variant="title2">
                    Day {day} <Text variant="title2" color={colors.textSecondary}>of {total}</Text>
                  </Text>
                </View>
                <View style={styles.pausedPill}>
                  <Text variant="caption" weight="600" color={PURPLE}>
                    Paused
                  </Text>
                </View>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(100, (day / total) * 100)}%` }]} />
              </View>
              <Text variant="footnote" color={colors.textSecondary}>
                Ends by itself after {total} days, the {school} maximum. If bleeding continues past that, it’s istihada and prayer is due again.
              </Text>
              <Button title="It has ended, I’m praying again" loading={busy === 'end'} onPress={() => run('end')} />
            </Card>
          </Animated.View>
        ) : (
          <View style={styles.choices}>
            <Choice title="Period (haid)" body={`Pauses for up to ${haidMax} days`} loading={busy === 'haid'} onPress={() => run('haid')} />
            <Choice title="After childbirth (nifas)" body={`Pauses for up to ${nifasMax} days`} loading={busy === 'nifas'} onPress={() => run('nifas')} />
            {lastEnded ? (
              <Text variant="footnote" color={colors.textSecondary} align="center">
                Your last period ended on {new Date(`${lastEnded}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.
              </Text>
            ) : null}
          </View>
        )}

        <Card style={styles.rules}>
          <Text variant="subhead" weight="600">
            How it works · {school}
          </Text>
          <Rule text={`A period lasts ${haidMin} to ${haidMax} days, with at least 15 days of purity before the next one.`} />
          <Rule text={`Nifas lasts up to ${nifasMax} days.`} />
          <Rule text="The reason stays on your phone. The server only knows the dates you were paused." />
          <Text variant="caption" color={colors.textSecondary} style={styles.note}>
            Based on common fiqh rulings. Ask a scholar you trust about your own situation.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}

function Choice({ title, body, loading, onPress }: { title: string; body: string; loading: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={title} disabled={loading} onPress={onPress} pressedScale={0.98} style={styles.choice}>
      <View style={styles.choiceIcon}>
        <Icon name="moon" color={PURPLE} size={18} strokeWidth={2} />
      </View>
      <View style={styles.flex1}>
        <Text variant="body" weight="600">
          {title}
        </Text>
        <Text variant="footnote" color={colors.textSecondary}>
          {loading ? 'Pausing…' : body}
        </Text>
      </View>
      <Icon name="chevron" color={colors.textSecondary} size={16} strokeWidth={2.2} />
    </PressableScale>
  );
}

function Rule({ text }: { text: string }) {
  return (
    <View style={styles.rule}>
      <View style={styles.ruleDot} />
      <Text variant="footnote" color={colors.textSecondary} style={styles.flex1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  round: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 44 },
  backIcon: { transform: [{ rotate: '180deg' }] },
  body: { padding: space.lg, gap: space.xl },
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.sm },
  heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: LAVENDER, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  heroBody: { maxWidth: 320 },
  status: { padding: space.lg, gap: space.md },
  statusHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  pausedPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: LAVENDER },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.ringTrack, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#8A72C2' },
  choices: { gap: space.md },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface },
  choiceIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: LAVENDER, alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1, minWidth: 0 },
  rules: { padding: space.lg, gap: space.md },
  rule: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  ruleDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#8A72C2', marginTop: 7 },
  note: { marginTop: space.xs },
});
