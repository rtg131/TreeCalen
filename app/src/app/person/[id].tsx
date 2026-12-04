import { useQuery } from "convex/react";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { RatedRow } from "@/components/ratings/rated-row";
import { ScoreBadge } from "@/components/ratings/score";
import { AppHeader, Centered, Empty, SectionHeader, Screen } from "@/components/ui";
import { colors, layout, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

/** A friend's profile: who they are, then every event they've rated, best first. */
export default function FriendRatings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useQuery(api.ratings.ofFriend, { userId: id as Id<"users"> });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader />
      <Screen edges={[]}>
        <View style={styles.nav}>
          <Pressable accessibilityLabel="Back" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace("/friends"))}>
            <Icon name="chevron-left" size={26} />
          </Pressable>
        </View>
        {data === undefined ? (
          <Centered />
        ) : data === null ? (
          <Centered>
            <Empty title="Not available" body="You can see someone's ratings once you're friends." />
          </Centered>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.who}>
              {data.image ? <Image source={{ uri: data.image }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarEmpty]}><Icon name="user" size={26} color={colors.subtle} /></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{data.name}</Text>
                {data.profileLine ? <Text style={styles.line}>{data.profileLine}</Text> : null}
                <Text style={styles.meta}>
                  {data.sunetId} · {data.ratings.length} {data.ratings.length === 1 ? "event" : "events"} rated
                </Text>
              </View>
              {data.average !== null ? <ScoreBadge score={data.average} size={44} /> : null}
            </View>
            {data.bio ? <Text style={styles.bio}>{data.bio}</Text> : null}
            <SectionHeader title={`${data.firstName}'s ratings`} />
            {data.ratings.length === 0 ? (
              <Empty title="No ratings yet" body={`When ${data.firstName} rates an event, it shows up here.`} />
            ) : (
              data.ratings.map((r, i) => <RatedRow key={r.eventId} item={r} rank={i + 1} />)
            )}
          </ScrollView>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 48, gap: space.xs },
  who: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.md },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarEmpty: { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  name: { ...type.detailTitle, color: colors.ink },
  meta: { ...type.meta, color: colors.muted },
  line: { ...type.meta, color: colors.ink },
  bio: { ...type.body, color: colors.ink, marginBottom: space.sm },
});
