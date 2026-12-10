import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedProps, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { activePrayers, farLabel, QADA_LABEL, totals, type QadaPrayer, type QadaState } from '@/features/qada/qada';

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const MINT = '#E6F3EA';
const GOLD = '#B98A3E';
const CLAY = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

const RING = 196;
const STROKE = 16;
const R = (RING - STROKE) / 2;
const C = 2 * Math.PI * R;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The tracker: a ring of progress, the daily goal, and +1 for each prayer. */
export function QadaTracker({ state, add, setGoal }: { state: QadaState; add: (p: QadaPrayer[], n?: number) => void; setGoal: (g: number) => void }) {
  const toast = useToast();
  const t = totals(state);
  const prayers = activePrayers(state);
  const done = t.left === 0;

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(t.share, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [t.share, progress]);
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - progress.get()) }));

  const one = (p: QadaPrayer) => {
    if (state.made[p] >= state.owed[p]) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    add([p]);
    toast.show({ message: `${QADA_LABEL[p]} made up. May Allah accept it.`, tone: 'success', onUndo: () => add([p], -1) });
  };

  const day = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const ps = prayers.filter((p) => state.made[p] < state.owed[p]);
    add(ps);
    toast.show({ message: `A full day made up 🌸 ${ps.length} prayers`, tone: 'success', onUndo: () => add(ps, -1) });
  };

  const goalToday = t.perDay;
  const todayShare = Math.min(1, t.today / goalToday);

  return (
    <View style={styles.wrap}>
      {/* Progress */}
      <Animated.View entering={FadeInDown.duration(420)} style={styles.hero}>
        <View style={styles.ringWrap}>
          <Svg width={RING} height={RING}>
            <Defs>
              <LinearGradient id="qadaRing" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#34B47A" />
                <Stop offset="1" stopColor="#1F8A59" />
              </LinearGradient>
            </Defs>
            <Circle cx={RING / 2} cy={RING / 2} r={R} stroke="#EFE6D0" strokeWidth={STROKE} fill="none" />
            <AnimatedCircle
              cx={RING / 2}
              cy={RING / 2}
              r={R}
              stroke="url(#qadaRing)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${C} ${C}`}
              animatedProps={ringProps}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            {done ? (
              <Noor pose="cheer" height={92} />
            ) : (
              <>
                <Animated.View key={t.left} entering={ZoomIn.duration(220)}>
                  <Text style={styles.big} weight="800" color={INK} align="center" tabular>
                    {t.left.toLocaleString()}
                  </Text>
                </Animated.View>
                <Text variant="footnote" weight="700" color={SUB} align="center">
                  left to make up
                </Text>
              </>
            )}
          </View>
        </View>
        <Text style={styles.heroTitle} weight="800" color={INK} align="center">
          {done ? 'Alhamdulillah, all made up' : `${t.made.toLocaleString()} made up · ${Math.floor(t.share * 100)}%`}
        </Text>
        <Text variant="subhead" weight="600" color={SUB} align="center">
          {done
            ? `${t.owed.toLocaleString()} prayers, one by one. May Allah accept every one.`
            : `At this pace, done in ${farLabel(t.days)} (${t.finish.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })})`}
        </Text>
      </Animated.View>

      {!done ? (
        <>
          {/* Today and the daily goal */}
          <Animated.View entering={FadeInDown.duration(420).delay(80)} style={styles.card}>
            <View style={styles.todayHead}>
              <View style={styles.flex}>
                <Text variant="footnote" weight="800" color={GOLD}>
                  TODAY
                </Text>
                <Text style={styles.todayText} weight="800" color={INK}>
                  {t.today} of {goalToday} made up
                </Text>
              </View>
              {t.today >= goalToday ? (
                <View style={styles.goalDone}>
                  <Text variant="footnote" weight="800" color={GREEN}>
                    Goal done ✓
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${todayShare * 100}%` }]} />
            </View>
            <View style={styles.goals}>
              <Text variant="footnote" weight="700" color={SUB} style={styles.flexText}>
                Daily goal
              </Text>
              {[1, 2, 3].map((g) => (
                <PressableScale
                  key={g}
                  accessibilityRole="button"
                  accessibilityState={{ selected: state.goal === g }}
                  accessibilityLabel={`${g} of each prayer a day`}
                  pressedScale={0.95}
                  onPress={() => setGoal(g)}
                  style={[styles.goal, state.goal === g && styles.goalOn]}>
                  <Text variant="footnote" weight="800" color={state.goal === g ? '#0B6B45' : INK}>
                    {g}×
                  </Text>
                </PressableScale>
              ))}
            </View>
          </Animated.View>

          {/* Each prayer */}
          <Animated.View entering={FadeInDown.duration(420).delay(140)} style={styles.card}>
            {prayers.map((p, i) => {
              const left = state.owed[p] - state.made[p];
              const share = state.owed[p] ? state.made[p] / state.owed[p] : 1;
              return (
                <View key={p}>
                  {i ? <View style={styles.divider} /> : null}
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Text variant="headline" color={INK}>
                        {QADA_LABEL[p]}
                      </Text>
                      <View style={styles.miniTrack}>
                        <View style={[styles.miniFill, { width: `${share * 100}%` }]} />
                      </View>
                    </View>
                    <Animated.View key={left} entering={ZoomIn.duration(200)}>
                      <Text style={styles.left} weight="800" color={left ? INK : GREEN} tabular>
                        {left ? left.toLocaleString() : '✓'}
                      </Text>
                    </Animated.View>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Made up one ${QADA_LABEL[p]}`}
                      disabled={!left}
                      haptic="none"
                      pressedScale={0.9}
                      onPress={() => one(p)}
                      style={[styles.plus, !left && styles.plusOff]}>
                      <Text style={styles.plusText} weight="800" color="#FFFFFF">
                        +1
                      </Text>
                    </PressableScale>
                  </View>
                </View>
              );
            })}
          </Animated.View>

          <ClayButton title="I made up a full day" onPress={day} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  hero: { alignItems: 'center', gap: 6, paddingVertical: 18, paddingHorizontal: 16, borderRadius: 28, borderCurve: 'continuous', backgroundColor: '#FBF4E4', borderWidth: 1, borderColor: '#F0E2C2' },
  ringWrap: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ringCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 42, lineHeight: 48, letterSpacing: -1.5, fontFamily: 'Nunito_900Black' },
  heroTitle: { fontSize: 19, lineHeight: 24 },
  card: { padding: 16, gap: 12, borderRadius: 24, borderCurve: 'continuous', backgroundColor: '#FFFFFF', boxShadow: CLAY },
  todayHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  todayText: { fontSize: 18, lineHeight: 23 },
  goalDone: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: MINT, justifyContent: 'center' },
  track: { height: 10, borderRadius: 5, backgroundColor: '#F1EBDB', overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: '#E2B455' },
  goals: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexText: { flex: 1 },
  goal: { height: 32, minWidth: 44, alignItems: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#F3F4F1', justifyContent: 'center' },
  goalOn: { backgroundColor: MINT },
  flex: { flex: 1, minWidth: 0, gap: 6 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.1)', marginVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  miniTrack: { height: 6, borderRadius: 3, backgroundColor: '#EEF1EA', overflow: 'hidden', maxWidth: 150 },
  miniFill: { height: 6, borderRadius: 3, backgroundColor: '#34B47A' },
  left: { fontSize: 20, lineHeight: 26, minWidth: 54, textAlign: 'right' },
  plus: { width: 58, height: 42, borderRadius: 21, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 #14693F' },
  plusOff: { backgroundColor: '#B9D9C7', boxShadow: 'none' },
  plusText: { fontSize: 16, lineHeight: 20 },
});
