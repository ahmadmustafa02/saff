import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { estimate, QADA_LABEL, QADA_PRAYERS, type Counts, type QadaPrayer } from '@/features/qada/qada';
import { fontFamily } from '@/theme/fonts';

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const MINT = '#E6F3EA';
const CLAY = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

const SHARES = [
  { label: 'All of them', value: 1 },
  { label: 'Most', value: 0.75 },
  { label: 'About half', value: 0.5 },
  { label: 'A few', value: 0.25 },
];

type Step = 'intro' | 'calc' | 'numbers';

/** First time: a gentle intro, an optional calculator, then the numbers to start from (editable). */
export function QadaSetup({
  sister,
  hanafi,
  initial,
  onStart,
}: {
  sister: boolean;
  hanafi: boolean;
  /** When editing: the current numbers, straight to the last step. */
  initial?: { owed: Counts; witr: boolean };
  onStart: (owed: Counts, witr: boolean) => void;
}) {
  const [step, setStep] = useState<Step>(initial ? 'numbers' : 'intro');
  const [years, setYears] = useState(1);
  const [months, setMonths] = useState(0);
  const [share, setShare] = useState(1);
  const [period, setPeriod] = useState(sister ? 6 : 0);
  const [witr, setWitr] = useState(initial?.witr ?? hanafi);
  const [owed, setOwed] = useState<Counts>(
    initial?.owed ?? {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
      witr: 0,
    },
  );

  const each = estimate({
    years,
    months,
    share,
    periodDays: sister ? period : 0,
  });
  const prayers = QADA_PRAYERS.filter((p) => p !== 'witr' || witr);
  const total = prayers.reduce((n, p) => n + owed[p], 0);

  if (step === 'intro') {
    return (
      <Animated.View entering={FadeIn.duration(300)} style={styles.wrap}>
        <View style={styles.hero}>
          <View style={styles.glow} />
          <Noor pose="flower" height={120} />
        </View>
        <Text style={styles.h1} weight="800" color={INK} align="center">
          Make up missed prayers, one at a time
        </Text>
        <Text style={styles.lead} weight="600" color={SUB} align="center">
          Years of missed prayers can feel too heavy to start. Saff breaks it into a small daily step and keeps count for you.
        </Text>
        <View style={styles.quote}>
          <Text style={styles.quoteText} weight="700" color="#5B4A22" align="center">
            “Indeed, Allah loves those who constantly turn back to Him.”
          </Text>
          <Text variant="caption" weight="700" color="#9A7B3E" align="center">
            Al-Baqarah 2:222
          </Text>
        </View>
        <View style={styles.actions}>
          <ClayButton title="Work it out for me" onPress={() => setStep('calc')} />
          <ClayButton title="I know my numbers" tone="light" onPress={() => setStep('numbers')} />
        </View>
        <Text variant="footnote" weight="600" color={SUB} align="center">
          🔒 Kept only on this phone. Not even your saff sees it.
        </Text>
      </Animated.View>
    );
  }

  if (step === 'calc') {
    return (
      <Animated.View entering={FadeIn.duration(260)} style={styles.wrap}>
        <Text style={styles.h2} weight="800" color={INK}>
          How long did you not pray?
        </Text>
        <Text variant="subhead" color={SUB}>
          From when prayer became due (puberty) until you started praying regularly. A rough guess is fine.
        </Text>
        <View style={styles.card}>
          <Stepper label="Years" value={years} min={0} max={60} onChange={setYears} />
          <View style={styles.divider} />
          <Stepper label="Months" value={months} min={0} max={11} onChange={setMonths} />
        </View>

        <Text style={styles.h3} weight="800" color={INK}>
          In that time, how many did you miss?
        </Text>
        <View style={styles.chips}>
          {SHARES.map((s) => (
            <Chip key={s.label} label={s.label} on={share === s.value} onPress={() => setShare(s.value)} />
          ))}
        </View>

        {sister ? (
          <>
            <Text style={styles.h3} weight="800" color={INK}>
              Period days in a month, on average
            </Text>
            <View style={styles.card}>
              <Stepper label="Days" value={period} min={0} max={15} onChange={setPeriod} hint="Prayers aren’t owed for these days" />
            </View>
          </>
        ) : null}

        <View style={[styles.card, styles.row]}>
          <View style={styles.flex}>
            <Text variant="headline" color={INK}>
              Count Witr too
            </Text>
            <Text variant="footnote" color={SUB}>
              {hanafi ? 'Wajib in the Hanafi school' : 'Sunnah in most schools, so usually off'}
            </Text>
          </View>
          <Switch value={witr} onValueChange={setWitr} trackColor={{ true: GREEN, false: '#D9D9D4' }} thumbColor="#FFFFFF" />
        </View>

        <View style={styles.result}>
          <Text variant="footnote" weight="700" color={GREEN}>
            ABOUT
          </Text>
          <Text style={styles.resultBig} weight="800" color={INK} tabular>
            {each.toLocaleString()}
          </Text>
          <Text variant="subhead" weight="700" color={SUB}>
            of each prayer · {(each * (witr ? 6 : 5)).toLocaleString()} in all
          </Text>
        </View>
        <ClayButton
          title="Use these numbers"
          disabled={each === 0}
          onPress={() => {
            setOwed({
              fajr: each,
              dhuhr: each,
              asr: each,
              maghrib: each,
              isha: each,
              witr: witr ? each : 0,
            });
            setStep('numbers');
          }}
        />
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.wrap}>
      <Text style={styles.h2} weight="800" color={INK}>
        {initial ? 'Edit your numbers' : 'Your numbers'}
      </Text>
      <Text variant="subhead" color={SUB}>
        How many of each prayer you owe. Change any of them; you can edit again later.
      </Text>
      <View style={styles.card}>
        {prayers.map((p, i) => (
          <Animated.View key={p} entering={FadeInDown.duration(260).delay(i * 40)}>
            {i ? <View style={styles.divider} /> : null}
            <NumberRow label={QADA_LABEL[p]} value={owed[p]} onChange={(v) => setOwed((o) => ({ ...o, [p]: v }))} />
          </Animated.View>
        ))}
      </View>
      {/* Shown when editing too, so Witr can be added or dropped later. */}
      <View style={[styles.card, styles.row]}>
        <View style={styles.flex}>
          <Text variant="headline" color={INK}>
            Count Witr too
          </Text>
          <Text variant="footnote" color={SUB}>
            {hanafi ? 'Wajib in the Hanafi school' : 'Sunnah in most schools'}
          </Text>
        </View>
        <Switch value={witr} onValueChange={setWitr} trackColor={{ true: GREEN, false: '#D9D9D4' }} thumbColor="#FFFFFF" />
      </View>
      <ClayButton
        title={initial ? 'Save' : `Start · ${total.toLocaleString()} prayers`}
        disabled={total === 0}
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onStart(owed, witr);
        }}
      />
      {!initial ? (
        <Text variant="footnote" weight="600" color={SUB} align="center">
          🔒 Kept only on this phone.
        </Text>
      ) : null}
    </Animated.View>
  );
}

