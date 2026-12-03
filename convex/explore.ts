import { v } from "convex/values";
import { query } from "./_generated/server";
import { currentUser, demoPublicReads } from "./lib/me";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Same horizon as the map's "All upcoming": a year, so far-off Athletics games are included. */
const HORIZON_DAYS = 365;

/**
 * Every upcoming student-facing event, slimmed down for the Explore graph. The app hangs each one off
 * the Stanford site or organizer it belongs to.
 */
export const events = query({
  args: {},
  returns: v.union(
    v.null(),
    v.array(
      v.object({
        _id: v.id("events"),
        title: v.string(),
        startTime: v.number(),
        venue: v.union(v.string(), v.null()),
        organizer: v.union(v.string(), v.null()),
        source: v.string(),
        url: v.string(),
        category: v.string(),
      }),
    ),
  ),
  handler: async (ctx) => {
    if (!(await currentUser(ctx)) && !demoPublicReads()) return null;
    const now = Date.now();
    const rows = await ctx.db
      .query("events")
      .withIndex("by_start", (q) => q.gte("startTime", now - 12 * HOUR).lt("startTime", now + HORIZON_DAYS * DAY))
      .take(5000);
    return rows
      .filter((e) => e.hiddenAt === undefined && e.forStudents && (e.endTime ?? e.startTime + 2 * HOUR) > now)
      .map((e) => ({
        _id: e._id,
        title: e.title,
        startTime: e.startTime,
        venue: e.venue ?? null,
        organizer: e.organizer ?? null,
        source: e.source,
        url: e.url,
        category: e.category,
      }));
  },
});
