import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClayButton } from '@/components/clay/ClayButton';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useIntroDone } from '@/features/intro/IntroContext';
import { FlutterButterfly } from '@/features/welcome/FlutterButterfly';
import { WelcomeAuth, type AuthMode } from '@/features/welcome/WelcomeAuth';
import { colors } from '@/theme/tokens';

const HERO = require('@/assets/images/clay/hero-exact.jpg');

const NOOR = {
  wave: { src: require('@/assets/images/clay/noor-wave.png'), ratio: 207 / 351 },
  flower: { src: require('@/assets/images/clay/noor-flower.png'), ratio: 226 / 352 },
  cheer: { src: require('@/assets/images/clay/noor-cheer.png'), ratio: 218 / 351 },
};
const POSES = ['wave', 'flower', 'cheer'] as const;

const SLIDES = [
  { title: 'Pray together,\ngrow together', body: 'Add your friends and see who has prayed. A gentle nudge keeps everyone on time.' },
  { title: 'Scan your mat\nafter you pray', body: 'A quick scan ticks off the prayer. The photo stays on your phone and is never uploaded.' },
  { title: 'Keep your streak\ntogether', body: 'Pray all five every day to grow your streak and a garden with your friends.' },
];

/*
 * The scene is the design's own 390 × 716 screen (saff-app.html), drawn at its exact positions and
 * scaled to the phone's width, so it looks the same on every size. Its card line (y = 378) sits on
 * the top of the white card; any extra room above is more sky.
 */
const DW = 390;
const DH = 716;
const CARD_LINE = 378;
const HERO_W = (DH * 1152) / 864;
const CARD_PAD_BOTTOM = 38;
// Noor's box in the design: 210 tall, feet 368px above the bottom.
const NOOR_H = 210;
const NOOR_TOP = DH - 368 - NOOR_H;
const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const IN_OUT = Easing.bezierFn(0.42, 0, 0.58, 1);

/** Noor wakes up once per app launch; coming back to welcome later doesn't replay it. */
let wokeThisLaunch = false;
/** Noor hops in as soon as the launch intro lifts (no sleeping first). */
const SLEEP_MS = 0;

/**
 * The design's slide change: text fades in over 0.4s while it slides 26px in from the right over
 * 0.5s; the old text does the reverse to the left. Mount with a new `key` to play it again.
 */
function Slide({ out, instant, children, style }: { out?: boolean; instant?: boolean; children: React.ReactNode; style?: object }) {
  const reduce = useReducedMotion() || !!instant;
  const o = useSharedValue(out || reduce ? 1 : 0);
  const x = useSharedValue(out || reduce ? 0 : 26);
  useEffect(() => {
    if (reduce) return;
    o.set(withTiming(out ? 0 : 1, { duration: 400, easing: EASE }));
    x.set(withTiming(out ? -26 : 0, { duration: 500, easing: EASE }));
  }, [o, x, out, reduce]);
  const a = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View pointerEvents={out ? 'none' : 'auto'} style={[style, a]}>
      {children}
    </Animated.View>
  );
}

type Mode = 'slides' | AuthMode;