function Stepper({ label, value, min, max, onChange, hint }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: string }) {
  const set = (v: number) => {
    const next = Math.max(min, Math.min(max, v));
    if (next !== value) Haptics.selectionAsync();
    onChange(next);
  };
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text variant="headline" color={INK}>
          {label}
        </Text>
        {hint ? (
          <Text variant="footnote" color={SUB}>
            {hint}
          </Text>
        ) : null}
      </View>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Fewer ${label.toLowerCase()}`} haptic="none" onPress={() => set(value - 1)} style={[styles.stepBtn, value <= min && styles.off]}>
        <Text style={styles.stepSign} weight="800" color={GREEN}>
          −
        </Text>
      </PressableScale>
      <Text style={styles.stepValue} weight="800" color={INK} align="center" tabular>
        {value}
      </Text>
      <PressableScale accessibilityRole="button" accessibilityLabel={`More ${label.toLowerCase()}`} haptic="none" onPress={() => set(value + 1)} style={[styles.stepBtn, value >= max && styles.off]}>
        <Text style={styles.stepSign} weight="800" color={GREEN}>
          +
        </Text>
      </PressableScale>
    </View>
  );
}

function NumberRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <View style={styles.row}>
      <Text variant="headline" color={INK} style={styles.flex}>
        {label}
      </Text>
      <TextInput
        value={value ? String(value) : ''}
        onChangeText={(t) => onChange(Math.min(99999, Number(t.replace(/\D/g, '')) || 0))}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor="#A3ABA7"
        accessibilityLabel={`${label} owed`}
        style={styles.numInput}
        maxLength={5}
      />
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ selected: on }} pressedScale={0.95} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text variant="subhead" weight="700" color={on ? '#0B6B45' : INK}>
        {label}
      </Text>
    </PressableScale>
  );
}

export type { QadaPrayer };

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  hero: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 150,
    marginTop: 4,
  },
  glow: {
    position: 'absolute',
    bottom: 0,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#FFF1D2',
  },
  h1: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    paddingHorizontal: 10,
  },
  lead: { fontSize: 15.5, lineHeight: 22, paddingHorizontal: 8 },
  quote: {
    gap: 4,
    padding: 16,
    borderRadius: 22,
    backgroundColor: '#FBF4E4',
    borderWidth: 1,
    borderColor: '#F0E2C2',
  },
  quoteText: { fontSize: 15.5, lineHeight: 22 },
  actions: { gap: 10, marginTop: 4 },
  h2: { fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  h3: { fontSize: 16.5, lineHeight: 22, marginTop: 4 },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: CLAY,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  flex: { flex: 1, minWidth: 0 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MINT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
  stepSign: { fontSize: 22, lineHeight: 26 },
  stepValue: { fontSize: 22, lineHeight: 28, minWidth: 40 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.05)',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: MINT, borderColor: '#9FD8BA' },
  result: { alignItems: 'center', paddingVertical: 10 },
  resultBig: {
    fontSize: 46,
    lineHeight: 52,
    letterSpacing: -1.5,
    fontFamily: 'Nunito_900Black',
  },
  numInput: {
    width: 110,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F3F5F0',
    paddingHorizontal: 14,
    textAlign: 'right',
    fontSize: 19,
    color: INK,
    fontFamily: fontFamily['600'],
  },
});
