import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Empty } from "@/components/ui";
import { colors, radius, space, type } from "@/constants/theme";
import { THEMES } from "@/convex/lib/calendars";
import { tint } from "@/lib/calendar-prefs";
import { MONTHS_SHORT, clock, isAllDayish, occursOn } from "@/lib/dates";
import { dayHeader } from "@/lib/format";

import { FriendsGoing, QuickSave, TagDots } from "./blocks";
import type { CalEvent } from "./types";

const THEME_LABEL = Object.fromEntries(THEMES.map((t) => [t.id, t.label]));
const GAP = 14;

/**
 * Event photos, day by day, like the flyer kiosks in White Plaza. Events without a photo
 * get a type-only flyer in their calendar color, so the wall never has holes.
 */
export function PosterBoard({ days, events, onOpen }: { days: Date[]; events: CalEvent[]; onOpen: (e: CalEvent) => void }) {
  const [width, setWidth] = useState(0);
  const cols = width >= 1100 ? 5 : width >= 820 ? 4 : width >= 560 ? 3 : 2;
  const cardW = width ? (width - GAP * (cols + 1)) / cols : 0;

  // Each event appears once, on the first visible day it runs; photos first within a day.
  const sections = useMemo(() => {
    const seen = new Set<string>();
    const out: { day: Date; items: CalEvent[] }[] = [];
    for (const day of days) {
      const items = events
        .filter((e) => !seen.has(e._id) && occursOn(e, day))
        .sort((a, b) => Number(!a.imageUrl) - Number(!b.imageUrl) || Number(isAllDayish(a)) - Number(isAllDayish(b)) || a.startTime - b.startTime);
      items.forEach((e) => seen.add(e._id));
      if (items.length) out.push({ day, items });
    }
    return out;
  }, [days, events]);

  return (
    <ScrollView onLayout={(e) => setWidth(e.nativeEvent.layout.width)} contentContainerStyle={{ paddingBottom: 48 }}>
      {sections.length === 0 ? <Empty title="No events this week" body="Switch more calendars on, or go to another week." /> : null}
      {cardW > 0
        ? sections.map(({ day, items }) => (
            <View key={day.getTime()}>
              <Text style={styles.day}>{dayHeader(day.getTime())}</Text>
              <View style={[styles.wall, { gap: GAP, paddingHorizontal: GAP }]}>
                {items.map((e) => (
                  <Poster key={e._id} event={e} width={cardW} onPress={() => onOpen(e)} />
                ))}
              </View>
            </View>
          ))
        : null}
    </ScrollView>
  );
}

function Poster({ event, width, onPress }: { event: CalEvent; width: number; onPress: () => void }) {
  const d = new Date(event.startTime);
  const when = isAllDayish(event) ? "All day" : clock(event.startTime);
  return (
    <View style={{ width }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${event.title}, ${when}`} onPress={onPress} style={({ pressed, hovered }) => [(pressed || hovered) && { opacity: 0.88 }]}>
      <View style={[styles.frame, { borderTopColor: event.color }]}>
        {event.imageUrl ? (
          <Image source={{ uri: event.imageUrl }} style={styles.photo} contentFit="cover" transition={120} />
        ) : (
          <View style={[styles.photo, styles.flyer, { backgroundColor: tint(event.color, 0.14) }]}>
            <Text style={[styles.flyerDate, { color: event.color }]}>
              {MONTHS_SHORT[d.getMonth()]} {d.getDate()}
            </Text>
            <Text style={[styles.flyerTitle, { color: event.color }]} numberOfLines={5}>
              {event.title}
            </Text>
          </View>
        )}
        {event.freeFood ? <Text style={styles.food}>Free food</Text> : null}
      </View>
      <View style={styles.caption}>
        <View style={styles.kind}>
          <View style={[styles.kindDot, { backgroundColor: event.color }]} />
          <Text style={[styles.kindText, { color: event.color }]} numberOfLines={1}>
            {event.mine ? event.mine.calendar : THEME_LABEL[event.theme]}
          </Text>
          <TagDots colors={event.extra} />
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {when}
          {event.venue || event.isOnline ? `, ${event.isOnline ? "online" : event.venue!.split(/[.:]\s/)[0]}` : ""}
        </Text>
        <FriendsGoing event={event} />
      </View>
    </Pressable>
      {event.mine ? null : <QuickSave eventId={event._id} saved={event.saved} size={28} style={styles.posterSave} />}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { ...type.bodyStrong, color: colors.ink, paddingHorizontal: GAP, paddingTop: space.xl, paddingBottom: space.sm },
  wall: { flexDirection: "row", flexWrap: "wrap" },
  frame: { borderRadius: radius.sm, overflow: "hidden", borderTopWidth: 4, backgroundColor: colors.secondary },
  photo: { width: "100%", aspectRatio: 4 / 5 },
  flyer: { padding: space.md, justifyContent: "space-between" },
  flyerDate: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4 },
  flyerTitle: { fontSize: 20, lineHeight: 23, fontWeight: "700", letterSpacing: -0.4 },
  posterSave: { position: "absolute", top: 12, right: 8 },
  food: { position: "absolute", left: 8, bottom: 8, ...type.tag, fontWeight: "600", color: colors.gold, backgroundColor: colors.surface, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.tag, overflow: "hidden" },
  caption: { paddingTop: space.sm, gap: 2 },
  kind: { flexDirection: "row", alignItems: "center", gap: 5 },
  kindDot: { width: 7, height: 7, borderRadius: 4 },
  kindText: { ...type.tag, fontWeight: "600", flexShrink: 1 },
  title: { ...type.cardTitle, color: colors.ink },
  meta: { ...type.meta, color: colors.muted },
});
