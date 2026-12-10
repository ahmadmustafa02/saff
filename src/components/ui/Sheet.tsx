import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space } from '@/theme/tokens';

/**
 * Bottom sheet: dims the screen, slides up from the bottom, and closes on a tap outside
 * or a downward swipe (carrying the finger's speed). Used instead of system alerts for choices.
 */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const offscreen = Dimensions.get('window').height;
  const y = useSharedValue(offscreen);
  // True once the popup window is on screen. Starting the slide before that drops its first frames on Android.
  const shown = useRef(false);
  const dim = useSharedValue(0);
  // The sheet lives in a modal, where screens can't make room for the keyboard, so it rises above it itself.
  const kb = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      kb.set(withTiming(e.endCoordinates.height, { duration: e.duration || 220, easing: ease })),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', (e) =>
      kb.set(withTiming(0, { duration: e?.duration || 200, easing: ease })),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [kb]);

  if (open && !mounted) setMounted(true);

  const unmount = () => {
    shown.current = false;
    setMounted(false);
  };

  const enter = () => {
    y.set(withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) }));
    dim.set(withTiming(1, { duration: 240 }));
  };

  useEffect(() => {
    if (open) {
      if (shown.current) enter();
    } else if (mounted) {
      dim.set(withTiming(0, { duration: 180 }));
      y.set(
        withTiming(offscreen, { duration: 220, easing: Easing.in(Easing.cubic) }, (done) => {
          if (done) runOnJS(unmount)();
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted, y, dim, offscreen]);

  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    onUpdate: (e) => {
      'worklet';
      // Follows the finger down; resists going up.
      y.set(e.translationY > 0 ? e.translationY : e.translationY / 6);
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 120 || e.velocityY > 900) runOnJS(onClose)();
      else y.set(withSpring(0, { damping: 26, stiffness: 260, velocity: e.velocityY }));
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() - kb.get() }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: dim.get() * 0.45 }));

  if (!mounted) return null;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none"
      onShow={() => {
        shown.current = true;
        if (open) enter();
      }}
      onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }, sheetStyle]}>
          <View style={styles.handle} />
          {children}
        </Animated.View>
      </GestureDetector>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: '#000' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderCurve: 'continuous',
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.md,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.15)', marginBottom: space.xs },
});