/** First screen for signed-out people: Noor in front of the masjid, three slides, then sign up or sign in in the same card. */
export default function WelcomeScreen() {
  const auth = useAuth();
  // Signed-in people pass through here for a moment while their account loads: show nothing then.
  const signedOut = auth.ready && !auth.session;
  const insets = useSafeAreaInsets();
  const { width, height: windowH } = useWindowDimensions();
  // The screen's real height. On Android the window height can leave out the strip behind the
  // back/home buttons, while the app draws behind them, so measure instead.
  const [height, setHeight] = useState(windowH);
  const [index, setIndex] = useState(0);
  // The slide that's leaving, drawn on top of the new one while it fades out.
  const [leaving, setLeaving] = useState<number | null>(null);
  // The first slide is simply there when the screen opens; only changes animate.
  const [moved, setMoved] = useState(false);
  const [mode, setMode] = useState<Mode>('slides');
  // The card's height follows its content smoothly (slides → sign-up form → code), and the scene
  // above rides on the same value, so they move as one.
  const cardH = useSharedValue(338);
  const measuredCard = useRef(false);
  const last = index === SLIDES.length - 1;

  // Opening: Noor is asleep with the card tucked away; they wake, stretch and hop, then the card
  // slides up under them.
  const reduce = useReducedMotion();
  const introDone = useIntroDone();
  const [awake, setAwake] = useState(() => wokeThisLaunch || reduce);
  const cardIn = useSharedValue(awake ? 1 : 0);
  useEffect(() => {
    if (awake || !introDone || !signedOut) return;
    const t = setTimeout(() => {
      wokeThisLaunch = true;
      setAwake(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, SLEEP_MS);
    return () => clearTimeout(t);
  }, [awake, introDone, signedOut]);
  useEffect(() => {
    if (awake) cardIn.set(withDelay(420, withTiming(1, { duration: 640, easing: EASE })));
  }, [awake, cardIn]);
  // The keyboard pushes the card (and the scene on it) up so the fields stay in view. On short
  // screens it stops when the card's top reaches the status bar.
  const keyboard = useReanimatedKeyboardAnimation();
  const topInset = insets.top;
  const lift = useDerivedValue(() => Math.min(-keyboard.height.get(), Math.max(0, height - cardH.get() - topInset - 8)));
  const cardStyle = useAnimatedStyle(() => ({
    height: cardH.get(),
    transform: [{ translateY: (1 - cardIn.get()) * (cardH.get() + 60) - lift.get() }],
  }));
  const flyStyle = useAnimatedStyle(() => ({ opacity: cardIn.get() }));

  // Android back steps back through the card instead of leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode === 'slides' && index === 0) return false;
      if (mode === 'slides') showSlide(index - 1);
      else if (mode === 'join') setMode('slides');
      else if (mode === 'verify') setMode('signup');
      else if (mode === 'forgot') setMode('signin');
      else setMode('join');
      return true;
    });
    return () => sub.remove();
    // showSlide only sets state; it's safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, index]);

  function showSlide(next: number) {
    setMoved(true);
    setLeaving(index);
    setIndex(next);
    setTimeout(() => setLeaving((l) => (l === index ? null : l)), 520);
  }

  const s = width / DW;
  const padBottom = Math.max(CARD_PAD_BOTTOM, insets.bottom + 14);

  // The scene sits on the card's top edge.
  const sceneY = useDerivedValue(() => height - cardH.get() - CARD_LINE * s - lift.get());
  const sceneStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sceneY.get() }, { scale: s }] }));
  // The sky picture keeps its bottom where the design has it, and grows just enough to reach the top
  // of taller screens (no seam where the picture would end).
  const heroStyle = useAnimatedStyle(() => {
    const bottom = sceneY.get() + DH * s;
    const k = Math.max(s, bottom / DH);
    const w = HERO_W * k;
    return { left: (width - w) * 0.3, top: bottom - DH * k, width: w, height: DH * k };
  });
  // Grass below the picture's bottom edge, for when the card isn't covering it (Noor asleep).
  const groundStyle = useAnimatedStyle(() => ({ top: sceneY.get() + DH * s - 2 }));

  if (!signedOut) return <View style={styles.waiting} />;

  const onCard = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (!measuredCard.current || reduce) cardH.set(h);
    else cardH.set(withTiming(h, { duration: 460, easing: EASE }));
    measuredCard.current = true;
  };

  return (
    <View
      style={styles.screen}
      onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      <StatusBar style="dark" />

      <Animated.View pointerEvents="none" style={[styles.ground, groundStyle]} />
      <Animated.View pointerEvents="none" style={[styles.hero, heroStyle]}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.scene, sceneStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, flyStyle]}>
          <FlutterButterfly tone="warm" size={48} style={{ left: 70, top: 210 }} />
          <FlutterButterfly tone="cool" size={40} phase={1 / 3} style={{ left: 270, top: 260 }} />
        </Animated.View>
        <View style={styles.carry}>
          <WelcomeNoor index={index} awake={awake} hopKey={mode} />
        </View>
      </Animated.View>

      <Animated.View pointerEvents={awake ? 'auto' : 'none'} style={[styles.card, cardStyle]}>
        <View onLayout={onCard} style={[styles.cardContent, { paddingBottom: padBottom }]}>
        {mode === 'slides' ? (
          <>
            <View style={styles.slides} accessibilityLiveRegion="polite">
              {leaving !== null ? (
                <Slide key={`out-${leaving}`} out style={styles.slide}>
                  <SlideText i={leaving} />
                </Slide>
              ) : null}
              <Slide key={index} instant={!moved} style={styles.slide}>
                <SlideText i={index} />
              </Slide>
            </View>
            <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
              {SLIDES.map((_, i) => (
                <Dot key={i} on={i === index} />
              ))}
            </View>
            <ClayButton title={last ? 'Get started' : 'Next'} onPress={() => (last ? setMode('join') : showSlide(index + 1))} />
            <ClayButton ghost title="I already have an account" onPress={() => setMode('signin')} />
          </>
        ) : (
          <Slide key={mode}>
            <WelcomeAuth mode={mode} setMode={setMode} />
          </Slide>
        )}
        </View>
        {mode !== 'slides' ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => setMode(mode === 'join' ? 'slides' : mode === 'verify' ? 'signup' : mode === 'forgot' ? 'signin' : 'join')}
            style={styles.back}>
            <View style={styles.backIcon}>
              <Icon name="chevron" size={16} strokeWidth={2.6} color="#3B4A47" />
            </View>
          </PressableScale>
        ) : null}
      </Animated.View>
    </View>
  );
}

