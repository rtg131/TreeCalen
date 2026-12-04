import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, space, type } from "@/constants/theme";
import type { Id } from "@/convex/_generated/dataModel";
import { ScoreBadge } from "./score";

export type RatedItem = {
  eventId: Id<"events">;
  title: string;
  startTime: number;
  venue: string | null;
  score: number;
  note: string | null;
  visibility?: "friends" | "private";
};

const dateText = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });

/** One line of a ranked list: rank, title, when and where, note, score. */
export function RatedRow({ item, rank, by }: { item: RatedItem; rank?: number; by?: string }) {
  return (
    <Pressable
      testID={`rated-${item.eventId}`}
      onPress={() => router.push(`/event/${item.eventId}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {rank !== undefined ? <Text style={styles.rank}>{rank}</Text> : null}
      <View style={styles.text}>
        {by ? <Text style={styles.by}>{by}</Text> : null}
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[dateText(item.startTime), item.venue, item.visibility === "private" ? "Only you" : null].filter(Boolean).join(" · ")}
        </Text>
        {item.note ? (
          <Text style={styles.note} numberOfLines={3}>
            “{item.note}”
          </Text>
        ) : null}
      </View>
      <ScoreBadge score={item.score} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  rank: { ...type.bodyStrong, ...type.numeric, color: colors.subtle, width: 22, textAlign: "right" },
  text: { flex: 1, gap: 2 },
  by: { ...type.label, color: colors.ink },
  title: { ...type.bodyStrong, color: colors.ink },
  meta: { ...type.tag, color: colors.muted },
  note: { ...type.meta, color: colors.ink, fontStyle: "italic" },
});
