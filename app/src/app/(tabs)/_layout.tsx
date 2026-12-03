import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect } from "react";
import { Platform, type ColorValue } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { AppHeader } from "@/components/ui";
import { colors, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import { AUTH_SHELL } from "@/lib/auth-shell";

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={20} color={color} strokeWidth={1.6} />;
  };
}

export default function TabsLayout() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const friends = useQuery(api.friends.list, isAuthenticated ? {} : "skip");
  const ping = useMutation(api.stats.ping);
  // Counts the student as active today (once per day, server side) for usage numbers.
  useEffect(() => {
    if (isAuthenticated) ping().catch(() => {});
  }, [isAuthenticated, ping]);
  if (!AUTH_SHELL && !isLoading && !isAuthenticated) return <Redirect href="/sign-in" />;
  const requests = friends?.incoming.length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        header: () => <AppHeader />,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: type.tab,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          // Browsers report no bottom safe area, so give icon + label room explicitly.
          ...(Platform.OS === "web" ? { height: 68, paddingTop: 8, paddingBottom: 10 } : null),
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarButtonTestID: "tab-calendar", tabBarIcon: tabIcon("calendar") }} />
      <Tabs.Screen name="explore" options={{ title: "Explore", tabBarButtonTestID: "tab-explore", tabBarIcon: tabIcon("compass") }} />
      <Tabs.Screen name="map" options={{ title: "Map", tabBarButtonTestID: "tab-map", tabBarIcon: tabIcon("map-pin") }} />
      <Tabs.Screen name="feed" options={{ title: "Ask", tabBarButtonTestID: "tab-feed", tabBarIcon: tabIcon("search") }} />
      <Tabs.Screen name="saved" options={{ title: "Saved", tabBarButtonTestID: "tab-saved", tabBarIcon: tabIcon("bookmark") }} />
      <Tabs.Screen
        name="friends"
        options={{ title: "Friends", tabBarButtonTestID: "tab-friends", tabBarIcon: tabIcon("users"), tabBarBadge: requests || undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: "Me", tabBarButtonTestID: "tab-profile", tabBarIcon: tabIcon("user") }} />
    </Tabs>
  );
}
