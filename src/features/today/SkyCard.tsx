import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { BrassButton } from "@/components/clay/BrassButton";
import { sceneLight } from "@/components/clay/ClayScene";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import {
  PRAYER_LABEL,
  type PrayerName,
  type PrayerWindow,
  type SkyPeriod,
} from "@/features/prayer/times";
import { TodayScene, useRise, useSceneIntro, type ScenePose } from "@/features/today/TodayScene";
import { formatClockFull, formatCountdown } from "@/lib/format";
import { colors, radius, space } from "@/theme/tokens";

/** Under this much time left, Noor looks worried and the button says so. */
const CLOSING_MS = 15 * 60 * 1000;

/**
 * The heart of Today: the prayer that matters now, in Noor's garden under the current sky.
 * Each fact is said once: a status chip, the prayer's name, and when. The Scan button sits
 * below the scene, and only when you can scan.
 */
export function SkyCard({
  now,
  open,
  next,
  sky,
  sent,
  paused,
}: {
  now: Date;
  open: PrayerWindow | null;
  next: PrayerWindow | null;
  sky: SkyPeriod;
  sent: Partial<Record<PrayerName, Date>>;
  paused: boolean;
}) {
  const light = sceneLight(sky);
  const t = light === "night" ? { title: "#FFFFFF", when: "#FFFFFF" } : { title: "#1B2B2D", when: "#24383B" };
  const intro = useSceneIntro();
  const chipRise = useRise(intro, 150);
  const titleRise = useRise(intro, 250);
  const whenRise = useRise(intro, 350);

  const openSent = open ? sent[open.name] : undefined;
  const canSnap = !!open && !openSent && !paused;
  const left = canSnap ? open!.end.getTime() - now.getTime() : 0;
  const closing = canSnap && left < CLOSING_MS;

  let chip: { text: string; tone: "open" | "quiet" | "paused" };
  if (paused) chip = { text: "Paused today", tone: "paused" };
  else if (canSnap) chip = { text: closing ? "Closing soon" : "Now open", tone: "open" };
  else chip = { text: "Up next", tone: "quiet" };

  // What you've already done sits at the bottom: the card leads with what's next.
  const prayedNote =
    openSent && !paused
      ? `${PRAYER_LABEL[open!.name]} prayed · ${formatClockFull(openSent)}`
      : null;

  const focus = canSnap ? open! : next;
  const title = focus ? PRAYER_LABEL[focus.name] : "Rest well";
  const when = canSnap
    ? `${formatCountdown(left)} left`
    : paused
      ? "Your streaks are safe"
      : next
        ? `in ${formatCountdown(next.start.getTime() - now.getTime())}\nat ${formatClockFull(next.start)}`
        : "All five done for today";

  const pose: ScenePose = paused
    ? "sleep"
    : canSnap
      ? closing
        ? "worry"
        : "flower"
      : openSent
        ? "cheer"
        : light === "night"
          ? "sleep"
          : "wave";

  return (
    <View style={styles.card}>
      <TodayScene light={light} pose={pose} intro={intro}>
        {(s) => (
          <>
            <Animated.View style={[styles.chip, { left: 14 * s, top: 13 * s, height: 25 * s, paddingLeft: 9 * s, paddingRight: 11 * s, gap: 6 * s }, chip.tone === "paused" && styles.chipPaused, chipRise]}>
              {chip.tone === "paused" ? (
                <Icon name="moon" size={12 * s} color="#5B4290" />
              ) : (
                <PulseDot s={s} color={chip.tone === "open" ? (closing ? colors.flame : "#1F8A59") : "#9AA3A8"} pulse={chip.tone === "open"} />
              )}
              <Text weight="500" color={chip.tone === "paused" ? "#5B4290" : "#1D2B2A"} style={{ fontSize: 12.5 * s, lineHeight: 17 * s, letterSpacing: 0 }}>
                {chip.text}
              </Text>
            </Animated.View>
            <Animated.View style={[styles.abs, { left: 16 * s, top: 44 * s, right: 150 * s }, titleRise]}>
              <Text color={t.title} accessibilityRole="header" numberOfLines={1} style={[styles.title, { fontSize: 39 * s, lineHeight: 43 * s, letterSpacing: -0.6 * s }]}>
                {title}
              </Text>
            </Animated.View>
            <Animated.View style={[styles.abs, { left: 17 * s, top: 93 * s }, whenRise]}>
              <Text weight="500" color={t.when} tabular style={{ fontSize: 14.5 * s, lineHeight: 20 * s, letterSpacing: 0 }}>
                {when}
              </Text>
            </Animated.View>
            {paused ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Manage excused mode"
                onPress={() => router.push("/excused")}
                style={styles.corner}
              >
                <Text variant="footnote" weight="600" color="#5B4290">
                  Manage
                </Text>
              </PressableScale>
            ) : null}
          </>
        )}
      </TodayScene>

      {canSnap ? (
        <View style={styles.footer}>
          <BrassButton
            title="Scan your mat"
            subtitle={`${PRAYER_LABEL[open!.name]} closes in ${formatCountdown(left)}`}
            accessibilityLabel={`Scan your mat for ${PRAYER_LABEL[open!.name]}`}
            onPress={() => router.push("/snap")}
          />
        </View>
      ) : null}
      {prayedNote ? (
        <View style={styles.footer}>
          <View style={styles.prayed}>
            <View style={styles.prayedTick}>
              <Icon name="check" size={12} strokeWidth={3.2} color="#FFFFFF" />
            </View>
            <Text variant="subhead" weight="600" color={colors.accentStrong}>
              {prayedNote}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The chip's dot, with the mockup's soft ring that pulses every 1.8s. */
function PulseDot({ s, color, pulse }: { s: number; color: string; pulse: boolean }) {
  const reduce = useReducedMotion();
  const k = useSharedValue(0);
  useEffect(() => {
    if (!pulse || reduce) return;
    k.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.bezier(0.25, 0.1, 0.25, 1) }), -1, true));
  }, [k, pulse, reduce]);
  const ring = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ scale: (7 + 10 * k.get()) / 17 }] }));
  return (
    <View style={{ width: 7 * s, height: 7 * s, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[styles.ring, { width: 17 * s, height: 17 * s, borderRadius: 9 * s }, ring]} />
      <View style={{ width: 7 * s, height: 7 * s, borderRadius: 4 * s, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  abs: { position: "absolute" },
  chip: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 99,
    backgroundColor: "#FFFFFF",
  },
  chipPaused: { backgroundColor: "rgba(238,233,246,0.95)" },
  ring: { position: "absolute", backgroundColor: "rgba(31,138,89,0.18)" },
  title: { fontFamily: "Nunito_900Black" },
  prayed: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    height: 48,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: colors.accentSoft,
  },
  prayedTick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  corner: {
    position: "absolute",
    right: space.md,
    top: space.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(238,233,246,0.95)",
  },
  footer: {},
});
