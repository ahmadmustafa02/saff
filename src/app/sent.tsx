import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CelebrateBackdrop,
  Hop,
  jumpIn,
  riseIn,
} from "@/components/clay/Celebrate";
import { ClayButton } from "@/components/clay/ClayButton";
import { Noor } from "@/components/clay/ClayScene";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useSaff } from "@/features/friends/SaffProvider";
import { useMyStreak } from "@/features/gardens/useMyStreak";
import { PRAYER_LABEL, type PrayerName } from "@/features/prayer/times";
import { useToday } from "@/features/today/TodayProvider";
import { usePrayerDay } from "@/features/prayer/usePrayerDay";
import { colors } from "@/theme/tokens";

const FLOWERS = require("@/assets/images/clay/flowers-pink.png");
const FLAME = require("@/assets/images/clay/icon-flame.png");
const BUTTERFLY = require("@/assets/images/clay/butterfly-warm.png");

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Right after a scan is sent: Noor jumps for joy, and you see what that prayer added today. */
export default function SentScreen() {
  const { prayer, madeup } = useLocalSearchParams<{
    prayer?: PrayerName;
    madeup?: string;
  }>();
  const madeUp = madeup === "1";
  const insets = useSafeAreaInsets();
  const { sent } = useToday();
  const { windows, now } = usePrayerDay(15000);
  // After a make-up: the next missed prayer, in order, if there is one.
  // Worked out once, so the screen doesn't shift when the logs refresh.
  const [next] = useState(() =>
    madeUp
      ? windows.find((w) => w.end < now && !sent[w.name] && w.name !== prayer)
      : undefined,
  );
  const { friends } = useSaff();
  const streak = useMyStreak()?.streak ?? 0;
  const label = prayer ? PRAYER_LABEL[prayer] : "Prayer";
  const planted = Math.min(5, Object.keys(sent).length);
  const left = 5 - planted;
  const alongside = prayer
    ? friends.filter((f) => f.sent[prayer]).map((f) => f.name)
    : [];

  useEffect(() => {
    const t = setTimeout(
      () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      700,
    );
    return () => clearTimeout(t);
  }, []);

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 34, paddingBottom: insets.bottom + 16 },
      ]}
    >
      <StatusBar style="dark" />
      <CelebrateBackdrop petals raysTop={insets.top + 110} />

      <View style={styles.center}>
        <Animated.View entering={Platform.OS === "web" ? undefined : jumpIn} style={styles.hero}>
          <Hop>
            <Noor pose="cheer" height={230} still />
          </Hop>
        </Animated.View>

        <Animated.View entering={Platform.OS === "web" ? undefined : riseIn(500)} style={styles.head}>
          <Text
            style={styles.big}
            weight="800"
            align="center"
            accessibilityRole="header"
          >
            {madeUp ? `${label} made up` : `${label} sent!`}
          </Text>
          <Text
            style={styles.sub}
            weight="500"
            color={colors.textSecondary}
            align="center"
          >
            {madeUp
              ? next
                ? `May Allah accept it. Next: ${PRAYER_LABEL[next.name]}.`
                : "May Allah accept it. Your day is still whole."
              : "A new flower in your garden"}
          </Text>
        </Animated.View>

        <Animated.View entering={Platform.OS === "web" ? undefined : riseIn(750)} style={styles.reward}>
          <Reward
            src={FLOWERS}
            value={`${planted} of 5`}
            label="flowers today"
          />
          <Reward src={FLAME} value={String(streak)} label="day streak" />
          <Reward
            src={BUTTERFLY}
            value={left ? String(left) : "✓"}
            label={left ? "more to grow" : "tree grows today"}
          />
        </Animated.View>

        <Animated.View entering={Platform.OS === "web" ? undefined : riseIn(1000)}>
          <Text
            style={styles.sub}
            weight="500"
            color={colors.textSecondary}
            align="center"
          >
            {madeUp
              ? "Your saff will see it as made up"
              : alongside.length
                ? `${joinNames(alongside)} prayed ${label} too`
                : "Your saff will see it on their Today screen"}
          </Text>
        </Animated.View>
      </View>

      <Animated.View entering={Platform.OS === "web" ? undefined : riseIn(1250)} style={styles.ctas}>
        {next ? (
          <ClayButton
            title={`Scan for ${PRAYER_LABEL[next.name]}`}
            onPress={() =>
              router.replace({
                pathname: "/snap",
                params: { makeup: next.name },
              })
            }
          />
        ) : null}
        {prayer && !next ? (
          <ClayButton
            title="Tasbih after prayer"
            onPress={() =>
              router.replace({ pathname: "/tasbih", params: { prayer } })
            }
          />
        ) : null}
        <ClayButton
          ghost={!!prayer || !!next}
          title="Continue"
          onPress={() => router.replace("/")}
        />
      </Animated.View>
    </View>
  );
}

function Reward({
  src,
  value,
  label,
}: {
  src: number;
  value: string;
  label: string;
}) {
  return (
    <Card
      style={styles.rewardCard}
      accessible
      accessibilityLabel={`${value} ${label}`}
    >
      <Image source={src} style={styles.rewardImg} contentFit="contain" />
      <Text style={styles.rewardValue} weight="800" align="center" tabular>
        {value}
      </Text>
      <Text
        style={styles.rewardLabel}
        weight="600"
        align="center"
        numberOfLines={2}
      >
        {label}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22, overflow: "hidden" },
  hero: { alignItems: "center" },
  head: { gap: 4, marginTop: 4 },
  big: {
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: colors.text,
  },
  sub: { fontSize: 16, lineHeight: 22, minHeight: 44 },
  reward: { flexDirection: "row", gap: 10, marginVertical: 22 },
  rewardCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: "center",
    borderRadius: 26,
  },
  rewardImg: { width: 52, height: 46, marginBottom: 6 },
  rewardValue: { fontSize: 20, lineHeight: 25 },
  rewardLabel: { fontSize: 13.5, lineHeight: 17 },
  center: { flex: 1 },
  ctas: { gap: 4 },
});
