import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { SaffAlarm } from "../../modules/saff-alarm";

import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Gradient } from "@/components/ui/Gradient";
import { Text } from "@/components/ui/Text";
import { PRAYER_LABEL } from "@/features/prayer/times";
import { usePrayerDay } from "@/features/prayer/usePrayerDay";
import { checkPrayerMat, warmUpMatModel } from "@/features/snap/matCheck";
import { useToday } from "@/features/today/TodayProvider";
import { DEV_PREVIEW } from "@/lib/devPreview";
import { formatClockFull, formatCountdown } from "@/lib/format";
import { colors, motion, radius, space } from "@/theme/tokens";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The arch the mat is framed in: a round top like a mihrab, softly rounded at the foot. */
const FW = 270;
const FH = 336;
const ARCH = (() => {
  const i = 1.5;
  const r = FW / 2 - i;
  const b = FH - i;
  const c = 22;
  return `M${i} ${b - c} V${FW / 2} A${r} ${r} 0 0 1 ${FW - i} ${FW / 2} V${b - c} Q${FW - i} ${b} ${FW - i - c} ${b} H${i + c} Q${i} ${b} ${i} ${b - c} Z`;
})();

type Phase = "scanning" | "sent" | "failed";

/** After this long without a match, offer the way out. */
const STRUGGLE_MS = 6000;

/**
 * Salah Snap: frame your prayer mat in the arch and tap. The photo is checked on the
 * phone by a small image model and deleted straight away; friends only see the time.
 */
