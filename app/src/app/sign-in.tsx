import { useConvexAuth } from "convex/react";
import { Link, Redirect, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { Brand, Screen } from "@/components/ui";
import { colors, space, type } from "@/constants/theme";
import { AUTH_SHELL } from "@/lib/auth-shell";
import { SIGN_IN_MESSAGES, useStanfordSignIn } from "@/lib/sign-in";

export default function SignIn() {
  const { isAuthenticated } = useConvexAuth();
  const { start, busy, error } = useStanfordSignIn();
  const router = useRouter();
  if (isAuthenticated) return <Redirect href="/" />;

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={styles.page}>
        <View style={styles.hero}>
          <Brand size={34} />
          <Text style={styles.title}>Stanford’s events, offices, labs and programs, in one place.</Text>
          <Text style={styles.body}>Talks, study breaks and free food from 40+ campus calendars, plus a map and a guide to the offices and programs most students never hear about.</Text>
        </View>
        <View style={styles.actions}>
          {error ? (
            <Text testID="sign-in-error" style={styles.error}>
              {SIGN_IN_MESSAGES[error]}
            </Text>
          ) : null}
          <Button testID="sign-in-stanford" label="Sign in with Stanford" icon={<Icon name="tree" size={18} color={colors.white} />} loading={busy} onPress={AUTH_SHELL ? () => router.replace("/calendar") : start} />
          <Text style={styles.fine}>You&apos;ll sign in with your SUNet ID and Duo through Stanford Login. Only @stanford.edu accounts can join.</Text>
          <Text style={styles.fine}>
            A student project. Not affiliated with Stanford University.{" "}
            <Link href="/sources" style={styles.link}>
              Where our events come from
            </Link>
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.xxl, justifyContent: "space-between" },
  hero: { marginTop: 72, gap: space.lg },
  title: { ...type.onboardingTitle, color: colors.ink },
  body: { ...type.body, color: colors.muted },
  actions: { gap: space.md, paddingBottom: space.xxl },
  error: { ...type.meta, color: colors.danger, textAlign: "center" },
  fine: { ...type.tag, color: colors.subtle, textAlign: "center" },
  link: { color: colors.brand, textDecorationLine: "underline" },
});
