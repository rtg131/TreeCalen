import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { Button } from "@/components/button";
import { Chip } from "@/components/ui";
import { colors, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import { DEGREES, LIMITS, checkProfile, classYearRange, type ProfileInput } from "@/convex/lib/profile";

export type ProfileValues = {
  name: string | null;
  sunetId: string;
  pronouns: string | null;
  degree: string | null;
  major: string | null;
  minor: string | null;
  classYear: number | null;
  residence: string | null;
  bio: string | null;
  isDemo: boolean;
};

type Draft = Required<Omit<ProfileInput, "classYear">> & { classYear: number | null };

const fromValues = (v: ProfileValues): Draft => ({
  name: v.name ?? "",
  sunetId: v.sunetId,
  pronouns: v.pronouns ?? "",
  degree: v.degree ?? "",
  major: v.major ?? "",
  minor: v.minor ?? "",
  classYear: v.classYear,
  residence: v.residence ?? "",
  bio: v.bio ?? "",
});

/** The Me tab's "About you" form: name, SUNet ID, pronouns, program, major, minor, class year, residence, bio. */
export function ProfileForm({ values }: { values: ProfileValues }) {
  const updateProfile = useMutation(api.users.updateProfile);
  const saved = useMemo(() => fromValues(values), [values]);
  const [draft, setDraft] = useState<Draft>(saved);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const changed = (Object.keys(draft) as (keyof Draft)[]).filter((k) => (k === "sunetId" ? values.isDemo : true) && (draft[k] ?? "") !== (saved[k] ?? ""));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setError(null);
    setDone(false);
  };

  const save = async () => {
    const input: ProfileInput = {};
    for (const k of changed) (input as Record<string, unknown>)[k] = draft[k] === "" ? null : draft[k];
    const checked = checkProfile(input);
    if (!checked.ok) {
      setError({ field: checked.field, message: checked.message });
      return;
    }
    setBusy(true);
    try {
      await updateProfile(input);
      setDone(true);
    } catch (e) {
      const data = e instanceof ConvexError ? (e.data as { field?: string; message?: string }) : null;
      setError({ field: data?.field, message: data?.message ?? "Couldn't save. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  const { min, max } = classYearRange();
  const years = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <View style={styles.form}>
      <Field label="Preferred name" value={draft.name ?? ""} onChangeText={(t) => set("name", t)} maxLength={LIMITS.name} placeholder="Your name" autoComplete="name" textContentType="name" invalid={error?.field === "name"} />
      {values.isDemo ? (
        <Field label="SUNet ID" value={draft.sunetId ?? ""} onChangeText={(t) => set("sunetId", t)} maxLength={8} placeholder="e.g. jsmith" autoCapitalize="none" autoCorrect={false} invalid={error?.field === "sunetId"} />
      ) : (
        <View style={styles.field}>
          <Text style={styles.label}>SUNet ID</Text>
          <Text style={styles.fixed}>{values.sunetId}</Text>
          <Text style={styles.hint}>From Stanford Login</Text>
        </View>
      )}
      <Field label="Pronouns" value={draft.pronouns ?? ""} onChangeText={(t) => set("pronouns", t)} maxLength={LIMITS.pronouns} placeholder="e.g. she/her, they/them" autoCapitalize="none" invalid={error?.field === "pronouns"} />

      <View style={styles.field}>
        <Text style={styles.label}>Program</Text>
        <View style={styles.chips}>
          {DEGREES.map((d) => (
            <Chip key={d} label={d} selected={draft.degree === d} onPress={() => set("degree", draft.degree === d ? "" : d)} />
          ))}
        </View>
      </View>

      <Field label="Major or field" value={draft.major ?? ""} onChangeText={(t) => set("major", t)} maxLength={LIMITS.major} placeholder="e.g. Computer Science" invalid={error?.field === "major"} />
      <Field label="Minor" value={draft.minor ?? ""} onChangeText={(t) => set("minor", t)} maxLength={LIMITS.minor} placeholder="Optional" invalid={error?.field === "minor"} />

      <View style={styles.field}>
        <Text style={styles.label}>Class year</Text>
        <View style={styles.chips}>
          {years.map((y) => (
            <Chip key={y} label={String(y)} selected={draft.classYear === y} onPress={() => set("classYear", draft.classYear === y ? null : y)} />
          ))}
        </View>
      </View>

      <Field label="Residence" value={draft.residence ?? ""} onChangeText={(t) => set("residence", t)} maxLength={LIMITS.residence} placeholder="e.g. Wilbur, EVGR, off campus" invalid={error?.field === "residence"} />
      <Field
        label="Bio"
        value={draft.bio ?? ""}
        onChangeText={(t) => set("bio", t)}
        maxLength={LIMITS.bio}
        placeholder="Clubs, research, what you're into"
        multiline
        counter={`${(draft.bio ?? "").length}/${LIMITS.bio}`}
        invalid={error?.field === "bio"}
      />

      {error ? (
        <Text testID="profile-error" style={styles.error}>
          {error.message}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {done && !changed.length ? <Text style={styles.saved}>Saved</Text> : null}
        <Button testID="profile-save" label="Save profile" onPress={save} loading={busy} disabled={!changed.length || busy} />
      </View>
    </View>
  );
}

function Field({ label, invalid, counter, multiline, ...input }: TextInputProps & { label: string; invalid?: boolean; counter?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...input}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={colors.subtle}
        style={[styles.input, multiline && styles.multiline, invalid && { borderColor: colors.danger }]}
      />
      {counter ? <Text style={styles.hint}>{counter}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  field: { gap: space.xs },
  label: { ...type.meta, color: colors.muted },
  fixed: { ...type.bodyStrong, color: colors.ink },
  hint: { ...type.tag, color: colors.subtle },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.xs },
  input: { ...type.body, color: colors.ink, minHeight: 44, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  error: { ...type.meta, color: colors.danger },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space.md },
  saved: { ...type.meta, color: colors.muted },
});
