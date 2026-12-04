import { useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AgendaList } from "@/components/calendar/agenda-list";
import { MonthView } from "@/components/calendar/month-view";
import { PosterBoard } from "@/components/calendar/poster-board";
import { EventPeek } from "@/components/calendar/event-peek";
import { MyCalendarsSheet } from "@/components/calendar/my-calendars-sheet";
import { Sidebar } from "@/components/calendar/sidebar";
import { TimeGrid } from "@/components/calendar/time-grid";
import type { CalEvent } from "@/components/calendar/types";
import { Icon, type IconName } from "@/components/icon";
import { Brand } from "@/components/ui";
import { colors, radius, space, type } from "@/constants/theme";
import { api } from "@/convex/_generated/api";
import { hostOf, themesOf, type Host, type Theme } from "@/convex/lib/calendars";
import { place, placeMine, usePrefs } from "@/lib/calendar-prefs";
import { addDays, rangeTitle, startOfDay, step, visibleDays, type ViewMode } from "@/lib/dates";

const WIDE = 900;
const VIEWS: { id: ViewMode; label: string; icon: IconName }[] = [
  { id: "list", label: "List", icon: "columns" },
  { id: "day", label: "Day", icon: "columns" },
  { id: "week", label: "Week", icon: "columns" },
  { id: "month", label: "Month", icon: "grid" },
  { id: "posters", label: "Posters", icon: "image" },
];

