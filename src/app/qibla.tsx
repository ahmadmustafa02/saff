import { Coordinates, Qibla } from 'adhan';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { ClayButton } from '@/components/clay/ClayButton';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useSettings } from '@/features/settings/SettingsProvider';

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const DIAL = 300;
const R = DIAL / 2;
/** Within this many degrees counts as facing the Qibla. */
const ON_TARGET = 5;

type Status = 'loading' | 'live' | 'denied' | 'unavailable';

/** Turn the phone until the Kaaba sits at the top: the dial turns with the phone's heading. */
export default function QiblaScreen() {
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const qibla = Qibla(new Coordinates(settings.latitude, settings.longitude));
  const [heading, setHeading] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>(Platform.OS === 'web' ? 'unavailable' : 'loading');

  // The dial turns by -heading. Keep the angle continuous so it never spins the long way round.
  const angle = useSharedValue(0);
  const last = useRef(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: Location.LocationSubscription | null = null;
    let alive = true;
    (async () => {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (!alive) return;
      if (perm !== 'granted') {
        setStatus('denied');
        return;
      }
      try {
        sub = await Location.watchHeadingAsync((h) => {
          const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          setHeading(deg);
          setAccuracy(h.accuracy);
          setStatus('live');
        });
      } catch {
        setStatus('unavailable');
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);

  useEffect(() => {
    if (heading === null) return;
    const target = -heading;
    let delta = target - (last.current % 360);
    delta = ((((delta + 180) % 360) + 360) % 360) - 180;
    last.current += delta;
    angle.set(withTiming(last.current, { duration: 180, easing: Easing.out(Easing.quad) }));
  }, [heading, angle]);

  // How far the phone is from facing the Qibla (-180..180).
  const off = heading === null ? null : ((((qibla - heading + 180) % 360) + 360) % 360) - 180;
  const facing = off !== null && Math.abs(off) <= ON_TARGET;

  const wasFacing = useRef(false);
  useEffect(() => {
    if (facing && !wasFacing.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    wasFacing.current = facing;
  }, [facing]);

  const dialStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
  const lowAccuracy = Platform.OS === 'android' && accuracy !== null && accuracy < 2;

  const hint =
    status === 'denied'
      ? 'Allow location so the compass can find the Qibla from where you are.'
      : status === 'unavailable'
        ? `Face ${Math.round(qibla)}° from North (${compassName(qibla)}). This device has no compass, so use a phone.`
        : off === null
          ? 'Finding your direction…'
          : facing
            ? 'You’re facing the Qibla'
            : `Turn ${off > 0 ? 'right' : 'left'} ${Math.abs(Math.round(off))}°`;

  return (
    <View style={[styles.screen, facing && styles.screenOn]}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.back}>
            <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
          </View>
        </PressableScale>
      </View>

      <View style={styles.body}>
        <Animated.View entering={FadeIn.duration(300)} style={styles.head}>
          <Text style={styles.h1} weight="800" color={INK} align="center" accessibilityRole="header">
            Qibla
          </Text>
          <Text variant="subhead" weight="600" color={SUB} align="center">
            {settings.city ? `From ${settings.city} · ` : ''}
            {Math.round(qibla)}° {compassName(qibla)}
          </Text>
        </Animated.View>

        <View style={styles.stage}>
          <View style={[styles.glow, facing && styles.glowOn]} />
          {/* Fixed pointer at the top: line the Kaaba up with it. */}
          <View style={styles.pointer} aria-hidden>
            <Svg width={26} height={20} viewBox="0 0 26 20">
              <Path d="M13 20 L2 2 Q13 7 24 2 Z" fill={facing ? GREEN : '#C9A15B'} />
            </Svg>
          </View>
          <Animated.View style={[styles.dial, status === 'live' && dialStyle]}>
            <Dial qibla={qibla} facing={facing} />
          </Animated.View>
          <View style={[styles.center, facing && styles.centerOn]}>
            {facing ? <Icon name="check" size={30} color="#FFFFFF" strokeWidth={3} /> : <View style={styles.dot} />}
          </View>
        </View>

        <View style={styles.status}>
          <Text style={styles.statusText} weight="800" color={facing ? GREEN : INK} align="center" accessibilityLiveRegion="polite">
            {hint}
          </Text>
          {status === 'live' ? (
            <Text variant="footnote" color={SUB} align="center">
              {lowAccuracy ? 'Compass needs calibrating: move your phone in a figure 8.' : 'Hold your phone flat, away from metal and magnets.'}
            </Text>
          ) : null}
          {status === 'denied' ? <ClayButton small title="Open settings" onPress={() => Linking.openSettings()} style={styles.btn} /> : null}
        </View>
      </View>
    </View>
  );
}

/** The turning dial: ticks, N E S W, and the Kaaba at the Qibla bearing. */
function Dial({ qibla, facing }: { qibla: number; facing: boolean }) {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  const rad = ((qibla - 90) * Math.PI) / 180;
  const kx = R + (R - 82) * Math.cos(rad);
  const ky = R + (R - 82) * Math.sin(rad);
  return (
    <Svg width={DIAL} height={DIAL} viewBox={`0 0 ${DIAL} ${DIAL}`}>
      <Circle cx={R} cy={R} r={R - 2} fill="#FFFDF7" stroke="#EADFC6" strokeWidth={2} />
      <Circle cx={R} cy={R} r={R - 30} fill="none" stroke="#F1E8D4" strokeWidth={1.5} />
      {ticks.map((t) => {
        const major = t % 90 === 0;
        const mid = t % 30 === 0;
        const len = major ? 14 : mid ? 10 : 6;
        const a = ((t - 90) * Math.PI) / 180;
        return (
          <Line
            key={t}
            x1={R + (R - 10) * Math.cos(a)}
            y1={R + (R - 10) * Math.sin(a)}
            x2={R + (R - 10 - len) * Math.cos(a)}
            y2={R + (R - 10 - len) * Math.sin(a)}
            stroke={major ? '#8C7A55' : '#D9CBAA'}
            strokeWidth={major ? 2.4 : 1.4}
            strokeLinecap="round"
          />
        );
      })}
      {(['N', 'E', 'S', 'W'] as const).map((l, i) => {
        const a = ((i * 90 - 90) * Math.PI) / 180;
        return (
          <SvgText
            key={l}
            x={R + (R - 40) * Math.cos(a)}
            y={R + (R - 40) * Math.sin(a) + 6}
            fontSize={17}
            fontFamily="Nunito_800ExtraBold"
            fontWeight="800"
            fill={l === 'N' ? '#C2453A' : '#8C7A55'}
            textAnchor="middle">
            {l}
          </SvgText>
        );
      })}
      {/* The line from the centre to the Kaaba. */}
      <Line x1={R} y1={R} x2={kx} y2={ky} stroke={facing ? GREEN : '#D8B46A'} strokeWidth={4} strokeLinecap="round" />
      <G x={kx - 18} y={ky - 18}>
        <Circle cx={18} cy={18} r={22} fill={facing ? '#DDF2E5' : '#FFF1D2'} />
        <Rect x={6} y={8} width={24} height={22} rx={3} fill="#1E1E22" />
        <Rect x={6} y={13} width={24} height={4} fill="#E2B455" />
        <Rect x={15} y={21} width={6} height={9} rx={1} fill="#E2B455" />
      </G>
    </Svg>
  );
}

function compassName(deg: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  screenOn: { backgroundColor: '#E9F5EC' },
  top: { paddingHorizontal: 18 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)' },
  back: { transform: [{ rotate: '180deg' }] },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 24, paddingBottom: 40 },
  head: { gap: 4 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.5 },
  stage: { width: DIAL + 40, height: DIAL + 40, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: DIAL + 36, height: DIAL + 36, borderRadius: (DIAL + 36) / 2, backgroundColor: 'rgba(214,180,110,0.16)' },
  glowOn: { backgroundColor: 'rgba(31,138,89,0.16)' },
  pointer: { position: 'absolute', top: 0, zIndex: 2 },
  dial: { width: DIAL, height: DIAL, borderRadius: R, boxShadow: '0 2px 4px rgba(60,40,10,0.05), 0 18px 40px rgba(60,40,10,0.10)' },
  center: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(20,40,30,0.12)' },
  centerOn: { backgroundColor: GREEN },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#D8B46A' },
  status: { gap: 8, alignItems: 'center', minHeight: 90 },
  statusText: { fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  btn: { marginTop: 6 },
});
