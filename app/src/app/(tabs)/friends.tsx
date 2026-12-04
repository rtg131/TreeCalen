import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { RatedRow } from "@/components/ratings/rated-row";
import { Icon } from "@/components/icon";
import { Empty, SectionHeader, Screen } from "@/components/ui";
import { colors, layout, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type Person = { userId: Id<"users">; name: string; sunetId: string; image: string | null };

function Row({ person, children, onPress }: { person: Person; children?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]} testID={`person-${person.sunetId}`}>
      {person.image ? <Image source={{ uri: person.image }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarEmpty]}><Icon name="user" size={18} color={colors.subtle} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{person.name}</Text>
        <Text style={styles.sunet}>{person.sunetId}</Text>
      </View>
      {children}
    </Pressable>
  );
}

const errorText = (err: unknown) =>
  err instanceof ConvexError && typeof (err.data as { message?: unknown })?.message === "string" ? (err.data as { message: string }).message : "Something went wrong. Try again.";

export default function Friends() {
  const data = useQuery(api.friends.list);
  const feed = useQuery(api.ratings.friendsFeed);
  const request = useMutation(api.friends.request);
  const respond = useMutation(api.friends.respond);
  const remove = useMutation(api.friends.remove);
  const [sunetId, setSunetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);

  const add = async () => {
    if (!sunetId.trim()) return;
    setBusy(true);
    setNote(null);
    try {
      const status = await request({ sunetId });
      setNote({ ok: true, text: status === "accepted" ? "You're now friends!" : "Request sent." });
      setSunetId("");
    } catch (err) {
      setNote({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Friends</Text>
        <Text style={styles.body}>See which events your friends are going to and how they rated the ones they went to. Tap a friend for their ranked list.</Text>
        <View style={styles.addRow}>
          <TextInput
            testID="friend-sunet-input"
            value={sunetId}
            onChangeText={setSunetId}
            onSubmitEditing={add}
            placeholder="Friend's SUNet ID"
            placeholderTextColor={colors.subtle}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Button testID="friend-add" label="Add" loading={busy} onPress={add} />
        </View>
        {note ? <Text style={[styles.note, { color: note.ok ? colors.success : colors.danger }]}>{note.text}</Text> : null}

        {data === undefined ? (
          <ActivityIndicator style={{ marginTop: 32 }} color={colors.brand} />
        ) : data === null ? null : (
          <>
            {data.incoming.length > 0 && <SectionHeader title="Requests" />}
            {data.incoming.map((p) => (
              <Row key={p.requestId} person={p}>
                <Pressable testID={`accept-${p.sunetId}`} onPress={() => respond({ requestId: p.requestId, accept: true })} style={[styles.pill, styles.accept]}>
                  <Text style={[styles.pillText, { color: colors.white }]}>Accept</Text>
                </Pressable>
                <Pressable onPress={() => respond({ requestId: p.requestId, accept: false })} style={styles.pill}>
                  <Text style={styles.pillText}>Ignore</Text>
                </Pressable>
              </Row>
            ))}

            <SectionHeader title={`Friends (${data.friends.length})`} />
            {data.friends.length === 0 ? <Empty title="No friends yet" body="Add someone by SUNet ID above." /> : null}
            {data.friends.map((p) => (
              <Row key={p.userId} person={p} onPress={() => router.push(`/person/${p.userId}`)}>
                <Pressable accessibilityLabel={`Remove ${p.name}`} hitSlop={8} onPress={() => remove({ userId: p.userId })}>
                  <Icon name="x" size={18} color={colors.subtle} />
                </Pressable>
              </Row>
            ))}

            {feed?.length ? <SectionHeader title="Friends' ratings" /> : null}
            {feed?.slice(0, 15).map((r) => <RatedRow key={`${r.userId}-${r.eventId}`} item={r} by={`${r.firstName} rated`} />)}

            {data.outgoing.length > 0 && <SectionHeader title="Sent" />}
            {data.outgoing.map((p) => (
              <Row key={p.userId} person={p}>
                <Pressable onPress={() => remove({ userId: p.userId })} style={styles.pill}>
                  <Text style={styles.pillText}>Cancel</Text>
                </Pressable>
              </Row>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: 40, gap: space.sm },
  title: { ...type.screenTitle, color: colors.ink },
  body: { ...type.meta, color: colors.muted },
  addRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  input: {
    flex: 1,
    height: 44,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    ...type.body,
    color: colors.ink,
  },
  note: { ...type.meta },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarEmpty: { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  name: { ...type.bodyStrong, color: colors.ink },
  sunet: { ...type.tag, color: colors.muted },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  accept: { backgroundColor: colors.brand, borderColor: colors.brand },
  pillText: { ...type.label, color: colors.ink },
});
