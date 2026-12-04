import { Platform, Share, StyleSheet, Text, View } from "react-native";

import { colors, type } from "@/constants/theme";

/** Green for great, gold for fine, red for skip it. */
export const scoreColor = (score: number) => (score >= 8 ? colors.green : score >= 5 ? colors.gold : colors.danger);

/** A round score badge, e.g. a green "9" (or "8.5" for an average). */
export function ScoreBadge({ score, size = 40 }: { score: number; size?: number }) {
  const color = scoreColor(score);
  const label = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, borderColor: color }]} accessibilityLabel={`${label} out of 10`}>
      <Text style={[styles.text, { color, fontSize: size * (label.length > 2 ? 0.34 : 0.42) }]}>{label}</Text>
    </View>
  );
}

/** Opens the share sheet (or the browser's), ignoring a cancelled share. */
export async function shareMessage(message: string) {
  try {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && !navigator.share) {
      await navigator.clipboard?.writeText(message);
      return "copied" as const;
    }
    await Share.share({ message });
    return "shared" as const;
  } catch {
    return "failed" as const;
  }
}

const styles = StyleSheet.create({
  badge: { borderWidth: 2, alignItems: "center", justifyContent: "center" },
  text: { ...type.bodyStrong, ...type.numeric, fontWeight: "700", lineHeight: undefined },
});
