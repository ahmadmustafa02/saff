import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { Noor } from '@/features/onboarding/kit';
import { useAuth } from '@/features/auth/AuthProvider';
import { kv } from '@/features/settings/storage';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { chrome, colors, radius, shadow, space } from '@/theme/tokens';

/** Seen once per account (not per phone), so a new account on the same phone still gets the tour. */
const doneKey = (userId: string | null) => `saff.tourDone.${userId ?? 'anon'}`;

type Tab = 'index' | 'gardens' | 'chat' | 'you';
const TAB_HREF = { index: '/', gardens: '/gardens', chat: '/chat', you: '/you' } as const;
type Step = { tab: Tab; target: string | null; title: string; body: string; r?: number };

/** The tour: Today first (with sample content where yours is empty), then a stop on each tab. */
const ALL_STEPS: Step[] = [
  { tab: 'index', target: null, title: 'Assalamu alaikum!', body: 'Let me show you around Saff. It only takes a moment.' },
  {
    tab: 'index',
    target: 'sky',
    r: 28,
    title: 'Your next prayer',
    body: 'See which prayer is up and how long is left. When it’s time, this Scan button appears: point your camera at your prayer mat.',
  },
  {
    tab: 'index',
    target: 'strip',
    title: 'Today’s five prayers',
    body: 'Each one gets a tick when you scan in its time. Friends see the time you prayed, never the photo.',
  },
  {
    tab: 'index',
    target: 'strip',
    title: 'Missed one? Make it up',
    body: 'Prayers you missed fade here. Tap Make up, pray them and scan your mat, and your saff sees them as made up.',
  },
  {
    tab: 'index',
    target: 'saff',
    title: 'Your saff',
    body: 'The friends you pray with. See who has prayed, and tap Nudge to gently remind anyone who hasn’t yet.',
  },
  {
    tab: 'index',
    target: 'duas',
    r: 24,
    title: 'Ask for dua',
    body: 'Going through something? Ask your saff to make dua for you, and tap to make dua for theirs.',
  },
  {
    tab: 'gardens',
    target: 'garden',
    r: 24,
    title: 'Your gardens',
    body: 'Your own garden grows every day you pray all five. Pray with a friend and you grow one together.',
  },
  {
    tab: 'chat',
    target: 'groups',
    title: 'Chat and groups',
    body: 'Message your saff, or start a group for family and friends to see who has prayed today.',
  },
  {
    tab: 'you',
    target: 'tools',
    title: 'Your tools',
    body: 'Tasbih to count dhikr, Qibla to find the direction, and Qada to track and pay back old missed prayers.',
  },
  {
    tab: 'you',
    target: 'alarm',
    title: 'Never miss Fajr',
    body: 'Turn on the Fajr alarm here. It keeps ringing until you get up and scan your mat.',
  },
  { tab: 'index', target: null, title: 'You’re all set!', body: 'Pray all five today to plant your garden. Add a friend to grow one together.' },
];

// The Fajr alarm is Android only, so its stop is left out elsewhere (it would point at nothing).
const STEPS = ALL_STEPS.filter((st) => st.target !== 'alarm' || Platform.OS === 'android');

type Rect = { x: number; y: number; w: number; h: number };
type ViewRef = RefObject<ComponentRef<typeof View> | null>;
type ScrollRef = RefObject<ComponentRef<typeof ScrollView> | null>;

type TourApi = {
  /** The part being shown right now, so screens can fill in sample content for it. */
  step: string | null;
  start: () => void;
  targets: Map<string, { ref: ViewRef; y: number; tab?: Tab }>;
  scrolls: Map<Tab, ScrollRef>;
};
const TourContext = createContext<TourApi | null>(null);

/** Mark a part of a screen the tour can point at. Spread the result on a View. */
export function useTourTarget(key: string) {
  const ctx = useContext(TourContext);
  const targets = ctx?.targets;
  const ref = useRef<ComponentRef<typeof View>>(null);
  // One entry for the life of the view, so its last known position survives step changes.
  const entry = useRef({ ref, y: 0 });
  useEffect(() => {
    if (!targets) return;
    const e = entry.current;
    targets.set(key, e);
    return () => {
      if (targets.get(key) === e) targets.delete(key);
    };
  }, [targets, key]);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    entry.current.y = e.nativeEvent.layout.y;
  }, []);
  return { ref, onLayout, collapsable: false };
}

/** Let the tour scroll this tab's list to bring a part into view. */
export function useTourScroll(tab: Tab) {
  const scrolls = useContext(TourContext)?.scrolls;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scrolls?.set(tab, ref);
  }, [scrolls, tab]);
  return ref;
}

export function useTourStep() {
  return useContext(TourContext)?.step ?? null;
}
export function useStartTour() {
  return useContext(TourContext)?.start ?? (() => {});
}

