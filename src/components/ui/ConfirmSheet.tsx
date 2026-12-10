import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ClayButton } from '@/components/clay/ClayButton';

import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, space } from '@/theme/tokens';

/**
 * A bottom-sheet "are you sure?" for the few actions that need one (sign out, delete account).
 * Big icon, one sentence, the action, and a plain way back.
 */
export function ConfirmSheet({
  open,
  onClose,
  icon,
  title,
  message,
  confirmTitle,
  danger = false,
  onConfirm,
  noor,
}: {
  open: boolean;
  onClose: () => void;
  icon: IconName;
  title: string;
  message: string;
  confirmTitle: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  /** Noor in place of the icon, in the clay style (e.g. waving goodbye). */
  noor?: 'wave';
}) {
  const [busy, setBusy] = useState(false);
  const tint = danger ? '#C2453A' : colors.accentStrong;
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  if (noor) {
    return (
      <Sheet open={open} onClose={busy ? () => {} : onClose}>
        <View style={styles.body}>
          <View style={styles.stage}>
            <View style={styles.glow} />
            <WavingNoor play={open} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.clayTitle} weight="800" color="#14323B" align="center">
              {title}
            </Text>
            <Text style={styles.clayBody} weight="400" color="#626D69" align="center">
              {message}
            </Text>
          </View>
          <View style={styles.clayActions}>
            <ClayButton title={confirmTitle} loading={busy} onPress={confirm} />
            <ClayButton ghost title="Stay signed in" disabled={busy} onPress={onClose} />
          </View>
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose}>
      <View style={styles.body}>
        <View style={[styles.badge, { backgroundColor: danger ? '#FBEAE8' : colors.accentSoft }]}>
          <Icon name={icon} size={30} strokeWidth={2} color={tint} />
        </View>
        <View style={styles.copy}>
          <Text variant="title2" align="center">
            {title}
          </Text>
          <Text variant="body" color={colors.textSecondary} align="center">
            {message}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            title={confirmTitle}
            variant={danger ? 'danger' : 'primary'}
            loading={busy}
            onPress={confirm}
          />
          <Button title="Cancel" variant="neutral" disabled={busy} onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}

const WAVE = { src: require('@/assets/images/clay/noor-wave.png'), ratio: 207 / 351 };
const NOOR_H = 132;

/** Noor saying goodbye: a little hop as the sheet opens, then a gentle side-to-side wave. */
function WavingNoor({ play }: { play: boolean }) {
  const reduce = useReducedMotion();
  const rock = useSharedValue(0);
  const hop = useSharedValue(0);
  useEffect(() => {
    if (!play || reduce) return;
    hop.set(0);
    hop.set(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 380, easing: Easing.bounce })));
    rock.set(-1);
    rock.set(withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => {
      cancelAnimation(rock);
      cancelAnimation(hop);
    };
  }, [play, reduce, rock, hop]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -18 * hop.get() }, { rotate: `${5 * rock.get()}deg` }],
  }));
  return (
    <Animated.View style={[styles.noor, style]}>
      <Image source={WAVE.src} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} accessibilityLabel="Noor waving goodbye" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { width: 150, height: NOOR_H + 8, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 132, height: 132, borderRadius: 66, backgroundColor: '#E3F4FD' },
  noor: { width: NOOR_H * WAVE.ratio, height: NOOR_H, transformOrigin: 'bottom', marginBottom: 4 },
  clayTitle: { fontSize: 26, lineHeight: 31, letterSpacing: -0.4 },
  clayBody: { fontSize: 15.5, lineHeight: 21, letterSpacing: 0 },
  clayActions: { alignSelf: 'stretch', gap: 6, marginTop: space.xs },
  body: { alignItems: 'center', gap: space.lg, paddingTop: space.md },
  badge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: space.sm, maxWidth: 320 },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.xs },
});
