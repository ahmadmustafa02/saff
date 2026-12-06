import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SaffAlarm } from '../../modules/saff-alarm';

import { Noor } from '@/components/clay/ClayScene';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { useToday } from '@/features/today/TodayProvider';
import { formatClockFull } from '@/lib/format';
import { radius, space } from '@/theme/tokens';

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
      <View pointerEvents="none" style={[styles.noor, { bottom: Math.max(190, height * 0.24) }]}>
        <Noor pose={done ? 'cheer' : 'wave'} height={Math.min(190, height * 0.24)} />
      </View>

      <View style={[styles.content, { paddingTop: insets.top + space.xxxl, paddingBottom: insets.bottom + space.xl }]}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.top}>
          <Text variant="subhead" weight="600" color="rgba(255,255,255,0.8)" style={styles.eyebrow}>
            {done ? 'FAJR SENT' : 'FAJR'}
          </Text>
          <Text color="#FFFFFF" style={styles.time} tabular>
            {formatClockFull(now)}
          </Text>
          <Text variant="callout" color="rgba(255,255,255,0.85)" align="center" style={styles.body}>
            {done
              ? 'May Allah accept it. Have a blessed day.'
              : fajrOpen
                ? `Prayer is better than sleep. Scan your mat to turn this off. Fajr ends at ${formatClockFull(open.end)}.`
                : 'Fajr isn’t open right now.'}
          </Text>
        </Animated.View>

        {done ? (
          <View style={styles.actions}>
            <Button title="Continue" onPress={() => router.replace('/')} />
          </View>
        ) : null}
        {!done ? (
          <View style={styles.actions}>
            {fajrOpen ? <Button title="Scan my mat" icon="camera" onPress={() => router.push('/snap')} /> : <Button title="Turn off" onPress={turnOff} />}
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
                <Text variant="subhead" weight="600" color="rgba(255,255,255,0.85)">
                  Can’t scan now? Hold to turn off
                </Text>
              </PressableScale>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1D2944' },
  noor: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  content: { flex: 1, justifyContent: 'space-between', paddingHorizontal: space.xxl },
  top: { alignItems: 'center', gap: space.sm },
  eyebrow: { letterSpacing: 2 },
  time: { fontSize: 76, lineHeight: 84, letterSpacing: -2 },
  body: { maxWidth: 320 },
  actions: { gap: space.md },
  holdBtn: {
    height: 52,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.18)' },
});
