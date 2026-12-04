import { useMutation, useQuery } from "convex/react";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { AddToCalendar } from "@/components/add-to-calendar";
import { Button } from "@/components/button";
import { CorrectionForm } from "@/components/calendar/correction-form";
import { RatingPanel } from "@/components/ratings/rating-panel";
import { Icon } from "@/components/icon";
import { AppHeader, Centered, Empty, Screen } from "@/components/ui";
import { CATEGORY_COLORS, colors, layout, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { themesOf } from "@/convex/lib/calendars";
import { CATEGORIES, INTERESTS } from "@/convex/lib/categories";
import { friendsLine, longWhen } from "@/lib/format";

const mapsUrl = (q: string, lat?: number, lng?: number) => {
  const where = lat !== undefined && lng !== undefined ? `${lat},${lng}` : encodeURIComponent(q);
  return Platform.OS === "ios" ? `https://maps.apple.com/?q=${encodeURIComponent(q)}&ll=${where}` : `https://www.google.com/maps/search/?api=1&query=${where}`;
};

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useQuery(api.events.get, { id: id as Id<"events"> });
  const toggleSave = useMutation(api.saves.toggle);
  const toggleGoing = useMutation(api.going.toggle);
  const [correcting, setCorrecting] = useState<"no" | "form" | "sent">("no");

  if (event === undefined) return <Centered />;
  if (event === null)
    return (
      <Centered>
        <Empty title="This event is gone" body="It may have been cancelled or removed from its calendar." />
        <Button label="Back" variant="outline" onPress={() => router.back()} />
      </Centered>
    );

  const [day, time] = longWhen(event);
  const category = CATEGORIES.find((c) => c.id === event.category)!;
  const place = event.isOnline ? "Online" : [event.venue, event.address].filter(Boolean).join(" · ");

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader />
      <Screen edges={[]}>
      <View style={styles.nav}>
        <Pressable testID="back" accessibilityLabel="Back" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace("/feed"))}>
          <Icon name="chevron-left" size={26} />
        </Pressable>
        <Pressable testID="detail-save" accessibilityLabel={event.saved ? "Unsave" : "Save"} hitSlop={10} onPress={() => toggleSave({ eventId: event._id })}>
          <Icon name={event.saved ? "bookmark-filled" : "bookmark"} size={24} color={event.saved ? colors.brand : colors.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {event.imageUrl ? <Image source={{ uri: event.imageUrl }} style={styles.hero} contentFit="cover" /> : null}
        <View style={styles.badges}>
          <Text style={[styles.badge, { color: CATEGORY_COLORS[event.category], borderColor: CATEGORY_COLORS[event.category] }]}>{category.label}</Text>
          {event.freeFood ? <Text style={[styles.badge, styles.food]}>Free food</Text> : null}
        </View>
        <Text style={styles.title}>{event.title}</Text>
        {event.organizer ? <Text style={styles.organizer}>{event.organizer}</Text> : null}

        <View style={styles.facts}>
          <View style={styles.fact}>
            <Icon name="calendar" size={20} color={colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.factMain}>{day}</Text>
              <Text style={styles.factSub}>{time}</Text>
            </View>
          </View>
          {place ? (
            <Pressable
              style={styles.fact}
              disabled={event.isOnline}
              onPress={() => Linking.openURL(mapsUrl(event.venue ?? event.address ?? "Stanford", event.lat, event.lng))}
            >
              <Icon name="map-pin" size={20} color={colors.muted} />
              <Text style={[styles.factMain, { flex: 1 }]}>{place}</Text>
              {!event.isOnline ? <Icon name="chevron-right" size={18} color={colors.subtle} /> : null}
            </Pressable>
          ) : null}
          {event.friendsGoing.length > 0 || event.goingCount > 0 ? (
            <View style={styles.fact}>
              <Icon name="users" size={20} color={colors.green} />
              <Text style={[styles.factMain, { flex: 1, color: colors.green }]}>
                {event.friendsGoing.length ? friendsLine(event.friendsGoing) : `${event.goingCount} going on Canopy`}
              </Text>
            </View>
          ) : null}
        </View>

        <AddToCalendar
          event={event}
          leading={
            <Button
              testID="going"
              style={{ flex: 1 }}
              label={event.going ? "Going ✓" : "I'm going"}
              variant={event.going ? "outline" : "primary"}
              onPress={() => toggleGoing({ eventId: event._id })}
            />
          }
        />

        <RatingPanel eventId={event._id} title={event.title} />

        {event.description ? <Text style={styles.description}>{event.description}</Text> : null}
        {event.tags.length ? (
          <Text style={styles.tags}>{event.tags.map((t) => INTERESTS.find((i) => i.id === t)?.label ?? t).join(" · ")}</Text>
        ) : null}
        <Button testID="open-source" label="Open event page" variant="ghost" icon={<Icon name="external-link" size={18} />} onPress={() => openBrowserAsync(event.url)} />
        {correcting === "form" ? (
          <View style={styles.facts}>
            <CorrectionForm eventId={event._id} themes={themesOf(event)} onCancel={() => setCorrecting("no")} onDone={() => setCorrecting("sent")} />
          </View>
        ) : correcting === "sent" ? (
          <Text style={[styles.tags, { color: colors.green, textAlign: "center" }]}>Correction sent. We’ll check it against the source.</Text>
        ) : (
          <Button testID="suggest-correction" label="Suggest a correction" variant="ghost" onPress={() => setCorrecting("form")} />
        )}
      </ScrollView>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 48, gap: space.md },
  hero: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.card, backgroundColor: colors.secondary },
  badges: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  badge: { ...type.tag, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden" },
  food: { color: colors.gold, borderColor: colors.gold, backgroundColor: colors.goldSoft },
  title: { ...type.detailTitle, color: colors.ink },
  organizer: { ...type.meta, color: colors.muted, marginTop: -6 },
  facts: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.card, padding: layout.cardPadding, borderWidth: 0.5, borderColor: colors.line },
  fact: { flexDirection: "row", alignItems: "center", gap: space.md },
  factMain: { ...type.bodyStrong, color: colors.ink },
  factSub: { ...type.meta, color: colors.muted },
  description: { ...type.body, color: colors.ink },
  tags: { ...type.meta, color: colors.muted },
});
