import { v } from "convex/values";
import { query } from "./_generated/server";
import { currentUser, demoPublicReads } from "./lib/me";
import { placeCoords } from "./lib/places";

const HOUR = 60 * 60 * 1000;
/** A year out: Localist lists 100 days ahead, Athletics further. "All upcoming" means all of them. */
export const MAP_MAX_HOURS = 24 * 365;

/**
 * Upcoming in-person events for the campus map. Coordinates come from the source (Localist, Luma, ...)
 * or, when the source gave none, from the venue text naming a building in Stanford's venue catalog
 * (`placedBy: "venue"`). Venues we can't recognize stay off the map: nothing is guessed.
 */
export const pins = query({
  args: { hours: v.optional(v.number()) },
  handler: async (ctx, { hours }) => {
    const user = await currentUser(ctx);
    if (!user && !demoPublicReads()) return null;
    const now = Date.now();
    const to = now + Math.min(hours ?? 24 * 7, MAP_MAX_HOURS) * HOUR;
    const rows = await ctx.db
      .query("events")
      .withIndex("by_start", (q) => q.gte("startTime", now - 12 * HOUR).lt("startTime", to))
      .take(5000);
    return rows
      .filter((e) => e.hiddenAt === undefined && e.forStudents && !e.isOnline && (e.endTime ?? e.startTime + 2 * HOUR) > now)
      .flatMap((e) => {
        const fromSource = e.lat !== undefined && e.lng !== undefined ? { lat: e.lat, lng: e.lng } : undefined;
        const fromVenue = fromSource ? undefined : placeCoords(e.venue);
        const at = fromSource ?? fromVenue;
        return at ? [{ e, at, placedAt: fromVenue?.name ?? null }] : [];
      })
      .map(({ e, at, placedAt }) => ({
        _id: e._id,
        title: e.title,
        startTime: e.startTime,
        endTime: e.endTime ?? null,
        allDay: e.allDay ?? false,
        venue: e.venue ?? null,
        lat: at.lat,
        lng: at.lng,
        /** Set when the pin was placed from the venue text: the catalog building it matched. */
        placedAt,
        category: e.category,
        freeFood: e.freeFood,
        tags: e.tags,
        url: e.url,
        organizer: e.organizer ?? null,
      }));
  },
});
