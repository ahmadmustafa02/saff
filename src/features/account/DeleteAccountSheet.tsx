import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ClayButton } from '@/components/clay/ClayButton';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { space } from '@/theme/tokens';

const WORRY = { src: require('@/assets/images/clay/noor-worry.png'), ratio: 164 / 351 };
const FLAME = require('@/assets/images/clay/icon-flame.png');
const FLOWERS = require('@/assets/images/clay/flowers-pink.png');
const NOOR_H = 128;
const INK = '#14323B';
const SUB = '#626D69';
const RED = '#C2453A';

/**
 * "Delete your account?" in the clay style. Noor is worried, and the sheet gently shows what goes
 * with the account (the streak, the gardens friends share, the chats) before the choice. Staying is
 * the big green button; deleting stays one clear tap away.
 */
export function DeleteAccountSheet({
  open,
  onClose,
  onConfirm,
  streak,
  friendNames,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  streak: number;
  friendNames: string[];
}) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  const n = friendNames.length;
  const who =
    n === 0 ? null : n === 1 ? friendNames[0] : n === 2 ? `${friendNames[0]} and ${friendNames[1]}` : `${friendNames[0]}, ${friendNames[1]} and ${n - 2} more`;

  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose}>
      <View style={styles.body}>
        <View style={styles.stage}>
          <View style={styles.glow} />
          <WorriedNoor play={open} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title} weight="800" color={INK} align="center">
            Leaving your saff?
          </Text>
          <Text style={styles.text} weight="400" color={SUB} align="center">
            {who ? `${who} would miss you praying beside them.` : 'Every prayer you’ve scanned is part of your story here.'}
          </Text>
        </View>

        <View style={styles.stakes}>
          {streak > 0 ? (
            <Stake img={FLAME}>
              Your <Text weight="800" color={INK}>{streak}-day</Text> streak
            </Stake>
          ) : null}
          {n > 0 ? (
            <Stake img={FLOWERS}>
              {n === 1 ? 'The garden' : `${n} gardens`} you’re growing together
            </Stake>
          ) : null}
          <Stake emoji="💬">Your chats, groups and keepsakes</Stake>
          <Text style={styles.forever} weight="600" color={SUB} align="center">
            All of it is deleted for good. This can’t be undone.
          </Text>
        </View>

        <View style={styles.actions}>
          <ClayButton title="Stay with my saff" disabled={busy} onPress={onClose} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete my account forever"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={confirm}
            style={({ pressed }) => [styles.delete, pressed && { opacity: 0.5 }]}>
            <Text style={styles.deleteText} weight="700" color={RED}>
              {busy ? 'Deleting…' : 'Delete my account'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}

function Stake({ img, emoji, children }: { img?: number; emoji?: string; children: React.ReactNode }) {
  return (
    <View style={styles.stake}>
      <View style={styles.stakeIcon}>
        {img ? <Image source={img} style={styles.stakeImg} contentFit="contain" /> : <Text style={styles.emoji}>{emoji}</Text>}
      </View>
      <Text style={styles.stakeText} weight="600" color={INK} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

/** Noor, hands on cheeks: a little worried shiver when the sheet opens, then a slow breath. */
function WorriedNoor({ play }: { play: boolean }) {
  const reduce = useReducedMotion();
  const shake = useSharedValue(0);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!play || reduce) return;
    const t = { duration: 70, easing: Easing.inOut(Easing.quad) };
    shake.set(
      withDelay(
        250,
        withSequence(withTiming(1, t), withTiming(-1, t), withTiming(0.8, t), withTiming(-0.8, t), withTiming(0.4, t), withTiming(0, t)),
      ),
    );
    breath.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => {
      cancelAnimation(shake);
      cancelAnimation(breath);
    };
  }, [play, reduce, shake, breath]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: 3 * shake.get() }, { rotate: `${3 * shake.get()}deg` }, { scaleY: 1 + 0.02 * breath.get() }],
  }));
  return (
    <Animated.View style={[styles.noor, style]}>
      <Image source={WORRY.src} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} accessibilityLabel="Noor looking worried" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space.lg, paddingTop: space.md },
  stage: { width: 150, height: NOOR_H + 8, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 128, height: 128, borderRadius: 64, backgroundColor: '#FDEFE3' },
  noor: { width: NOOR_H * WORRY.ratio, height: NOOR_H, transformOrigin: 'bottom', marginBottom: 4 },
  copy: { gap: 6, maxWidth: 320 },
  title: { fontSize: 26, lineHeight: 31, letterSpacing: -0.4 },
  text: { fontSize: 15.5, lineHeight: 21, letterSpacing: 0 },
  stakes: { alignSelf: 'stretch', gap: 10, padding: 14, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FFF8EA' },
  stake: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stakeIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  stakeImg: { width: 22, height: 22 },
  emoji: { fontSize: 17, lineHeight: 22 },
  stakeText: { flex: 1, fontSize: 15, lineHeight: 20 },
  forever: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  actions: { alignSelf: 'stretch', gap: 4, marginTop: space.xs },
  delete: { height: 48, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 16, lineHeight: 22 },
});