type Stops = readonly (readonly [number, number])[];
function kf(t: number, stops: Stops) {
  'worklet';
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i];
    if (t <= b[0]) {
      const a = stops[i - 1];
      return a[1] + (b[1] - a[1]) * IN_OUT((t - a[0]) / (b[0] - a[0]));
    }
  }
  return stops[stops.length - 1][1];
}
// Hopping in, same as on Today: up from below with a small stretch, a soft landing, settle.
const WAKE = {
  y: [[0, 160], [0.55, -14], [0.75, 0], [1, 0]] as Stops,
  sx: [[0, 0.78], [0.55, 0.98], [0.75, 1.03], [1, 1]] as Stops,
  sy: [[0, 0.88], [0.55, 1.03], [0.75, 0.965], [1, 1]] as Stops,
};

/**
 * Noor exactly as in the design: a gentle bob (up 7px, 1.5% taller, every 3.2s, from the feet),
 * and a little hop each time the slide changes. All poses stay loaded so the swap is instant.
 * Before waking they sleep, breathing slowly.
 */
function WelcomeNoor({ index, awake, hopKey }: { index: number; awake: boolean; hopKey: string }) {
  const reduce = useReducedMotion();
  const bob = useSharedValue(0);
  const hop = useSharedValue(0);
  const wake = useSharedValue(awake ? 1 : 0);

  useEffect(() => {
    if (reduce) return;
    bob.set(withRepeat(withTiming(1, { duration: awake ? 1600 : 2200, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(bob);
  }, [bob, reduce, awake]);

  useEffect(() => {
    if (!awake || wake.get() >= 1) return;
    wake.set(withTiming(1, { duration: 900, easing: Easing.linear }));
  }, [awake, wake]);

  const firstHop = useRef(true);
  useEffect(() => {
    if (firstHop.current) {
      firstHop.current = false;
      return;
    }
    if (reduce) return;
    hop.set(0);
    hop.set(withSequence(withTiming(1, { duration: 240, easing: EASE }), withTiming(0, { duration: 360, easing: EASE })));
  }, [hop, index, hopKey, reduce]);

  const lift = awake ? 7 : 3;
  const style = useAnimatedStyle(() => {
    const w = wake.get();
    return {
      opacity: Math.min(1, w * 4),
      transform: [
        { translateY: -lift * bob.get() - 14 * hop.get() + kf(w, WAKE.y) },
        { scale: 1 + 0.04 * hop.get() },
        { scaleX: kf(w, WAKE.sx) },
        { scaleY: 1 + 0.015 * bob.get() * (lift / 7) + kf(w, WAKE.sy) - 1 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.noor, style]}>
      {POSES.map((p, i) => (
        <Image
          key={p}
          source={NOOR[p].src}
          style={[styles.noorImg, { width: 210 * NOOR[p].ratio, opacity: awake && i === index ? 1 : 0 }]}
          contentFit="contain"
          transition={0}
        />
      ))}
    </Animated.View>
  );
}

function SlideText({ i }: { i: number }) {
  return (
    <>
      <Text style={styles.title} weight="800" color={INK} align="center" accessibilityRole="header">
        {SLIDES[i].title}
      </Text>
      <Text style={styles.body} weight="400" color={SUB} align="center">
        {SLIDES[i].body}
      </Text>
    </>
  );
}

function Dot({ on }: { on: boolean }) {
  const style = useAnimatedStyle(() => ({
    width: withTiming(on ? 24 : 8, { duration: 450, easing: EASE }),
    backgroundColor: withTiming(on ? '#1F8A59' : '#D9E2D6', { duration: 300 }),
  }));
  return <Animated.View style={[styles.dot, style]} />;
}

const INK = '#14323B';
const SUB = '#626D69';

const styles = StyleSheet.create({
  // On the web, 'clip' (not 'hidden') so focusing a field can't scroll the whole scene sideways.
  screen: { flex: 1, backgroundColor: '#78CBF7', overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden' },
  waiting: { flex: 1, backgroundColor: colors.bg },
  scene: { position: 'absolute', left: 0, top: 0, width: DW, height: DH, transformOrigin: 'top left' },
  hero: { position: 'absolute' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: -200, backgroundColor: '#8FA63A' },
  // left: 50% − 70px of the 390 screen, bottom 368px: top = 716 − 368 − 210.
  carry: { position: 'absolute', left: DW / 2 - 70, top: NOOR_TOP, width: 140, height: NOOR_H },
  noor: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 140,
    height: NOOR_H,
    transformOrigin: 'bottom',
    filter: 'drop-shadow(0px 8px 6px rgba(20,50,20,0.25))',
  },
  noorImg: { position: 'absolute', left: 0, top: 0, height: 210 },
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
    overflow: 'hidden',
  },
  cardContent: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: 28, paddingHorizontal: 24 },
  slides: { height: 132 },
  slide: { position: 'absolute', left: 0, right: 0, top: 0 },
  title: { fontSize: 30, lineHeight: 33.6, letterSpacing: -0.5 },
  body: { fontSize: 15.5, lineHeight: 21, letterSpacing: 0, marginTop: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6, marginBottom: 18 },
  dot: { height: 8, borderRadius: 9 },
  back: { position: 'absolute', left: 16, top: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: '#F6F7F3', alignItems: 'center', justifyContent: 'center' },
  backIcon: { transform: [{ rotate: '180deg' }] },
});