export default function SnapScreen() {
  const insets = useSafeAreaInsets();
  const { now, open: openNow, windows } = usePrayerDay();
  // Dev builds only: /snap?test=1 runs the mat check without a prayer window and sends nothing.
  const { test, found, makeup } = useLocalSearchParams<{
    test?: string;
    found?: string;
    /** Making up a missed prayer (qada): its name, from the "Make up" sheet on Today. */
    makeup?: string;
  }>();
  // A make-up scans the missed prayer instead of the open one, once its time has ended.
  const makeupWindow = makeup ? (windows.find((w) => w.name === makeup && w.end.getTime() < now.getTime()) ?? null) : null;
  const isMakeUp = !!makeupWindow;
  const open = isMakeUp ? makeupWindow : openNow;
  const testMode = __DEV__ && test === "1";
  // Web design preview (`?devapp&test=1`): no camera, just the overlay; `found=1` shows the found state.
  const designPreview = DEV_PREVIEW && testMode;
  const { sent, markSent } = useToday();
  const toast = useToast();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [cameraReady, setCameraReady] = useState(false);
  // The model only looks at 224×224, so capture small photos: far faster than full resolution.
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>(() =>
    DEV_PREVIEW && found === "1" ? "sent" : "scanning",
  );
  const [struggling, setStruggling] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);
  const [scanKey, setScanKey] = useState(0);
  /** Why sending failed: shown on the screen, and scanning stops until you try again. */
  const [failure, setFailure] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const shake = useSharedValue(0);
  const pulse = useSharedValue(0);
  const fill = useSharedValue(DEV_PREVIEW && found === "1" ? 1 : 0);
  const sweep = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  // The green light sweeping the arch while it looks.
  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(
      withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(sweep);
  }, [sweep, reduceMotion]);

  // Load the model while the camera starts, so the check feels instant.
  useEffect(() => {
    warmUpMatModel().catch(() => {});
  }, []);

  const alreadySent = open ? !!sent[open.name] : false;

  const send = async () => {
    if (!open) return;
    const window = open;
    setPhase("sent");
    fill.set(withTiming(1, { duration: 360, easing: motion.easeOut }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const { at, queued } = await markSent(window, { madeUp: isMakeUp });
      // Snapping the mat is what turns the Fajr alarm off.
      SaffAlarm.stopRinging();
      setTimeout(() => {
        // Noor celebrates; the after-prayer tasbih is one tap from there.
        router.replace({
          pathname: "/sent",
          params: isMakeUp ? { prayer: window.name, madeup: "1" } : { prayer: window.name },
        });
        if (queued)
          toast.show({
            message: `${PRAYER_LABEL[window.name]} saved · ${formatClockFull(at)}. It sends when you’re online.`,
          });
      }, 1100);
    } catch (e) {
      fill.set(withTiming(0, { duration: 200 }));
      const msg = e instanceof Error ? e.message : "";
      // The server checks the real time. If it says the window closed while this phone still
      // thinks it's open, the phone's clock is off; otherwise the prayer's time really ended.
      const closed = msg.includes("window has closed");
      const phoneThinksOpen = window.end.getTime() > Date.now();
      setFailure(
        isMakeUp
          ? {
              title: "Couldn’t save your make-up",
              body: "Check your connection and try again.",
            }
          : closed && phoneThinksOpen
          ? {
              title: "Your phone’s time looks wrong",
              body: "Saff checks the real time. Turn on automatic date and time in your phone’s settings, then try again.",
            }
          : closed
            ? {
                title: `${PRAYER_LABEL[window.name]} time has ended`,
                body: "This prayer’s window closed before your scan was sent.",
              }
            : {
                title: "Couldn’t send your scan",
                body: "Check your connection and try again.",
              },
      );
      setPhase("failed");
    }
  };

  const canScan =
    cameraReady &&
    !!permission?.granted &&
    (testMode || (!!open && !alreadySent));

  /**
   * Auto-scan, like a QR scanner: quietly checks a frame every moment until it sees the mat,
   * then sends on its own. No shutter button, no retakes.
   */
  useEffect(() => {
    if (!canScan || phase !== "scanning") return;
    let cancelled = false;
    const started = Date.now();
    let errors = 0;
    pulse.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 700 }),
          withTiming(0, { duration: 700 }),
        ),
        -1,
      ),
    );
    const struggleTimer = setTimeout(
      () => !cancelled && setStruggling(true),
      STRUGGLE_MS,
    );

    const loop = async () => {
      while (!cancelled) {
        try {
          const photo = await camera.current?.takePictureAsync({
            quality: 0.25,
            shutterSound: false,
            exif: false,
          });
          if (!photo || cancelled) break;
          const result = await checkPrayerMat({
            uri: photo.uri,
            width: photo.width,
            height: photo.height,
          });
          if (cancelled) break;
          errors = 0;
          setSeen(
            result.top
              .map((t) => `${t.label} ${Math.round(t.p * 100)}%`)
              .join(" · "),
          );
          if (result.ok) {
            pulse.set(withTiming(0, { duration: 150 }));
            if (testMode) {
              setPhase("sent");
              fill.set(
                withTiming(1, { duration: 360, easing: motion.easeOut }),
              );
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              );
              toast.show({
                message: `Test: found your prayer mat in ${((Date.now() - started) / 1000).toFixed(1)}s`,
              });
              setTimeout(() => {
                fill.set(withTiming(0, { duration: 250 }));
                setStruggling(false);
                setPhase("scanning");
                setScanKey((k) => k + 1);
              }, 1800);
            } else {
              await send();
            }
            return;
          }
        } catch (e) {
          errors++;
          console.warn("[mat] scan failed", e);
          if (errors === 3)
            toast.show({
              message: __DEV__
                ? `Check failed: ${e instanceof Error ? e.message : String(e)}`
                : "Having trouble with the camera.",
            });
          if (errors >= 3) setStruggling(true);
        }
        await new Promise((r) => setTimeout(r, errors ? 900 : 80));
      }
    };
    loop();
    return () => {
      cancelled = true;
      clearTimeout(struggleTimer);
      pulse.set(withTiming(0, { duration: 150 }));
    };
    // send/fill/pulse/toast are stable for this screen; restart only when scanning conditions change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canScan, phase, scanKey, testMode]);

  const archStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }, { scale: 1 + 0.03 * fill.get() }],
  }));
  const strokeProps = useAnimatedProps(() => ({
    strokeOpacity: 0.95 - 0.35 * pulse.get(),
  }));
  const fillProps = useAnimatedProps(() => ({
    fillOpacity: 0.45 * fill.get(),
  }));
  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -60 + sweep.get() * (FH + 60) }],
    opacity: 1 - fill.get(),
  }));

  const header = (
    <View style={[styles.header, { top: insets.top + space.sm }]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={() => router.back()}
        style={styles.round}
      >
        <Icon
          name="close"
          color={colors.textInverse}
          size={18}
          strokeWidth={2.4}
        />
      </PressableScale>
      <View style={styles.caption} pointerEvents="none">
        <Text
          style={styles.prayerName}
          weight="800"
          color={colors.textInverse}
          align="center"
        >
          {testMode
            ? "Test mode"
            : isMakeUp
              ? `Making up ${PRAYER_LABEL[open!.name]}`
              : open
                ? PRAYER_LABEL[open.name]
                : "No prayer open"}
        </Text>
        <Text
          variant="footnote"
          weight="600"
          color={colors.textInverseSecondary}
          align="center"
          tabular
        >
          {testMode
            ? "Nothing is sent"
            : isMakeUp
              ? "Missed prayer · made up"
              : open
                ? `${formatCountdown(open.end.getTime() - now.getTime())} left`
                : " "}
        </Text>
      </View>
      <View style={styles.roundSpacer} />
    </View>
  );

  // Nothing to snap right now. (Not after this scan sent: the prayer counts as sent the moment it's
  // saved, and the success animation keeps playing until the celebration screen takes over.)
  if (!testMode && phase !== "sent" && (!open || alreadySent)) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <StatusBar style="light" />
        {header}
        <Icon
          name={alreadySent ? "check" : "moon"}
          color={colors.textInverse}
          size={36}
          strokeWidth={1.6}
        />
        <Text variant="title2" color={colors.textInverse} align="center">
          {alreadySent
            ? `${PRAYER_LABEL[open!.name]} is already sent`
            : "No prayer is open right now"}
        </Text>
        <Text
          variant="callout"
          color={colors.textInverseSecondary}
          align="center"
          style={styles.narrow}
        >
          {alreadySent
            ? "Your saff can see it. See you at the next prayer."
            : "You can scan your mat once the next prayer time begins."}
        </Text>
      </View>
    );
  }

  // Sending failed: stop scanning and say why, instead of retrying in a loop.
  if (phase === "failed" && failure) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <StatusBar style="light" />
        {header}
        <Icon
          name="close"
          color={colors.textInverse}
          size={36}
          strokeWidth={1.8}
        />
        <Text variant="title2" color={colors.textInverse} align="center">
          {failure.title}
        </Text>
        <Text
          variant="callout"
          color={colors.textInverseSecondary}
          align="center"
          style={styles.narrow}
        >
          {failure.body}
        </Text>
        <Button
          title="Try again"
          onPress={() => {
            setFailure(null);
            setStruggling(false);
            setPhase("scanning");
            setScanKey((k) => k + 1);
          }}
          style={styles.permissionBtn}
        />
        <Button
          title="Close"
          variant="ghost"
          onPress={() => router.back()}
          style={styles.permissionBtn}
        />
      </View>
    );
  }

  // Camera permission.
  if (!permission?.granted && !designPreview) {
    return (
      <View
        style={[
          styles.screen,
          styles.center,
          { paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <StatusBar style="light" />
        {header}
        <Icon
          name="camera"
          color={colors.textInverse}
          size={36}
          strokeWidth={1.6}
        />
        <Text variant="title2" color={colors.textInverse} align="center">
          Scan your prayer mat
        </Text>
        <Text
          variant="callout"
          color={colors.textInverseSecondary}
          align="center"
          style={styles.narrow}
        >
          Saff checks the photo on your phone to see it’s a prayer mat, then
          deletes it. It’s never uploaded. Your friends only see the time you
          prayed.
        </Text>
        {permission === null ? (
          <ActivityIndicator color={colors.textInverse} />
        ) : permission.canAskAgain ? (
          <Button
            title="Allow camera"
            onPress={requestPermission}
            style={styles.permissionBtn}
          />
        ) : (
          <Text
            variant="footnote"
            color={colors.textInverseSecondary}
            align="center"
            style={styles.narrow}
          >
            Camera access is off. Turn it on for Saff in your phone’s settings.
          </Text>
        )}
      </View>
    );
  }

  const hint =
    phase === "sent"
      ? testMode
        ? "Prayer mat found"
        : `${open ? PRAYER_LABEL[open.name] : ""} ${isMakeUp ? "made up" : "sent"}`
      : struggling
        ? "Step back so the whole mat is in view, with some light on it"
        : "Point your phone at your prayer mat";

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {designPreview ? (
        <View style={[StyleSheet.absoluteFill, styles.previewFloor]} />
      ) : null}
      {designPreview ? null : (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          animateShutter={false}
          pictureSize={pictureSize}
          onCameraReady={async () => {
            try {
              const sizes =
                (await camera.current?.getAvailablePictureSizesAsync()) ?? [];
              const parsed = sizes
                .map((sz) => ({ sz, px: sz.split("x").map(Number) }))
                .filter(({ px }) => px.length === 2 && px.every((n) => n > 0))
                .map(({ sz, px }) => ({ sz, short: Math.min(px[0], px[1]) }))
                .filter(({ short }) => short >= 480)
                .sort((a, b) => a.short - b.short);
              if (parsed[0]) setPictureSize(parsed[0].sz);
            } catch {
              // Keep the default size.
            }
            setCameraReady(true);
          }}
        />
      )}
      <View style={styles.scrim} pointerEvents="none" />

      {header}

      <View style={styles.frame} pointerEvents="none">
        <Animated.View style={[styles.arch, archStyle]}>
          <View style={styles.archClip}>
            <Animated.View style={[styles.sweep, sweepStyle]}>
              <Gradient
                colors={["rgba(120,255,190,0)", "rgba(120,255,190,0.55)"]}
              />
            </Animated.View>
          </View>
          <Svg width={FW} height={FH} style={StyleSheet.absoluteFill}>
            <AnimatedPath d={ARCH} fill="#1F8A59" animatedProps={fillProps} />
            <AnimatedPath
              d={ARCH}
              fill="none"
              stroke={phase === "sent" ? "#7FE0AC" : "#FFFFFF"}
              strokeWidth={3}
              strokeDasharray={phase === "sent" ? undefined : "9 7"}
              strokeLinejoin="round"
              animatedProps={strokeProps}
            />
          </Svg>
          {phase === "sent" ? (
            <Animated.View entering={popIn} style={styles.sentBadge}>
              <Text style={styles.tick} weight="800" color="#1F8A59">
                ✓
              </Text>
            </Animated.View>
          ) : null}
        </Animated.View>
        <Animated.View
          key={phase}
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(120)}
        >
          <Text
            style={[styles.hint, styles.hintText]}
            weight="800"
            color={colors.textInverse}
            align="center"
          >
            {hint}
          </Text>
          {testMode && seen ? (
            <Text
              variant="caption"
              color={colors.textInverseSecondary}
              align="center"
              style={styles.hint}
            >
              Model saw: {seen}
            </Text>
          ) : null}
        </Animated.View>
      </View>

      <View
        style={[styles.bottom, { paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.scanPill} accessibilityLiveRegion="polite">
          <Text style={styles.pillText} weight="800" color={colors.textInverse}>
            {phase === "sent"
              ? "Prayer mat found"
              : cameraReady
                ? "Looking for your prayer mat"
                : "Starting camera"}
          </Text>
          {phase === "sent" ? null : <Dots />}
        </View>
        {struggling && phase === "scanning" && !testMode ? (
          <PressableScale
            accessibilityRole="button"
            onPress={send}
            style={styles.anyway}
          >
            <Text variant="subhead" weight="600" color={colors.textInverse}>
              It’s my mat, send anyway
            </Text>
          </PressableScale>
        ) : null}
        <Text
          style={styles.privacy}
          weight="700"
          color={colors.textInverse}
          align="center"
        >
          Checked on your phone · never uploaded
        </Text>
      </View>
    </View>
  );
}

const popIn = new Keyframe({
  0: { transform: [{ scale: 0 }] },
  60: { transform: [{ scale: 1.25 }], easing: Easing.bezier(0.23, 1, 0.32, 1) },
  100: { transform: [{ scale: 1 }] },
}).duration(500);

/** "…" that fills in one dot at a time, like a typing indicator. */
function Dots() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x + 1) % 4), 300);
    return () => clearInterval(t);
  }, []);
  return (
    <Text
      style={[styles.pillText, styles.dots]}
      weight="800"
      color={colors.textInverse}
    >
      {".".repeat(n)}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  center: {
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
    paddingHorizontal: space.xxl,
  },
  narrow: { maxWidth: 320 },
  previewFloor: { backgroundColor: "#3A2F24" },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  header: {
    position: "absolute",
    left: space.lg,
    right: space.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  caption: { alignItems: "center", paddingTop: 2 },
  prayerName: {
    fontSize: 17,
    lineHeight: 22,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowRadius: 6,
  },
  arch: { width: FW, height: FH },
  archClip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: FW / 2,
    borderTopRightRadius: FW / 2,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: "hidden",
  },
  sweep: { position: "absolute", left: 0, right: 0, top: 0, height: 60 },
  tick: { fontSize: 40, lineHeight: 46 },
  hintText: { fontSize: 17, lineHeight: 23, paddingHorizontal: 24 },
  pillText: { fontSize: 15, lineHeight: 19 },
  dots: { width: 16 },
  privacy: { fontSize: 12.5, lineHeight: 16, opacity: 0.7 },
  roundSpacer: { width: 44, height: 44 },
  frame: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xl,
    paddingBottom: 80,
  },
  hint: {
    maxWidth: 300,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowRadius: 8,
  },
  sentBadge: {
    position: "absolute",
    alignSelf: "center",
    top: FH / 2 - 38,
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    gap: space.md,
  },
  anyway: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  scanPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  shutterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shutter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterBusy: { backgroundColor: "rgba(255,255,255,0.7)" },
  permissionBtn: { alignSelf: "stretch" },
});
