import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Noor as ClayNoor, type NoorPose } from '@/components/clay/ClayScene';
import { ClayButton } from '@/components/clay/ClayButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';

/** Setup uses the app's own palette, so it feels like the same product. */
export const ob = {
  bg: '#F1F4EC',
  green: '#1F8A59',
  greenLip: '#14693F',
  greenSoft: '#E6F3EA',
  line: '#E3E9DE',
  gold: '#F2C14E',
  ink: '#14323B',
  sub: '#6C7773',
};

/** The soft lift every clay card has. */
export const clayShadow = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

/** Calm springs: settle quickly, barely overshoot. */
export const calm = { damping: 20, stiffness: 190 };

/** The chunky clay button (green, or white for `secondary`), under the name the setup screens use. */
export function ChunkyButton({
  title,
  onPress,
  disabled,
  loading,
  icon,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  variant?: 'primary' | 'secondary';
}) {
  const light = variant === 'secondary';
  return (
    <ClayButton
      title={title}
      onPress={onPress}
      disabled={disabled}
      loading={loading}
      tone={light ? 'light' : 'green'}
      icon={icon ? <Icon name={icon} size={20} strokeWidth={2.1} color={light ? ob.ink : '#FFFFFF'} /> : undefined}
    />
  );
}

/** A choice on a white card, like the rest of the app. Picking one turns it softly green. */
export function SelectCard({
  selected,
  onPress,
  children,
  style,
  faceStyle,
  label,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  label: string;
}) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={[style, anim]}>
      <PressableScale
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        pressedScale={0.98}
        onPress={() => {
          if (!selected) s.set(withSequence(withTiming(1.02, { duration: 90 }), withSpring(1, calm)));
          onPress();
        }}
        style={[styles.select, selected && styles.selectOn, faceStyle]}>
        {children}
      </PressableScale>
    </Animated.View>
  );
}

/** Thin progress bar that glides forward. */
export function ProgressBar({ value }: { value: number }) {
  const [w, setW] = useState(0);
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withSpring(value, { damping: 24, stiffness: 120 }));
  }, [p, value]);
  const fill = useAnimatedStyle(() => ({ width: Math.max(6, w * p.get()) }));
  return (
    <View
      style={styles.track}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[styles.fill, fill]} />
    </View>
  );
}

export type Mood = 'happy' | 'wow' | 'wink' | 'sleepy';

const POSE: Record<Mood, NoorPose> = {
  happy: 'idle',
  wow: 'cheer',
  wink: 'wave',
  sleepy: 'sleep',
};

/** Noor, Saff's lantern, in clay: breathes gently and gives a small hop when the step changes. */
export function Noor({ size = 64, mood = 'happy', hop = 0 }: { size?: number; mood?: Mood; hop?: number }) {
  const reduce = useReducedMotion();
  const jump = useSharedValue(0);
  useEffect(() => {
    if (reduce || hop === 0) return;
    jump.set(withSequence(withTiming(-9, { duration: 150, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 12, stiffness: 220 })));
  }, [hop, reduce, jump]);
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: jump.get() }],
  }));
  const h = size * 1.45;
  return (
    <Animated.View style={[{ width: size, height: h, alignItems: 'center' }, lift]} aria-hidden>
      <ClayNoor pose={POSE[mood]} height={h} />
    </Animated.View>
  );
}

/** Speech bubble on a white card. The tail points at Noor, wherever Noor stands. */
export function Bubble({ title, body, tail = 'left' }: { title: string; body?: string; tail?: 'left' | 'right' | 'top' }) {
  return (
    <Animated.View key={title} entering={FadeInDown.delay(80).duration(320)} style={[styles.bubble, tail === 'top' && styles.bubbleTop]}>
      <View style={[styles.bubbleTail, tail === 'left' ? styles.tailLeft : tail === 'right' ? styles.tailRight : styles.tailTop]} />
      <Text style={styles.bubbleTitle} weight="800" color={ob.ink} accessibilityRole="header" align={tail === 'top' ? 'center' : undefined}>
        {title}
      </Text>
      {body ? (
        <Text style={styles.bubbleText} weight="600" color={ob.sub} align={tail === 'top' ? 'center' : undefined}>
          {body}
        </Text>
      ) : null}
    </Animated.View>
  );
}

