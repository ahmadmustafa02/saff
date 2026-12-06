import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, motion, radius, space } from '@/theme/tokens';

export type ToastTone = 'success' | 'error' | 'info';

type ToastOptions = {
  message: string;
  /** Picked from the wording when not given. */
  tone?: ToastTone;
  /** Undo instead of "are you sure?" pop-ups. */
  onUndo?: () => void;
  durationMs?: number;
};

type ToastApi = { show: (opts: ToastOptions) => void };

const ToastContext = createContext<ToastApi | null>(null);

/** Most calls just pass a message, so read the tone from it. */
function toneOf(message: string): ToastTone {
  if (/^(Couldn|Can’t|Can't|Something went wrong|No group|This group is full|Only admins|That isn|That’s your own)/i.test(message)) return 'error';
  if (/(is in your saff|sent|saved|copied|added|removed|renamed|Welcome back|Paused\.|Request sent|is now an admin|You left|Thanks|Nudge sent|Found)/i.test(message)) return 'success';
  return 'info';
}

const TONE = {
  success: { bg: colors.accentSoft, fg: colors.accentStrong },
  error: { bg: '#FBEAE8', fg: '#B3261E' },
  info: { bg: '#EEF1F5', fg: '#4A5568' },
} as const;

function ToneIcon({ tone }: { tone: ToastTone }) {
  const t = TONE[tone];
  return (
    <View style={[styles.icon, { backgroundColor: t.bg }]}>
      {tone === 'success' ? (
        <Icon name="check" size={15} strokeWidth={3} color={t.fg} />
      ) : tone === 'error' ? (
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M12 7v6M12 17h.01" stroke={t.fg} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      ) : (
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M12 11v6M12 7h.01" stroke={t.fg} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      )}
    </View>
  );
}

/**
 * Small notices ("Ahmad is in your saff"): a white card that drops in from the top,
 * with an icon for its tone. Tap to dismiss; it also leaves on its own.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastOptions | null>(null);
  const visible = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    visible.set(withTiming(0, { duration: motion.toastOut, easing: motion.easeOut }));
  }, [visible]);

  const show = useCallback(
    (opts: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setCurrent(opts);
      visible.set(0);
      visible.set(withSpring(1, { damping: 18, stiffness: 220 }));
      const words = opts.message.split(' ').length;
      timer.current = setTimeout(hide, opts.durationMs ?? Math.min(7000, 2600 + words * 180));
    },
    [hide, visible],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, visible.get() * 1.4),
    transform: [{ translateY: (1 - visible.get()) * -36 }, { scale: 0.96 + visible.get() * 0.04 }],
  }));

  const api = useMemo(() => ({ show }), [show]);
  const tone = current ? (current.tone ?? toneOf(current.message)) : 'info';

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
        <Animated.View
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          pointerEvents={current ? 'auto' : 'none'}
          style={[styles.wrap, { top: insets.top + space.sm }, style]}>
          <PressableScale accessibilityHint="Dismisses this message" onPress={hide} pressedScale={0.98} style={styles.toast}>
            <ToneIcon tone={tone} />
            <Text variant="subhead" weight="500" style={styles.message}>
              {current?.message}
            </Text>
            {current?.onUndo ? (
              <PressableScale
                accessibilityRole="button"
                onPress={() => {
                  current.onUndo?.();
                  hide();
                }}
                hitSlop={8}
                style={styles.undo}>
                <Text variant="subhead" weight="600" color={colors.accentStrong}>
                  Undo
                </Text>
              </PressableScale>
            ) : null}
          </PressableScale>
        </Animated.View>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  layer: { alignItems: 'center' },
  wrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  toast: {
    maxWidth: 440,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: radius.lg + 2,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
    boxShadow: '0 10px 30px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.06)',
  },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  message: { flex: 1, lineHeight: 20 },
  undo: { height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.accentSoft, justifyContent: 'center' },
});
