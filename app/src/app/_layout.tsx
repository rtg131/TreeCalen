import AsyncStorage from "@react-native-async-storage/async-storage";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "@/constants/theme";
import { convex, convexUrl } from "@/lib/convex";
import { DemoSignIn } from "@/lib/auth-shell";
import { clearAuthOnFreshInstall } from "@/lib/first-launch";

WebBrowser.maybeCompleteAuthSession();

/** Web only: the two type families, and small details browsers need (selection colour, smooth text). */
if (Platform.OS === "web" && typeof document !== "undefined" && !document.getElementById("tc-fonts")) {
  const link = document.createElement("link");
  link.id = "tc-fonts";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600&display=swap";
  document.head.appendChild(link);
  const style = document.createElement("style");
  style.textContent = `
    html, body { font-family: 'Source Sans 3', -apple-system, system-ui, sans-serif; -webkit-font-smoothing: antialiased; color: #2E2D29; }
    ::selection { background: rgba(140, 21, 21, 0.14); }
    input, textarea { font-family: inherit; }
    [role="button"], [role="link"], a { transition: background-color .12s ease, opacity .12s ease; }
  `;
  document.head.appendChild(style);
}

const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};

export default function RootLayout() {
  const [storageReady, setStorageReady] = useState(Platform.OS === "web");

  useEffect(() => {
    if (Platform.OS === "web") return;
    clearAuthOnFreshInstall(AsyncStorage, SecureStore, convexUrl)
      .catch(() => {})
      .finally(() => setStorageReady(true));
  }, []);

  if (!storageReady) return null;
  return (
    <ConvexAuthProvider client={convex} storage={Platform.OS === "web" ? undefined : secureStorage}>
      <DemoSignIn />
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="sign-in" options={{ animation: "fade", gestureEnabled: false }} />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="person/[id]" />
          <Stack.Screen name="sources" />
        </Stack>
      </SafeAreaProvider>
    </ConvexAuthProvider>
  );
}
