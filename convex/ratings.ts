/**
 * Post-event ratings out of 10 (rules in lib/ratings.ts). A student rates events they went to,
 * keeps a ranked list on the Me tab, and friends see each other's ratings unless one is marked
 * "Only me". Nobody outside a student's accepted friends ever sees who rated what.
 */
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { displayName, firstName, friendIdsOf, friendshipBetween } from "./lib/friends";
import { currentUser, requireUser } from "./lib/me";
import { average, canRate, checkRating, normalizeTakes, TAKES } from "./lib/ratings";

const LIST_LIMIT = 200;
const FEED_LIMIT = 40;
const TO_RATE_DAYS = 14;
const DAY = 86_400_000;

const visibility = v.union(v.literal("friends"), v.literal("private"));

const eventSummary = (e: Doc<"events">) => ({
  eventId: e._id,
  title: e.title,
  startTime: e.startTime,
  endTime: e.endTime ?? null,
  allDay: e.allDay ?? false,
  venue: e.isOnline ? "Online" : (e.venue ?? null),
  category: e.category,
  imageUrl: e.imageUrl ?? null,
});

const person = (u: Doc<"users">) => ({ userId: u._id, name: displayName(u), firstName: firstName(u), sunetId: u.sunetId, image: u.image ?? null });

async function ratedList(ctx: QueryCtx, userId: Id<"users">, onlyShared: boolean) {
  const rows = await ctx.db.query("ratings").withIndex("by_user_score", (q) => q.eq("userId", userId)).order("desc").take(LIST_LIMIT);
  const out = [];
  for (const r of rows) {
    if (onlyShared && r.visibility !== "friends") continue;
    const event = await ctx.db.get(r.eventId);
    if (!event) continue;
    out.push({ ...eventSummary(event), score: r.score, note: r.note ?? null, visibility: r.visibility, ratedAt: r.ratedAt });
  }
  // Highest first; ties go to the most recent.
  out.sort((a, b) => b.score - a.score || b.ratedAt - a.ratedAt);
  return out;
}

/** Rate an event you went to (or change your rating). */
export const rate = mutation({
  args: { eventId: v.id("events"), score: v.number(), note: v.optional(v.union(v.string(), v.null())), visibility: v.optional(visibility) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const event = await ctx.db.get(args.eventId);
    if (!event || event.hiddenAt) throw new ConvexError({ code: "not_found", message: "This event is gone" });
    if (!canRate(event, Date.now())) throw new ConvexError({ code: "too_early", message: "You can rate this once it's happened" });
    const checked = checkRating(args.score, args.note);
    if (!checked.ok) throw new ConvexError({ code: "invalid", field: checked.field, message: checked.message });
    const existing = await ctx.db
      .query("ratings")
      .withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", event._id))
      .unique();
    const fields = { score: checked.score, note: checked.note, visibility: args.visibility ?? existing?.visibility ?? "friends", ratedAt: Date.now() };
    if (existing) await ctx.db.patch(existing._id, fields);
    else await ctx.db.insert("ratings", { userId: user._id, eventId: event._id, ...fields });
    return null;
  },
});

/** Describe an event you went to: informative, useful for career, fun, or meh. An empty list clears it. */
export const setTakes = mutation({
  args: { eventId: v.id("events"), takes: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const event = await ctx.db.get(args.eventId);
    if (!event || event.hiddenAt) throw new ConvexError({ code: "not_found", message: "This event is gone" });
    if (!canRate(event, Date.now())) throw new ConvexError({ code: "too_early", message: "You can describe this once it's happened" });
    const takes = normalizeTakes(args.takes.slice(0, TAKES.length));
    const existing = await ctx.db
      .query("event_takes")
      .withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", event._id))
      .unique();
    if (!takes.length) {
      if (existing) await ctx.db.delete(existing._id);
    } else if (existing) await ctx.db.patch(existing._id, { takes, updatedAt: Date.now() });
    else await ctx.db.insert("event_takes", { userId: user._id, eventId: event._id, takes, updatedAt: Date.now() });
    return null;
  },
});

export const remove = mutation({
  args: { eventId: v.id("events") },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    const user = await requireUser(ctx);
    const row = await ctx.db
      .query("ratings")
      .withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", eventId))
      .unique();
    if (row) await ctx.db.delete(row._id);
    return null;
  },
});

