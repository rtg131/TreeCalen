import { useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { colors, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import { shareText } from "@/convex/lib/ratings";
import { RatedRow } from "./rated-row";
import { ScoreBadge, shareMessage } from "./score";

const SHOWN = 10;

/** The Me tab's ranked list: stats, events waiting for a rating, then everything rated, best first. */
export function MyRatings({ name }: { name?: string | null }) {
  const data = useQuery(api.ratings.mine);
  const [all, setAll] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!data) return null;
  const { ratings, average, toRate } = data;
  const shown = all ? ratings : ratings.slice(0, SHOWN);

  const share = async () => {
    const result = await shareMessage(shareText(ratings.slice(0, 5), name?.split(/\s+/)[0]));
    setNote(result === "copied" ? "Copied to clipboard" : null);
  };

  return (
    <View style={styles.wrap} testID="my-ratings">
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statNum}>{ratings.length}</Text>
          <Text style={styles.statLabel}>{ratings.length === 1 ? "event rated" : "events rated"}</Text>
        </View>
        <View style={styles.stat}>
          {average !== null ? <ScoreBadge score={average} size={36} /> : <Text style={styles.statNum}>–</Text>}
          <Text style={styles.statLabel}>your average</Text>
        </View>
        {ratings.length > 1 ? <Button label="Share list" variant="outline" icon={<Icon name="share" size={16} />} onPress={share} /> : null}
      </View>
      {note ? <Text style={styles.hint}>{note}</Text> : null}
      {ratings.length ? <Text style={styles.hint}>Your friends see this list on your profile.</Text> : null}

      {toRate.length ? (
        <View style={styles.toRate}>
          <Text style={styles.toRateTitle}>How were these?</Text>
          {toRate.map((e) => (
            <Pressable key={e.eventId} testID={`to-rate-${e.eventId}`} onPress={() => router.push(`/event/${e.eventId}`)} style={({ pressed }) => [styles.toRateRow, pressed && { opacity: 0.6 }]}>
              <Icon name="star" size={16} color={colors.gold} />
              <Text style={styles.toRateText} numberOfLines={1}>
                {e.title}
              </Text>
              <Text style={styles.rateLink}>Rate</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {ratings.length === 0 ? (
        <Text style={styles.hint}>After you go to an event, open it and give it a score out of 10. Your ranked list shows up here and on your profile for friends.</Text>
      ) : (
        shown.map((r, i) => <RatedRow key={r.eventId} item={r} rank={i + 1} />)
      )}
      {ratings.length > SHOWN ? <Button label={all ? "Show top 10" : `Show all ${ratings.length}`} variant="ghost" onPress={() => setAll(!all)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  stats: { flexDirection: "row", alignItems: "center", gap: space.lg, marginBottom: space.sm },
  stat: { flexDirection: "row", alignItems: "center", gap: space.sm },
  statNum: { ...type.detailTitle, ...type.numeric, color: colors.ink },
  statLabel: { ...type.tag, color: colors.muted, maxWidth: 70 },
  hint: { ...type.meta, color: colors.muted },
  toRate: { gap: space.xs, padding: space.md, borderRadius: radius.card, backgroundColor: colors.goldSoft, marginBottom: space.sm },
  toRateTitle: { ...type.label, color: colors.ink },
  toRateRow: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 36 },
  toRateText: { ...type.meta, color: colors.ink, flex: 1 },
  rateLink: { ...type.label, color: colors.brand },
});