/** Plain heading beside Noor, for steps where a bubble would crowd the screen. */
export function SideHeading({ title, body }: { title: string; body?: string }) {
  return (
    <Animated.View key={title} entering={FadeIn.delay(80).duration(300)} style={styles.sideHeading}>
      <Text style={styles.sideTitle} weight="800" color={ob.ink} accessibilityRole="header">
        {title}
      </Text>
      {body ? (
        <Text style={styles.sideText} weight="600" color={ob.sub}>
          {body}
        </Text>
      ) : null}
    </Animated.View>
  );
}

/** Brother: a figure in a kufi. Sister: a figure in hijab. */
export function PersonGlyph({ kind, color, size = 56 }: { kind: 'brother' | 'sister'; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={20} fill={color} opacity={0.12} />
      {kind === 'brother' ? (
        <>
          <Path d="M9 36 C10 28 15 25 20 25 C25 25 30 28 31 36 Z" fill={color} />
          <Circle cx={20} cy={17} r={6.5} fill="#F1C7A3" />
          <Path d="M13.6 15 C14 9.5 26 9.5 26.4 15 Z" fill="#FFFFFF" stroke={color} strokeWidth={1.4} />
        </>
      ) : (
        <>
          <Path d="M8 36 C9 27 13 24 20 24 C27 24 31 27 32 36 Z" fill={color} />
          <Path d="M11.5 22 C11.5 10 28.5 10 28.5 22 C28.5 27 24 29 20 29 C16 29 11.5 27 11.5 22 Z" fill={color} />
          <Circle cx={20} cy={19.5} r={5.6} fill="#F1C7A3" />
        </>
      )}
    </Svg>
  );
}

/** iOS-style segmented control: a white pill slides between the options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; sub?: string }[];
  onChange: (v: T) => void;
}) {
  const [w, setW] = useState(0);
  const i = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const x = useSharedValue(i);
  useEffect(() => {
    x.set(withSpring(i, { damping: 22, stiffness: 240 }));
  }, [i, x]);
  const seg = (w - 8) / options.length;
  const pill = useAnimatedStyle(() => ({
    width: seg,
    transform: [{ translateX: x.get() * seg }],
  }));
  return (
    <View style={styles.segment} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="radiogroup">
      {w > 0 ? <Animated.View style={[styles.segmentPill, pill]} /> : null}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={styles.segmentItem}>
            <Text variant="subhead" weight="700" color={on ? ob.greenLip : ob.ink} numberOfLines={1}>
              {o.label}
            </Text>
            {o.sub ? (
              <Text variant="caption" color={ob.sub} numberOfLines={1}>
                {o.sub}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const CONFETTI = ['#10A36A', '#F2C14E', '#F59E7A', '#5E86C9', '#9A6FB8', '#0B7A4F'];

function Piece({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useSharedValue(0);
  const startX = (((i * 37) % 100) / 100) * width;
  const drift = (((i * 53) % 60) - 30) * 3;
  const spin = ((i * 71) % 720) - 360;
  const delay = (i % 8) * 40;
  useEffect(() => {
    t.set(
      withDelay(
        delay,
        withTiming(1, {
          duration: 1700 + (i % 5) * 140,
          easing: Easing.out(Easing.quad),
        }),
      ),
    );
  }, [t, delay, i]);
  const style = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: v < 0.85 ? 1 : (1 - v) / 0.15,
      transform: [{ translateX: startX + drift * v }, { translateY: -40 + v * (height + 60) }, { rotate: `${spin * v}deg` }],
    };
  });
  const round = i % 3 === 0;
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          backgroundColor: CONFETTI[i % CONFETTI.length],
          width: round ? 9 : 7,
          height: round ? 9 : 13,
          borderRadius: round ? 5 : 2,
        },
        style,
      ]}
    />
  );
}

/** A one-shot burst of confetti over the whole screen. */
export function Confetti({ count = 36 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => (
        <Piece key={i} i={i} width={width} height={height} />
      ))}
    </View>
  );
}

/**
 * The big welcome at the top of a setup screen: Noor in a warm glow, holding a little clay name tag
 * that fills in live with what you type (your @username, your name).
 */
