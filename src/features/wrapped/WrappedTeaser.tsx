import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { useWrapped, type WrappedMode } from "@/features/wrapped/wrapped";

/** Today, in season (December, or the end of Ramadan): opens your Year / Ramadan in Saff. */
export function WrappedTeaser({
  mode,
  offset,
}: {
  mode: WrappedMode;
  offset: number;
}) {
  const { data } = useWrapped(mode, offset);
  if (!data) return null;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Your ${data.title} in Saff. Open the story`}
      pressedScale={0.98}
      onPress={() => router.push({ pathname: "/wrapped", params: { mode } })}
      style={styles.card}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 340 96"
        >
          <Defs>
            <LinearGradient id="wrapTeaser" x1="0" y1="0" x2="1" y2="1">
              <Stop
                offset="0"
                stopColor={mode === "ramadan" ? "#0A1630" : "#081A24"}
              />
              <Stop
                offset="1"
                stopColor={mode === "ramadan" ? "#2D4F7C" : "#1D6A52"}
              />
            </LinearGradient>
          </Defs>
          <Rect width={340} height={96} fill="url(#wrapTeaser)" />
          <Circle cx={30} cy={18} r={1.3} fill="#FFF4D2" />
          <Circle cx={150} cy={12} r={1} fill="#FFF4D2" />
          <Circle cx={226} cy={26} r={1.2} fill="#FFF4D2" />
          <Circle cx={300} cy={22} r={10} fill="#F7D27A" />
          <Circle
            cx={305}
            cy={18}
            r={9}
            fill={mode === "ramadan" ? "#1E3A63" : "#155544"}
          />
          <Path
            d="M250 96 V78 C250 66 262 59 274 56 C286 59 298 66 298 78 V96 Z M236 96 V66 L239 60 L242 66 V96 Z M306 96 V66 L309 60 L312 66 V96 Z"
            fill="#05141A"
            opacity={0.75}
          />
        </Svg>
      </View>
      <View style={styles.flex}>
        <Text
          variant="footnote"
          weight="800"
          color="#F7D27A"
          style={styles.kicker}
        >
          {mode === "ramadan" ? "RAMADAN RECAP" : "YEAR IN SAFF"}
        </Text>
        <Text
          style={styles.title}
          weight="800"
          color="#FFFFFF"
          numberOfLines={1}
        >
          Your {data.title}, in prayers
        </Text>
        <Text variant="footnote" weight="600" color="#B9CFC9" numberOfLines={1}>
          {data.onTime.toLocaleString()} on time · Watch your story
        </Text>
      </View>
      <Icon name="chevron" size={16} color="#CFE0DA" strokeWidth={2.4} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    height: 96,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: "#123F3A",
    boxShadow: "0 1px 2px rgba(15,43,51,0.08), 0 10px 26px rgba(15,43,51,0.18)",
  },
  flex: { flex: 1, minWidth: 0, gap: 1 },
  kicker: { letterSpacing: 1.4 },
  title: { fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
});