export default function CalendarScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const compact = width < 640;
  const { prefs, update, loaded } = usePrefs();
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<CalEvent | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  // Until a view is picked, phones open on the list: three cramped columns are a poor first look.
  const view = prefs.view ?? (compact ? "list" : "week");

  // Posters always show a full week; phones see three days in week view.
  const days = useMemo(() => visibleDays(view === "posters" ? "week" : view, anchor, compact && view !== "posters"), [view, anchor, compact]);
  const from = days[0].getTime();
  const to = addDays(days[days.length - 1], 1).getTime();
  const raw = useQuery(api.events.range, { from, to });
  const myCalendars = useQuery(api.myCalendars.list);
  const myRaw = useQuery(api.myCalendars.range, { from, to });
  const events = useMemo<CalEvent[]>(() => {
    const campus = raw ? place(raw, prefs, search) : [];
    const mine = myRaw && myCalendars ? placeMine(myRaw, myCalendars, prefs, search) : [];
    return mine.length ? [...mine, ...campus].sort((a, b) => a.startTime - b.startTime) : campus;
  }, [raw, myRaw, myCalendars, prefs, search]);

  const counts = useMemo(() => {
    const hosts: Partial<Record<Host, number>> = {};
    const themes: Partial<Record<Theme, number>> = {};
    for (const e of raw ?? []) {
      const h = hostOf(e);
      hosts[h] = (hosts[h] ?? 0) + 1;
      for (const t of themesOf(e)) themes[t] = (themes[t] ?? 0) + 1;
    }
    const mine: Record<string, number> = {};
    for (const e of myRaw ?? []) mine[e.calendarId] = (mine[e.calendarId] ?? 0) + 1;
    return { hosts, themes, mine };
  }, [raw, myRaw]);

  const go = (dir: 1 | -1) => setAnchor((a) => step(view === "posters" ? "week" : view, a, dir, compact && view !== "posters"));
  const openDay = (d: Date) => {
    setAnchor(startOfDay(d));
    update({ view: "day" });
  };
  const hiddenCount = prefs.hiddenHosts.length + prefs.hiddenThemes.length + prefs.hiddenMine.length + Number(prefs.freeFoodOnly) + Number(prefs.savedOnly);

  const sidebar = (
    <Sidebar
      prefs={prefs}
      update={update}
      anchor={anchor}
      counts={counts}
      myCalendars={myCalendars ?? []}
      onManageMine={() => {
        setRailOpen(false);
        setManageOpen(true);
      }}
      onPickDay={(d) => {
        setAnchor(startOfDay(d));
        setRailOpen(false);
      }}
    />
  );

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <View style={[styles.toolbar, compact && styles.toolbarCompact]}>
        <View style={styles.toolbarLeft}>
          {wide ? (
            <View style={styles.brand}>
              <Text style={type.detailTitle}>Calendar</Text>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Calendars and filters" onPress={() => setRailOpen(true)} style={styles.iconButton}>
              <Icon name="sliders" size={20} />
              {hiddenCount ? <View style={styles.badge} /> : null}
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={() => setAnchor(startOfDay(new Date()))} style={({ pressed }) => [styles.today, pressed && { opacity: 0.6 }]}>
            <Text style={styles.todayText}>Today</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous" onPress={() => go(-1)} hitSlop={6} style={styles.iconButton}>
            <Icon name="chevron-left" size={20} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Next" onPress={() => go(1)} hitSlop={6} style={styles.iconButton}>
            <Icon name="chevron-right" size={20} />
          </Pressable>
          <Text style={[styles.title, compact && { fontSize: 17 }]} numberOfLines={1} accessibilityRole="header">
            {rangeTitle(view === "posters" ? "week" : view, days, anchor)}
          </Text>
          {raw === undefined || !loaded ? <ActivityIndicator size="small" color={colors.brand} /> : null}
        </View>

        <View style={[styles.toolbarRight, compact && { alignSelf: "stretch" }]}>
          {!compact ? <SearchBox value={search} onChange={setSearch} /> : null}
          <View style={[styles.segment, compact && { flex: 1 }]} accessibilityRole="tablist">
            {VIEWS.map((v) => (
              <Pressable
                key={v.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: view === v.id }}
                onPress={() => update({ view: v.id })}
                style={[styles.segmentItem, compact && styles.segmentItemCompact, view === v.id && styles.segmentOn]}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={[styles.segmentText, view === v.id && styles.segmentTextOn]}
                >
                  {compact && v.id === "week" ? "3 days" : v.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        {compact ? <SearchBox value={search} onChange={setSearch} /> : null}
      </View>

      <View style={styles.body}>
        {wide ? <View style={styles.rail}>{sidebar}</View> : null}
        <View style={styles.main}>
          {view === "month" ? (
            <MonthView days={days} anchor={anchor} events={events} compact={compact} onSelectDay={(d) => setAnchor(startOfDay(d))} onOpenDay={openDay} onOpen={setOpen} />
          ) : view === "posters" ? (
            <PosterBoard days={days} events={events} onOpen={setOpen} />
          ) : view === "list" ? (
            <AgendaList days={days} events={events} onOpen={setOpen} />
          ) : (
            <TimeGrid days={days} events={events} onOpen={setOpen} onOpenDay={openDay} />
          )}
        </View>
      </View>

      {!wide ? (
        <Modal visible={railOpen} animationType="slide" transparent onRequestClose={() => setRailOpen(false)}>
          <View style={styles.drawerWrap}>
            <SafeAreaView edges={["top", "bottom"]} style={styles.drawer}>
              <View style={styles.drawerHead}>
                <Brand />
                <Pressable accessibilityLabel="Close" onPress={() => setRailOpen(false)} hitSlop={8}>
                  <Icon name="x" size={22} />
                </Pressable>
              </View>
              {sidebar}
            </SafeAreaView>
            <Pressable style={{ flex: 1 }} onPress={() => setRailOpen(false)} accessibilityLabel="Close" />
          </View>
        </Modal>
      ) : null}

      <EventPeek event={open} prefs={prefs} compact={compact} onClose={() => setOpen(null)} />
      <MyCalendarsSheet visible={manageOpen} calendars={myCalendars ?? []} compact={compact} onClose={() => setManageOpen(false)} />
    </SafeAreaView>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={16} color={colors.subtle} />
      <TextInput value={value} onChangeText={onChange} placeholder="Search events" placeholderTextColor={colors.subtle} style={styles.searchInput} returnKeyType="search" />
      {value ? (
        <Pressable accessibilityLabel="Clear search" onPress={() => onChange("")} hitSlop={6}>
          <Icon name="x" size={16} color={colors.subtle} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  toolbarCompact: { flexDirection: "column", alignItems: "stretch", gap: space.sm },
  toolbarLeft: { flexDirection: "row", alignItems: "center", gap: space.xs, flexShrink: 1, minWidth: 0 },
  toolbarRight: { flexDirection: "row", alignItems: "center", gap: space.md },
  brand: { width: 256, paddingLeft: space.xs },
  iconButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
  today: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center", marginRight: space.xs },
  todayText: { ...type.label, color: colors.ink },
  title: { fontSize: 21, lineHeight: 26, fontWeight: "500", color: colors.ink, marginLeft: space.sm, flexShrink: 1 },
  search: { flexDirection: "row", alignItems: "center", gap: space.sm, height: 36, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.bg, minWidth: 200 },
  searchInput: { flex: 1, ...type.body, color: colors.ink, paddingVertical: 0, outlineStyle: "none" } as object,
  // A segmented control: equal slots on phones, the selected one an inset pill.
  segment: { flexDirection: "row", alignItems: "center", padding: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineStrong },
  segmentItem: { height: 30, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  segmentItemCompact: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, paddingHorizontal: space.xs },
  segmentOn: { backgroundColor: colors.brandSoft },
  segmentText: { ...type.label, color: colors.muted, textAlign: "center" },
  segmentTextOn: { color: colors.brand, fontWeight: "600" },
  body: { flex: 1, flexDirection: "row" },
  rail: { width: 272, borderRightWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  main: { flex: 1, minWidth: 0 },
  drawerWrap: { flex: 1, flexDirection: "row", backgroundColor: "rgba(20, 16, 16, 0.32)" },
  drawer: { width: "86%", maxWidth: 340, backgroundColor: colors.surface },
  drawerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, paddingVertical: space.md },
});
