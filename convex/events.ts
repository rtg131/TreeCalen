import { v, type Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { friendIdsOf, friendsGoingMap, firstName } from "./lib/friends";
import { currentUser, demoPublicReads } from "./lib/me";
import { LOOKBACK_MS, WHENS, endOf, fitsNow, localMidnight, overlaps, windowFor, windowForDates, type When } from "./lib/when";
import { category } from "./schema";

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** All-day and long-running listings (exhibitions, multi-day fairs) sort after the day's timed events. */
export const sortKey = (e: Pick<Doc<"events">, "startTime" | "endTime" | "allDay">, now: number) =>
  e.allDay || endOf(e) - e.startTime > 12 * HOUR ? localMidnight(Math.max(e.startTime, now), 1) - 1 : Math.max(e.startTime, now - HOUR);

/** A daily exhibition is one listing per day; show only its next occurrence. */
export function collapseRepeats<T extends { event: Pick<Doc<"events">, "title" | "venue"> }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(({ event }) => {
    const key = `${event.title.trim().toLowerCase()}|${(event.venue ?? "").toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export const MAX_RESULTS = 100;

export const feedFilter = v.object({
  when: v.union(...WHENS.map((w) => v.literal(w))),
  /** Picked date range ("YYYY-MM-DD", inclusive). Overrides `when` when set. */
  dates: v.optional(v.object({ from: v.string(), to: v.string() })),
  category: v.optional(category),
  freeFood: v.optional(v.boolean()),
  tags: v.optional(v.array(v.string())),
  search: v.optional(v.string()),
  forYou: v.optional(v.boolean()),
});
export type FeedFilter = Infer<typeof feedFilter>;

type Scored = { event: Doc<"events">; matched: string[]; friends: string[]; score: number };

export function scoreFor(event: Doc<"events">, interests: string[], friends: string[], now: number) {
  const matched = event.tags.filter((t) => interests.includes(t));
  const interest = Math.min(1, matched.length / Math.max(1, Math.min(2, interests.length)));
  const daysAway = Math.max(0, (event.startTime - now) / DAY);
  const soon = 1 / (1 + daysAway / 3);
  const social = Math.min(1, friends.length / 3);
  return { matched, score: 0.45 * interest + 0.3 * soon + 0.15 * social + (event.freeFood ? 0.1 : 0) };
}

/** Events in the window, already filtered to student-facing, visible listings. */
async function candidates(ctx: QueryCtx, filter: FeedFilter, window: { from: number; to: number }) {
  const search = filter.search?.trim();
  const rows = search
    ? await ctx.db
        .query("events")
        .withSearchIndex("search_text", (q) => {
          let s = q.search("searchText", search);
          if (filter.category) s = s.eq("category", filter.category);
          if (filter.freeFood) s = s.eq("freeFood", true);
          return s;
        })
        .take(256)
    : await ctx.db
        .query("events")
        .withIndex("by_start", (q) => q.gte("startTime", window.from - LOOKBACK_MS).lt("startTime", window.to))
        .take(1500);
  return rows.filter(
    (e) =>
      e.hiddenAt === undefined &&
      e.forStudents &&
      overlaps(e, window) &&
      (filter.dates || filter.when !== "now" || fitsNow(e)) &&
      (!filter.category || e.category === filter.category) &&
      (!filter.freeFood || e.freeFood) &&
      (!filter.tags?.length || e.tags.some((t) => filter.tags!.includes(t))),
  );
}

export const card = (e: Doc<"events">, extra: { saved: boolean; friendsGoing: string[]; matched?: string[] }) => ({
  _id: e._id,
  title: e.title,
  startTime: e.startTime,
  endTime: endOf(e),
  allDay: e.allDay ?? false,
  venue: e.venue,
  isOnline: e.isOnline,
  imageUrl: e.imageUrl,
  organizer: e.organizer,
  source: e.source,
  category: e.category,
  tags: e.tags,
  freeFood: e.freeFood,
  saved: extra.saved,
  friendsGoing: extra.friendsGoing,
  matched: extra.matched ?? [],
});

async function savedIds(ctx: QueryCtx, userId: Id<"users">) {
  const rows = await ctx.db
    .query("saves")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(500);
  return new Set(rows.map((r) => r.eventId));
}

export const feed = query({
  args: { filter: feedFilter },
  handler: async (ctx, { filter }) => {
    const user = await currentUser(ctx);
    if (!user && !demoPublicReads()) return null;
    const now = Date.now();
    const window = filter.dates ? windowForDates(filter.dates.from, filter.dates.to, now) : windowFor(filter.when as When, now);
    const [events, saved, friends] = await Promise.all([candidates(ctx, filter, window), user ? savedIds(ctx, user._id) : new Set<Id<"events">>(), user ? friendsGoingMap(ctx, user._id) : new Map<Id<"events">, string[]>()]);
    const scored: Scored[] = events.map((event) => {
      const going = friends.get(event._id) ?? [];
      return { event, friends: going, ...scoreFor(event, user?.interests ?? [], going, now) };
    });
    const byTime = (a: Scored, b: Scored) => sortKey(a.event, now) - sortKey(b.event, now);
    if (filter.forYou) scored.sort((a, b) => b.score - a.score || byTime(a, b));
    else scored.sort((a, b) => byTime(a, b) || b.score - a.score);
    return collapseRepeats(scored)
      .slice(0, MAX_RESULTS)
      .map(({ event, matched, friends: going }) => card(event, { saved: saved.has(event._id), friendsGoing: going, matched }));
  },
});

/** Longest span the calendar asks for: a 6-week month grid plus slack. */
export const MAX_RANGE_MS = 50 * DAY;
export const MAX_RANGE_RESULTS = 1200;

/**
 * Every visible event overlapping [from, to), in start order, for the calendar grid.
 * Unlike `feed`, repeats are kept (a daily exhibition belongs on each day) and nothing is ranked.
 */
export const range = query({
  args: { from: v.number(), to: v.number() },
  handler: async (ctx, { from, to }) => {
    const user = await currentUser(ctx);
    if (!user && !demoPublicReads()) return null;
    if (!(to > from)) return [];
    const window = { from, to: Math.min(to, from + MAX_RANGE_MS) };
    const [rows, saved, friends] = await Promise.all([
      ctx.db
        .query("events")
        .withIndex("by_start", (q) => q.gte("startTime", window.from - LOOKBACK_MS).lt("startTime", window.to))
        .take(3000),
      user ? savedIds(ctx, user._id) : new Set<Id<"events">>(),
      user ? friendsGoingMap(ctx, user._id) : new Map<Id<"events">, string[]>(),
    ]);
    return rows
      .filter((e) => e.hiddenAt === undefined && e.forStudents && overlaps(e, window))
      .slice(0, MAX_RANGE_RESULTS)
      .map((e) => card(e, { saved: saved.has(e._id), friendsGoing: friends.get(e._id) ?? [] }));
  },
});

export const get = query({
  args: { id: v.id("events") },
  handler: async (ctx, { id }) => {
    const user = await currentUser(ctx);
    if (!user && !demoPublicReads()) return null;
    const event = await ctx.db.get(id);
    if (!event || event.hiddenAt !== undefined) return null;
    const [saved, mine, goingRows, friendIds] = await Promise.all([
      user ? ctx.db.query("saves").withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", id)).unique() : null,
      user ? ctx.db.query("going").withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", id)).unique() : null,
      ctx.db.query("going").withIndex("by_event", (q) => q.eq("eventId", id)).take(1000),
      user ? friendIdsOf(ctx, user._id) : [],
    ]);
    const friendSet = new Set(friendIds);
    const friendsGoing: string[] = [];
    const friendsGoingPeople: { userId: Id<"users">; name: string; image: string | null }[] = [];
    for (const row of goingRows) {
      if (!friendSet.has(row.userId)) continue;
      const friend = await ctx.db.get(row.userId);
      if (!friend) continue;
      friendsGoing.push(firstName(friend));
      friendsGoingPeople.push({
        userId: friend._id,
        name: friend.name ?? friend.sunetId,
        image: (friend.photoId ? await ctx.storage.getUrl(friend.photoId) : null) ?? friend.image ?? null,
      });
    }
    return {
      ...card(event, { saved: saved !== null, friendsGoing }),
      description: event.description,
      address: event.address,
      lat: event.lat,
      lng: event.lng,
      url: event.url,
      timezone: event.timezone,
      going: mine !== null,
      goingCount: goingRows.length,
      friendsGoingPeople,
    };
  },
});