export function NameTagStage({ text, placeholder, ok, mood = 'wow', hop = 0 }: { text: string; placeholder: string; ok?: boolean; mood?: Mood; hop?: number }) {
  const reduce = useReducedMotion();
  const sway = useSharedValue(0);
  // The tag gives a little swing whenever it fills in or changes.
  useEffect(() => {
    if (reduce) return;
    sway.set(withSequence(withTiming(-4, { duration: 120 }), withSpring(0, { damping: 6, stiffness: 160 })));
  }, [text, reduce, sway]);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${6 + sway.get()}deg` }] }));
  return (
    <View style={stage.wrap} aria-hidden>
      <View style={stage.glow} />
      <Noor size={128} mood={mood} hop={hop} />
      <Animated.View style={[stage.tag, swing]}>
        <View style={stage.ring} />
        <Text style={stage.brand} weight="800" color="#B08A2E">
          SAFF
        </Text>
        <Text style={stage.text} weight="800" color={text ? (ok === false ? '#C8313A' : '#14693F') : '#A3ABA7'} numberOfLines={1}>
          {text || placeholder}
        </Text>
      </Animated.View>
    </View>
  );
}

/** The plain step header: Noor in a soft circle beside a big title. Hops when the step changes. */
export function StepHeader({ title, body, mood = 'happy', hop = 0 }: { title: string; body?: string; mood?: Mood; hop?: number }) {
  return (
    <View style={stage.header}>
      <View style={stage.headNoor}>
        <View style={stage.headGlow} />
        <Noor size={58} mood={mood} hop={hop} />
      </View>
      <Animated.View key={title} entering={FadeIn.duration(260)} style={stage.headText}>
        <Text style={stage.title} weight="800" color={ob.ink} accessibilityRole="header">
          {title}
        </Text>
        {body ? (
          <Text style={stage.body} weight="600" color={ob.sub}>
            {body}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

const stage = StyleSheet.create({
  wrap: { height: 230, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 200, height: 200, borderRadius: 100, backgroundColor: '#FFF4D6' },
  tag: {
    position: 'absolute',
    top: 30,
    right: 8,
    maxWidth: '46%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    boxShadow: '0 4px 0 #E1E8DA, 0 12px 24px rgba(20,40,30,0.10)',
    transformOrigin: 'top',
  },
  ring: { position: 'absolute', top: -11, width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#D9B45A', backgroundColor: ob.bg },
  brand: { fontSize: 10.5, lineHeight: 13, letterSpacing: 1 },
  text: { fontSize: 18, lineHeight: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headNoor: { width: 76, height: 96, alignItems: 'center', justifyContent: 'flex-end' },
  headGlow: { position: 'absolute', bottom: 0, width: 76, height: 76, borderRadius: 38, backgroundColor: '#FFF4D6' },
  headText: { flex: 1, gap: 4 },
  title: { fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 20 },
});

const styles = StyleSheet.create({
  select: {
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#FFFFFF',
    padding: 14,
    boxShadow: clayShadow,
  },
  selectOn: {
    borderColor: ob.green,
    backgroundColor: '#EEF8F1',
    boxShadow: '0 4px 0 #BFE3CC',
  },
  track: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: ob.line,
    overflow: 'hidden',
  },
  fill: { height: 10, borderRadius: 5, backgroundColor: ob.green },
  eyes: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  eye: { backgroundColor: ob.ink },
  bubble: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: clayShadow,
  },
  bubbleTop: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', alignSelf: 'stretch', alignItems: 'center' },
  bubbleTail: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  tailLeft: { left: -6, top: 22 },
  tailRight: { right: -6, top: 22 },
  tailTop: { top: -6, alignSelf: 'center' },
  bubbleTitle: { fontSize: 17.5, lineHeight: 23, letterSpacing: -0.2 },
  bubbleText: { fontSize: 14, lineHeight: 19, marginTop: 3 },
  sideHeading: { flex: 1, gap: 6 },
  sideTitle: { fontSize: 26, lineHeight: 31, letterSpacing: -0.4 },
  sideText: { fontSize: 15.5, lineHeight: 21 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 18,
    backgroundColor: ob.line,
  },
  segmentPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 0 #D5DDCF',
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  piece: { position: 'absolute', top: 0, left: 0 },
});
