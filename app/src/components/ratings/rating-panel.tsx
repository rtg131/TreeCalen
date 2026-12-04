import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { Chip } from "@/components/ui";
import { colors, layout, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MAX_SCORE, NOTE_LIMIT, scoreWord, shareText, TAKES, toggleTake, type Take, type Visibility } from "@/convex/lib/ratings";
import { ScoreBadge, scoreColor, shareMessage } from "./score";

const SCORES = Array.from({ length: MAX_SCORE }, (_, i) => i + 1);

/**
 * "How was it?" on an event page: a 1–10 score, a short note, who sees it, and what friends gave
 * it. Hidden for upcoming events nobody has rated yet.
 */
export function RatingPanel({ eventId, title }: { eventId: Id<"events">; title: string }) {
  const data = useQuery(api.ratings.forEvent, { eventId });
  const rate = useMutation(api.ratings.rate);
  const setTakes = useMutation(api.ratings.setTakes);
  const remove = useMutation(api.ratings.remove);
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("friends");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const mine = data?.mine ?? null;
  const startEditing = () => {
    if (!mine) return;
    setScore(mine.score);
    setNote(mine.note ?? "");
    setVisibility(mine.visibility);
    setEditing(true);
  };

  if (!data || (!data.canRate && !data.friends.length && !data.takes.length)) return null;
  const myTakes = data.myTakes as Take[];
  const pickTake = (take: Take) => setTakes({ eventId, takes: toggleTake(myTakes, take) }).catch(() => setMessage("Couldn't save. Check your connection."));
  const showForm = data.canRate && (editing || !mine);

  const save = async () => {
    if (score === null) return;
    setBusy(true);
    setMessage(null);
    try {
      await rate({ eventId, score, note: note.trim() ? note : null, visibility });
      setEditing(false);
    } catch (e) {
      setMessage(e instanceof ConvexError ? ((e.data as { message?: string }).message ?? "Couldn't save") : "Couldn't save. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!mine) return;
    const result = await shareMessage(shareText([{ title, score: mine.score, note: mine.note }]));
    if (result === "copied") setMessage("Copied to clipboard");
  };

  return (
    <View style={styles.card} testID="rating-panel">
      <View style={styles.head}>
        <Icon name="star" size={18} color={colors.gold} />
        <Text style={styles.heading}>{mine && !editing ? "Your rating" : "How was it?"}</Text>
      </View>

      {showForm ? (
        <>
          <View style={styles.scores} accessibilityRole="radiogroup" accessibilityLabel="Score out of 10">
            {SCORES.map((n) => {
              const on = score === n;
              return (
                <Pressable
                  key={n}
                  testID={`score-${n}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${n} out of 10`}
                  onPress={() => setScore(n)}
                  style={[styles.score, on && { backgroundColor: scoreColor(n), borderColor: scoreColor(n) }]}
                >
                  <Text style={[styles.scoreText, on && { color: colors.white }]}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.word, score !== null && { color: scoreColor(score) }]}>{score === null ? "Tap a score out of 10" : `${score}/10 · ${scoreWord(score)}`}</Text>
          <TextInput
            testID="rating-note"
            value={note}
            onChangeText={setNote}
            maxLength={NOTE_LIMIT}
            multiline
            placeholder="A line for your friends (optional): the speaker, the food, the vibe"
            placeholderTextColor={colors.subtle}
            style={styles.input}
          />
          <View style={styles.row}>
            <Chip label="Friends can see" selected={visibility === "friends"} onPress={() => setVisibility("friends")} />
            <Chip label="Only me" selected={visibility === "private"} onPress={() => setVisibility("private")} />
          </View>
          <View style={styles.actions}>
            {mine ? <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} /> : null}
            <Button testID="rating-save" label={mine ? "Update rating" : "Save rating"} onPress={save} loading={busy} disabled={score === null || busy} />
          </View>
        </>
      ) : mine ? (
        <>
          <View style={styles.mine}>
            <ScoreBadge score={mine.score} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.mineWord, { color: scoreColor(mine.score) }]}>{scoreWord(mine.score)}</Text>
              {mine.note ? <Text style={styles.note}>“{mine.note}”</Text> : null}
              <Text style={styles.meta}>{mine.visibility === "friends" ? "Friends can see this" : "Only you can see this"}</Text>
            </View>
          </View>
          <View style={styles.actions}>
            <Button label="Remove" variant="ghost" onPress={() => remove({ eventId })} />
            <Button label="Edit" variant="outline" onPress={startEditing} />
            <Button testID="rating-share" label="Share" icon={<Icon name="share" size={18} color={colors.white} />} onPress={share} />
          </View>
        </>
      ) : (
        <Text style={styles.meta}>You can rate this once it&apos;s happened.</Text>
      )}
      {message ? <Text style={styles.meta}>{message}</Text> : null}

      {data.canRate || data.takes.length ? (
        <View style={styles.takes} testID="event-takes">
          <Text style={styles.subheading}>What was it like?</Text>
          {data.canRate ? (
            <>
              <View style={styles.row}>
                {TAKES.map((t) => (
                  <Chip key={t.id} testID={`take-${t.id}`} label={t.label} selected={myTakes.includes(t.id)} onPress={() => pickTake(t.id)} />
                ))}
              </View>
              <Text style={styles.meta}>Pick any that fit. Other students see the totals, never who picked what.</Text>
            </>
          ) : null}
          {data.takes.length ? (
            <View style={styles.tally}>
              {data.takes.map((t) => (
                <View key={t.id} style={styles.tallyRow}>
                  <Text style={styles.tallyLabel}>{t.label}</Text>
                  <View style={styles.bar}>
                    <View style={[styles.barFill, { width: `${Math.round((t.count / Math.max(data.takeCount, 1)) * 100)}%`, backgroundColor: t.id === "meh" ? colors.subtle : t.id === "fun" ? colors.gold : t.id === "career" ? colors.brand : colors.green }]} />
                  </View>
                  <Text style={styles.tallyCount}>{t.count}</Text>
                </View>
              ))}
              <Text style={styles.meta}>
                From {data.takeCount} {data.takeCount === 1 ? "student" : "students"} who went
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {data.friends.length ? (
        <View style={styles.friends}>
          <View style={styles.row}>
            <Text style={styles.subheading}>Friends</Text>
            {data.friendsAverage !== null ? <Text style={styles.meta}>avg {data.friendsAverage.toFixed(1)} from {data.friends.length}</Text> : null}
          </View>
          {data.friends.map((f) => (
            <View key={f.userId} style={styles.friend}>
              {f.image ? <Image source={{ uri: f.image }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarEmpty]}><Text style={styles.initial}>{f.firstName[0]?.toUpperCase()}</Text></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.friendName}>{f.name}</Text>
                {f.note ? <Text style={styles.note}>“{f.note}”</Text> : null}
              </View>
              <ScoreBadge score={f.score} size={34} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.card, padding: layout.cardPadding, borderWidth: 0.5, borderColor: colors.line },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  heading: { ...type.cardTitle, color: colors.ink },
  subheading: { ...type.label, color: colors.ink },
  scores: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  // Two rows of five on a phone; one row of ten when there's room.
  score: { flexGrow: 1, flexBasis: "17%", minWidth: 44, height: 44, borderRadius: radius.input, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  scoreText: { ...type.bodyStrong, ...type.numeric, color: colors.ink },
  word: { ...type.label, color: colors.muted, textAlign: "center" },
  input: { ...type.body, color: colors.ink, minHeight: 64, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, textAlignVertical: "top" },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  actions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  mine: { flexDirection: "row", alignItems: "center", gap: space.md },
  mineWord: { ...type.bodyStrong },
  note: { ...type.meta, color: colors.ink, fontStyle: "italic" },
  meta: { ...type.tag, color: colors.muted },
  takes: { gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingTop: space.md },
  tally: { gap: 6 },
  tallyRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  tallyLabel: { ...type.tag, color: colors.ink, width: 118 },
  bar: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.secondary, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  tallyCount: { ...type.tag, ...type.numeric, color: colors.muted, width: 24, textAlign: "right" },
  friends: { gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingTop: space.md },
  friend: { flexDirection: "row", alignItems: "center", gap: space.md },
  friendName: { ...type.label, color: colors.ink },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  avatarEmpty: { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  initial: { ...type.label, color: colors.muted },
});