/** The rating panel on an event page: yours, and what your friends gave it. */
export const forEvent = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    if (!event) return null;
    const user = await currentUser(ctx);
    if (!user) return { canRate: false, mine: null, friends: [], friendsAverage: null, myTakes: [], takes: [], takeCount: 0 };
    const mine = await ctx.db
      .query("ratings")
      .withIndex("by_user_event", (q) => q.eq("userId", user._id).eq("eventId", eventId))
      .unique();
    const friendIds = new Set(await friendIdsOf(ctx, user._id));
    const rows = await ctx.db.query("ratings").withIndex("by_event", (q) => q.eq("eventId", eventId)).take(500);
    const friends = [];
    for (const r of rows) {
      if (r.visibility !== "friends" || !friendIds.has(r.userId)) continue;
      const friend = await ctx.db.get(r.userId);
      if (friend) friends.push({ ...person(friend), score: r.score, note: r.note ?? null, ratedAt: r.ratedAt });
    }
    friends.sort((a, b) => b.score - a.score);
    // Takes from every student who went, as counts only.
    const takeRows = await ctx.db.query("event_takes").withIndex("by_event", (q) => q.eq("eventId", eventId)).take(1000);
    const counts = new Map<string, number>();
    let myTakes: string[] = [];
    let takeCount = 0;
    for (const row of takeRows) {
      if (row.userId === user._id) myTakes = row.takes;
      if (!row.takes.length) continue;
      takeCount++;
      for (const t of row.takes) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    const takes = TAKES.map((t) => ({ id: t.id, label: t.label, count: counts.get(t.id) ?? 0 })).filter((t) => t.count > 0).sort((a, b) => b.count - a.count);
    return {
      myTakes,
      takes,
      takeCount,
      canRate: canRate(event, Date.now()),
      mine: mine ? { score: mine.score, note: mine.note ?? null, visibility: mine.visibility } : null,
      friends,
      friendsAverage: average(friends.map((f) => f.score)),
    };
  },
});

/** Your ranked list for the Me tab, plus events you went to or saved that are waiting for a rating. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return null;
    const ratings = await ratedList(ctx, user._id, false);
    const rated = new Set(ratings.map((r) => r.eventId));
    const now = Date.now();
    const [going, saves] = await Promise.all([
      ctx.db.query("going").withIndex("by_user_event", (q) => q.eq("userId", user._id)).order("desc").take(200),
      ctx.db.query("saves").withIndex("by_user", (q) => q.eq("userId", user._id)).order("desc").take(200),
    ]);
    const toRate = [];
    const seen = new Set<Id<"events">>();
    for (const { eventId } of [...going, ...saves]) {
      if (rated.has(eventId) || seen.has(eventId)) continue;
      seen.add(eventId);
      const event = await ctx.db.get(eventId);
      if (!event || event.hiddenAt || !canRate(event, now) || event.startTime < now - TO_RATE_DAYS * DAY) continue;
      toRate.push(eventSummary(event));
    }
    toRate.sort((a, b) => b.startTime - a.startTime);
    return { ratings, average: average(ratings.map((r) => r.score)), toRate: toRate.slice(0, 5) };
  },
});

/** A friend's shared ratings, best first. Null unless you're friends. */
export const ofFriend = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const user = await currentUser(ctx);
    if (!user) return null;
    const friend = await ctx.db.get(userId);
    if (!friend) return null;
    if (friend._id !== user._id) {
      const link = await friendshipBetween(ctx, user._id, friend._id);
      if (link?.status !== "accepted") return null;
    }
    const ratings = await ratedList(ctx, friend._id, friend._id !== user._id);
    return { ...person(friend), ratings, average: average(ratings.map((r) => r.score)) };
  },
});

/** Your friends' latest ratings, newest first, for the Friends tab. */
export const friendsFeed = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return null;
    const items = [];
    for (const friendId of await friendIdsOf(ctx, user._id)) {
      const friend = await ctx.db.get(friendId);
      if (!friend) continue;
      const rows = await ctx.db.query("ratings").withIndex("by_user", (q) => q.eq("userId", friendId)).order("desc").take(FEED_LIMIT);
      for (const r of rows) {
        if (r.visibility !== "friends") continue;
        const event = await ctx.db.get(r.eventId);
        if (event) items.push({ ...person(friend), ...eventSummary(event), score: r.score, note: r.note ?? null, ratedAt: r.ratedAt });
      }
    }
    items.sort((a, b) => b.ratedAt - a.ratedAt);
    return items.slice(0, FEED_LIMIT);
  },
});