// Web only: a clipped layer can still be scrolled by focus, which would shift the spotlight.
const WEB_CLIP = Platform.OS === 'web' ? ({ overflow: 'clip' } as unknown as object) : null;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
/** Where a view is on screen. Never hangs: gives up after 400ms. */
const measure = (ref: ViewRef) =>
  new Promise<Rect | null>((res) => {
    const node = ref.current;
    if (!node) return res(null);
    const t = setTimeout(() => res(null), 400);
    node.measureInWindow((x, y, w, h) => {
      clearTimeout(t);
      res(w > 0 ? { x, y, w, h } : null);
    });
  });
const PAD = 8;
const B = 2400; // the dim is a huge border around the spotlight: one cheap view, no redraws

/**
 * The first-run tour. The screen dims, a spotlight glides between the parts of each tab, and
 * Noor explains each one in a card beside it. Shown once; replay it from the You tab.
 */
export function TourProvider({ ready, children }: { ready: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);
  const [targets] = useState(() => new Map<string, { ref: ViewRef; y: number }>());
  const [scrolls] = useState(() => new Map<Tab, ScrollRef>());
  const userId = useAuth().session?.user.id ?? null;
  // null = not known yet: the first step always navigates, wherever the tour was started from.
  const tab = useRef<Tab | null>(null);
  const visited = useRef(new Set<Tab>(['index']));
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { tabBarBottom } = useFloatingInsets();
  const screen = useRef({ top: 0, bottom: 0, h: 0 });
  useEffect(() => {
    screen.current = { top: insets.top, bottom: tabBarBottom + chrome.tabBarHeight, h: winH };
  }, [insets.top, tabBarBottom, winH]);

  const go = useCallback(
    async (i: number) => {
      const s = STEPS[i];
      setBusy(true);
      if (s.tab !== tab.current) {
        router.navigate(TAB_HREF[s.tab]);
        tab.current = s.tab;
        // A tab's first visit plays its entrance; give it time to settle before measuring.
        await wait(visited.current.has(s.tab) ? 320 : 620);
        visited.current.add(s.tab);
      } else {
        await wait(140);
      }
      setStep(s.target);
      let next: Rect | null = null;
      const t = s.target ? targets.get(s.target) : null;
      if (t?.ref.current) {
        await frames(); // sample content (if any) lays out
        next = await measure(t.ref);
        // Scroll only when the part's top isn't on screen (a tall part may run under the card),
        // and then sit it a little way down the screen, clear of the status bar and the header.
        const visibleBottom = screen.current.h - screen.current.bottom - 160;
        if (!next || next.y < screen.current.top + 8 || next.y > visibleBottom) {
          // Its layout y is only relative to its parent (a part inside a card would be off), so
          // measure it with the list at the top, where screen position = position in the list.
          const list = scrolls.get(s.tab)?.current;
          list?.scrollTo({ y: 0, animated: false });
          await frames();
          const atTop = await measure(t.ref);
          const y = atTop ? atTop.y : t.y;
          list?.scrollTo({ y: Math.max(0, y - screen.current.top - 96), animated: false });
          await frames();
          next = await measure(t.ref);
        }
      } else if (s.target === null) {
        scrolls.get(s.tab)?.current?.scrollTo({ y: 0, animated: true });
      }
      // Warm up the next tab while this tip is read, so moving there doesn't stutter.
      const after = STEPS[i + 1];
      if (after && after.tab !== s.tab) router.prefetch(TAB_HREF[after.tab]);
      setRect(next);
      setIndex(i);
      setBusy(false);
    },
    [targets, scrolls],
  );

  const start = useCallback(() => {
    tab.current = null;
    setIndex(0);
    setRect(null);
    setStep(null);
    setOpen(true);
    go(0);
  }, [go]);

  useEffect(() => {
    if (!ready || !userId || kv.get(doneKey(userId)) === '1') return;
    const t = setTimeout(start, 900);
    return () => clearTimeout(t);
  }, [ready, userId, start]);

  const finish = (then?: () => void) => {
    kv.set(doneKey(userId), '1');
    setOpen(false);
    setStep(null);
    if (tab.current !== 'index') router.navigate('/');
    tab.current = 'index';
    scrolls.get('index')?.current?.scrollTo({ y: 0, animated: true });
    then?.();
  };

  const api = useMemo(() => ({ step: open ? step : null, start, targets, scrolls }), [open, step, start, targets, scrolls]);

  return (
    <TourContext.Provider value={api}>
      {children}
      {open ? (
        <Spotlight
          index={index}
          rect={rect}
          busy={busy}
          onNext={() => go(Math.min(index + 1, STEPS.length - 1))}
          onSkip={() => finish()}
          onAddFriend={() => finish(() => setTimeout(() => router.push('/add-friend'), 250))}
          onDone={() => finish()}
        />
      ) : null}
    </TourContext.Provider>
  );
}

