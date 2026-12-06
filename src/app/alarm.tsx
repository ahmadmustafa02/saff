import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SaffAlarm } from '../../modules/saff-alarm';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { useToday } from '@/features/today/TodayProvider';
import { formatClockFull } from '@/lib/format';

const HOLD_MS = 2500;

/**
 * Opened full screen by the Fajr alarm (even over the lock screen). The alarm keeps ringing
 * until the prayer mat is snapped. A long press is the emergency way out.
 */
const NIGHT = require('@/assets/images/clay/hero-night.jpg');

export default function AlarmScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { now, open } = usePrayerDay();
  const { sent } = useToday();
  const hold = useSharedValue(0);

  const fajrOpen = open?.name === 'fajr';
  const done = !!sent.fajr;

  // Snapped (here or on the camera screen): silence it and leave.
  useEffect(() => {
    if (done) SaffAlarm.stopRinging();
  }, [done]);

  const turnOff = () => {
    SaffAlarm.stopRinging();
    router.replace('/');
  };

  const holdStyle = useAnimatedStyle(() => ({ width: `${hold.get() * 100}%` }));

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Image source={NIGHT} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '30%', top: '50%' }} />
      <View pointerEvents="none" style={styles.shade} />
      <View pointerEvents="none" style={[styles.noor, { bottom: Math.max(210, height * 0.26) }]}>
        <View style={[styles.glow, { width: Math.min(220, height * 0.28), height: Math.min(220, height * 0.28) }]} />
        <Noor pose={done ? 'cheer' : 'wave'} height={Math.min(190, height * 0.24)} />
      </View>

      <View style={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.top}>
          <View style={styles.chip}>
            <Text style={styles.chipText} weight="800" color="#FFE7A3">
              {done ? 'FAJR SENT' : 'FAJR'}
            </Text>
          </View>
          <Text color="#FFFFFF" weight="800" style={styles.time} tabular>
            {formatClockFull(now)}
          </Text>
          <Text weight="600" color="rgba(255,255,255,0.88)" align="center" style={styles.body}>
            {done
              ? 'May Allah accept it. Have a blessed day.'
              : fajrOpen
                ? `Prayer is better than sleep. Scan your mat to turn this off. Fajr ends at ${formatClockFull(open.end)}.`
                : 'Fajr isn’t open right now.'}
          </Text>
        </Animated.View>

        {done ? (
          <View style={styles.actions}>
            <ClayButton title="Continue" onPress={() => router.replace('/')} />
          </View>
        ) : (
          <View style={styles.actions}>
            {fajrOpen ? <ClayButton title="Scan my mat" onPress={() => router.push('/snap')} /> : <ClayButton title="Turn off" onPress={turnOff} />}
            {fajrOpen ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Hold to turn off the alarm without scanning"
                accessibilityHint="Press and hold for a few seconds"
                pressedScale={0.98}
                onPressIn={() => {
                  hold.set(
                    withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (finished) => {
                      if (finished) scheduleOnRN(turnOff);
                    }),
                  );
                }}
                onPressOut={() => {
                  cancelAnimation(hold);
                  hold.set(withTiming(0, { duration: 200 }));
                }}
                style={styles.holdBtn}>
                <Animated.View style={[styles.holdFill, holdStyle]} />
                <Text style={styles.holdText} weight="700" color="rgba(255,255,255,0.88)">
                  Can’t scan now? Hold to turn off
                </Text>
              </PressableScale>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1D2944' },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14,22,44,0.25)' },
  noor: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: -10, borderRadius: 999, backgroundColor: 'rgba(255,214,110,0.13)' },
  content: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 22 },
  top: { alignItems: 'center', gap: 10 },
  chip: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,231,163,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,231,163,0.35)',
  },
  chipText: { fontSize: 13, lineHeight: 17, letterSpacing: 2 },
  time: { fontSize: 76, lineHeight: 84, letterSpacing: -2 },
  body: { fontSize: 16, lineHeight: 22, maxWidth: 320 },
  actions: { gap: 12 },
  holdBtn: {
    height: 54,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,231,163,0.28)' },
  holdText: { fontSize: 15, lineHeight: 20 },
});