function Spotlight({
  index,
  rect,
  busy,
  onNext,
  onSkip,
  onAddFriend,
  onDone,
}: {
  index: number;
  rect: Rect | null;
  busy: boolean;
  onNext: () => void;
  onSkip: () => void;
  onAddFriend: () => void;
  onDone: () => void;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { tabBarBottom } = useFloatingInsets();
  const reduce = useReducedMotion();
  const s = STEPS[index];
  const last = index === STEPS.length - 1;
  const [cardH, setCardH] = useState(200);

  const hole = rect
    ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.w + PAD * 2, h: rect.h + PAD * 2, r: (s.r ?? 22) + PAD }
    : { x: W / 2, y: H / 2, w: 0, h: 0, r: 0 };

  // Keep the card clear of the spotlight and of the tab bar.
  const minTop = insets.top + 8;
  const maxBottom = H - (tabBarBottom + chrome.tabBarHeight + 12);
  let cardTop: number;
  if (!rect) cardTop = (H - cardH) / 2;
  else {
    const below = hole.y + hole.h + 14;
    const above = hole.y - 14 - cardH;
    cardTop = below + cardH <= maxBottom ? below : above >= minTop ? above : Math.max(minTop, maxBottom - cardH);
  }
  cardTop = Math.min(Math.max(cardTop, minTop), Math.max(minTop, maxBottom - cardH));

  const x = useSharedValue(hole.x);
  const y = useSharedValue(hole.y);
  const w = useSharedValue(hole.w);
  const h = useSharedValue(hole.h);
  const r = useSharedValue(hole.r);
  const top = useSharedValue(cardTop);
  const shown = useSharedValue(0);

  useEffect(() => {
    const cfg = { duration: reduce ? 0 : 420, easing: Easing.out(Easing.cubic) };
    x.set(withTiming(hole.x, cfg));
    y.set(withTiming(hole.y, cfg));
    w.set(withTiming(hole.w, cfg));
    h.set(withTiming(hole.h, cfg));
    r.set(withTiming(hole.r, cfg));
    top.set(withTiming(cardTop, cfg));
  }, [hole.x, hole.y, hole.w, hole.h, hole.r, cardTop, reduce, x, y, w, h, r, top]);

  useEffect(() => {
    shown.set(withTiming(busy ? 0 : 1, { duration: busy ? 120 : 220 }));
  }, [busy, shown]);

  const dim = useAnimatedStyle(() => ({
    left: x.get() - B,
    top: y.get() - B,
    width: w.get() + B * 2,
    height: h.get() + B * 2,
    borderRadius: r.get() + B,
  }));
  const ring = useAnimatedStyle(() => ({
    left: x.get() - 2,
    top: y.get() - 2,
    width: w.get() + 4,
    height: h.get() + 4,
    borderRadius: r.get() + 2,
    opacity: w.get() > 4 ? 1 : 0,
  }));
  const card = useAnimatedStyle(() => ({ top: top.get(), opacity: shown.get(), transform: [{ translateY: (1 - shown.get()) * 8 }] }));

  const next = () => {
    if (busy) return;
    Haptics.selectionAsync();
    onNext();
  };

  return (
    <Animated.View entering={FadeIn.duration(300)} style={[styles.layer, WEB_CLIP]}>
      <Pressable accessibilityLabel="Next tip" onPress={last ? undefined : next} style={StyleSheet.absoluteFill}>
        <Animated.View pointerEvents="none" style={[styles.dim, dim]} />
        <Animated.View pointerEvents="none" style={[styles.ring, ring]} />
      </Pressable>

      <Animated.View onLayout={(e) => setCardH(e.nativeEvent.layout.height)} style={[styles.card, card]}>
        <View style={[styles.cardTop, !rect && styles.cardTopCentre]}>
          <Noor size={rect ? 46 : 66} mood={last ? 'wow' : 'happy'} hop={index} />
          <View style={[styles.flex1, !rect && styles.centreText]}>
            <Text variant="headline" align={rect ? undefined : 'center'}>
              {s.title}
            </Text>
            <Text variant="subhead" color={colors.textSecondary} align={rect ? undefined : 'center'} style={styles.body}>
              {s.body}
            </Text>
          </View>
        </View>
        {last ? (
          <View style={styles.finish}>
            <Button title="Add your first friend" onPress={onAddFriend} />
            <Button title="Start praying" variant="ghost" onPress={onDone} />
          </View>
        ) : (
          <View style={styles.footer}>
            <View style={styles.dots}>
              {STEPS.slice(0, -1).map((_, i) => (
                <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={10} style={styles.skip}>
              <Text variant="subhead" weight="600" color={colors.textSecondary}>
                Skip
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={next} style={styles.next}>
              <Text variant="subhead" weight="600" color="#FFFFFF">
                {index === 0 ? 'Show me' : 'Next'}
              </Text>
            </Pressable>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, elevation: 1000, overflow: 'hidden' },
  dim: { position: 'absolute', borderWidth: B, borderColor: 'rgba(6,21,14,0.7)' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  card: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    padding: space.lg,
    gap: space.md,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    boxShadow: shadow.float,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cardTopCentre: { flexDirection: 'column', paddingTop: space.sm },
  centreText: { alignItems: 'center' },
  flex1: { flex: 1 },
  body: { marginTop: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dots: { flex: 1, flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D9D9D5' },
  dotOn: { width: 18, backgroundColor: colors.accent },
  skip: { paddingHorizontal: 4, height: 40, justifyContent: 'center' },
  next: { height: 40, paddingHorizontal: 20, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  finish: { gap: space.xs },
});
