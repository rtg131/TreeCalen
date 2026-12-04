/**
 * Demo social data for DEMO_SIGN_IN deployments: past demo events, made-up friends who rated them,
 * and takes from made-up classmates, so ratings, takes and friend profiles have something to show.
 *
 * The made-up friends are also marked going to upcoming demo events ("3 friends going").
 * Every demo account is friended with the made-up friends and marked going to two past events
 * (so "How were these?" shows). Made-up people have @canopy-demo.invalid emails and are never
 * created on deployments without DEMO_SIGN_IN=1 unless `demo:seedSocial` is run by hand.
 */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import type { RawEvent } from "./lib/rawEvent";
import { normalizeTakes } from "./lib/ratings";
import { TIMEZONE } from "./lib/stanford";
import { upsertEvent } from "./lib/store";
import { toZonedIso } from "./lib/time";
import { localMidnight } from "./lib/when";
import { normalizeAll } from "./normalize";
import { demoEvents } from "./seed";

const HOUR = 3_600_000;
export const DEMO_PEOPLE_DOMAIN = "canopy-demo.invalid";

/** [days ago, local start hour, hours long, title, venue, lat, lng, organizer, type label, description] */
type PastRow = [number, number, number, string, string, number, number, string, string, string];

const PAST: PastRow[] = [
  [1, 18, 2, "Stanford Jazz Orchestra: Winter Preview", "Bing Concert Hall", 37.432, -122.1652, "Department of Music", "Performance", "A preview of the winter program: big-band standards and new student arrangements. Free for students."],
  [1, 12, 1, "Startup Career Fair Lunch", "Huang Engineering Center, Mackenzie Room", 37.4277, -122.1747, "BASES", "Career Fair", "Meet recruiters from 30 startups hiring interns and new grads. Lunch provided. Bring your resume."],
  [2, 16, 1, "CS Seminar: How Large Language Models Reason", "Gates Computer Science Building, Room 104", 37.43, -122.1733, "Computer Science", "Lecture/Presentation/Talk", "A faculty talk on reasoning in large language models, with time for student questions."],
  [2, 21, 2, "Late Night Karaoke at the CoHo", "Coffee House (CoHo)", 37.4243, -122.1709, "Stanford Concert Network", "Social Event/Reception", "Open-mic karaoke for students with free snacks. Sign-up sheet at the door."],
  [3, 17, 1, "Resume Review Drop-In with BEAM", "Tresidder Union, Oak West", 37.4243, -122.1705, "BEAM Career Education", "Workshop", "Drop in with a draft resume for 15-minute reviews with career coaches."],
  [4, 19, 2, "Cardinal Basketball vs. Arizona", "Maples Pavilion", 37.4302, -122.1612, "Stanford Athletics", "Athletics", "Students get in free with ID. Wear red."],
  [5, 14, 2, "Cantor After Hours: Student Night", "Cantor Arts Center", 37.433, -122.1704, "Cantor Arts Center", "Social Event/Reception", "Galleries open late for students, with music and snacks in the courtyard."],
  [6, 12, 1, "Founders Q&A: Raising a Seed Round", "GSB Knight Management Center, Room 101", 37.4282, -122.1612, "Stanford Founders' Club", "Lecture/Presentation/Talk", "Two alumni founders answer student questions about raising a first round. Pizza provided."],
];

type Person = { sunetId: string; name: string; major: string; degree: string; classYear: number; pronouns: string; residence: string; bio: string };

const FRIENDS: Person[] = [
  { sunetId: "mayac", name: "Maya Chen", major: "Computer Science", degree: "Undergraduate", classYear: 2027, pronouns: "she/her", residence: "Branner", bio: "AI and jazz. Will go to any talk with free food." },
  { sunetId: "jortiz", name: "Jordan Ortiz", major: "Management Science & Engineering", degree: "Coterm", classYear: 2026, pronouns: "he/him", residence: "EVGR", bio: "Startups, basketball, and too much boba." },
  { sunetId: "priyap", name: "Priya Patel", major: "Human Biology", degree: "Undergraduate", classYear: 2028, pronouns: "she/her", residence: "Wilbur", bio: "Pre-med, museum regular, karaoke enthusiast." },
  { sunetId: "samkim", name: "Sam Kim", major: "Electrical Engineering", degree: "PhD", classYear: 2029, pronouns: "they/them", residence: "Escondido Village", bio: "Building chips by day, going to concerts by night." },
];

/** Classmates who only add takes (counts on event pages); never shown by name. */
const CLASSMATES = ["alexr", "bwong", "cnguyen", "dlee", "emartin", "fgarcia", "gbrown", "hsingh"];

/** [friend sunetId, past event index, score, note, takes] */
const RATINGS: [string, number, number, string | null, string[]][] = [
  ["mayac", 0, 9, "The student arrangement of Take Five was unreal", ["fun"]],
  ["mayac", 2, 10, "Best talk I've been to this quarter. Go to the next one", ["informative"]],
  ["mayac", 3, 7, null, ["fun"]],
  ["mayac", 7, 8, "Very honest about what investors look for", ["informative", "career"]],
  ["jortiz", 1, 9, "Got two interviews out of it. Bring printed resumes", ["career"]],
  ["jortiz", 5, 8, "Packed student section, great second half", ["fun"]],
  ["jortiz", 7, 9, "Super practical. Stayed an hour after", ["career", "informative"]],
  ["jortiz", 4, 6, "Quick and useful, a bit of a line", ["career"]],
  ["priyap", 3, 9, "Came for one song, stayed till close", ["fun"]],
  ["priyap", 6, 8, "So nice at night, and the snacks were good", ["fun"]],
  ["priyap", 4, 7, "My coach caught things I'd never have noticed", ["career", "informative"]],
  ["priyap", 2, 5, "Interesting but went over my head", ["meh"]],
  ["samkim", 0, 8, null, ["fun"]],
  ["samkim", 2, 9, "Great Q&A at the end", ["informative"]],
  ["samkim", 1, 4, "Mostly software roles, not much for hardware", ["meh"]],
  ["samkim", 6, 7, "Quieter than I expected, still worth it", ["fun", "informative"]],
];

/** [past event index, takes per classmate in order] */
const CROWD: [number, string[][]][] = [
  [0, [["fun"], ["fun"], ["fun", "informative"], ["fun"], ["meh"]]],
  [1, [["career"], ["career"], ["career", "informative"], ["career"], ["meh"], ["career"]]],
  [2, [["informative"], ["informative"], ["informative", "career"], ["informative"], ["meh"]]],
  [3, [["fun"], ["fun"], ["fun"], ["fun"], ["meh"], ["fun"], ["fun"]]],
  [4, [["career"], ["career", "informative"], ["career"]]],
  [5, [["fun"], ["fun"], ["fun"], ["fun"]]],
  [6, [["fun"], ["fun", "informative"], ["informative"]]],
  [7, [["career", "informative"], ["informative"], ["career"], ["career"]]],
];

/** Upcoming demo events (seed.ts DEMO, by index: today to 5 days out) and the made-up friends going to each. */
const UPCOMING_GOING: [number, string[]][] = [
  [0, ["mayac", "samkim"]],
  [1, ["priyap", "jortiz", "mayac"]],
  [2, ["samkim"]],
  [3, ["jortiz", "mayac"]],
  [5, ["jortiz", "priyap"]],
  [7, ["priyap"]],
  [8, ["priyap", "mayac", "samkim", "jortiz"]],
  [9, ["samkim"]],
  [11, ["priyap", "mayac"]],
];

/** The demo account is marked going to these (most recent first), so they wait under "How were these?". */
const GOING = [0, 3];

export function pastDemoEvents(now: number): RawEvent[] {
  return PAST.map(([daysAgo, hour, hours, title, venue, lat, lng, organizer, type, description], i) => {
    const start = localMidnight(now, -daysAgo) + hour * HOUR;
    return {
      source: "demo",
      sourceId: `demo-past-${i}`,
      title,
      description: `${description}\n\n(Demo event for trying ratings.)`,
      url: `https://events.stanford.edu/?demo=past-${i}`,
      startsAt: toZonedIso(start, TIMEZONE),
      endsAt: toZonedIso(start + hours * HOUR, TIMEZONE),
      timezone: TIMEZONE,
      location: { online: false, name: venue, city: "Stanford", lat, lng },
      organizer,
      sourceTags: [type, "audience:Students"],
      sourceEventType: type,
    };
  });
}

async function demoPerson(ctx: MutationCtx, sunetId: string, profile?: Omit<Person, "sunetId">) {
  const email = `${sunetId}@${DEMO_PEOPLE_DOMAIN}`;
  const existing = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).unique();
  const fields = profile ?? { name: sunetId };
  if (existing) {
    await ctx.db.patch(existing._id, fields);
    return existing._id;
  }
  return ctx.db.insert("users", { email, sunetId, interests: [], onboardedAt: Date.now(), ...fields });
}

async function upsertRating(ctx: MutationCtx, userId: Id<"users">, eventId: Id<"events">, score: number, note: string | null, ratedAt: number) {
  const row = await ctx.db.query("ratings").withIndex("by_user_event", (q) => q.eq("userId", userId).eq("eventId", eventId)).unique();
  const fields = { score, note: note ?? undefined, ratedAt };
  if (row) await ctx.db.patch(row._id, fields);
  else await ctx.db.insert("ratings", { userId, eventId, ...fields });
}

async function upsertTakes(ctx: MutationCtx, userId: Id<"users">, eventId: Id<"events">, takes: string[]) {
  const row = await ctx.db.query("event_takes").withIndex("by_user_event", (q) => q.eq("userId", userId).eq("eventId", eventId)).unique();
  const clean = normalizeTakes(takes);
  if (row) await ctx.db.patch(row._id, { takes: clean, updatedAt: Date.now() });
  else await ctx.db.insert("event_takes", { userId, eventId, takes: clean, updatedAt: Date.now() });
}

/** Creates or refreshes the past demo events (dated relative to now), made-up friends, their ratings and takes. */
export async function ensureDemoSocial(ctx: MutationCtx, now: number) {
  const eventIds: Id<"events">[] = [];
  for (const event of await normalizeAll(pastDemoEvents(now))) {
    if (!event) throw new Error("A past demo event failed to normalize");
    eventIds.push((await upsertEvent(ctx, event)).id);
  }
  const friendIds = new Map<string, Id<"users">>();
  for (const { sunetId, ...profile } of FRIENDS) friendIds.set(sunetId, await demoPerson(ctx, sunetId, profile));
  for (const [sunetId, index, score, note, takes] of RATINGS) {
    const userId = friendIds.get(sunetId)!;
    const event = await ctx.db.get(eventIds[index]);
    await upsertRating(ctx, userId, eventIds[index], score, note, (event?.endTime ?? now) + 2 * HOUR);
    await upsertTakes(ctx, userId, eventIds[index], takes);
  }
  // Upcoming demo events, kept current, with friends going.
  const upcoming = await normalizeAll(demoEvents(now));
  for (const [index, sunetIds] of UPCOMING_GOING) {
    const event = upcoming[index];
    if (!event) continue;
    const { id: eventId } = await upsertEvent(ctx, event);
    for (const sunetId of sunetIds) {
      const userId = friendIds.get(sunetId)!;
      const going = await ctx.db.query("going").withIndex("by_user_event", (q) => q.eq("userId", userId).eq("eventId", eventId)).unique();
      if (!going) await ctx.db.insert("going", { userId, eventId, createdAt: now });
    }
  }
  const classmateIds = await Promise.all(CLASSMATES.map((id) => demoPerson(ctx, id)));
  for (const [index, takesList] of CROWD) {
    for (const [i, takes] of takesList.entries()) await upsertTakes(ctx, classmateIds[i], eventIds[index], takes);
  }
  return { eventIds, friendIds: [...friendIds.values()] };
}

/** Friends a demo account with the made-up friends and marks it going to two past events. */
export async function connectDemoUser(ctx: MutationCtx, userId: Id<"users">, demo: { eventIds: Id<"events">[]; friendIds: Id<"users">[] }) {
  for (const friendId of demo.friendIds) {
    const [a, b] = await Promise.all([
      ctx.db.query("friendships").withIndex("by_pair", (q) => q.eq("requesterId", userId).eq("addresseeId", friendId)).unique(),
      ctx.db.query("friendships").withIndex("by_pair", (q) => q.eq("requesterId", friendId).eq("addresseeId", userId)).unique(),
    ]);
    const row = a ?? b;
    if (row) {
      if (row.status !== "accepted") await ctx.db.patch(row._id, { status: "accepted", respondedAt: Date.now() });
    } else await ctx.db.insert("friendships", { requesterId: friendId, addresseeId: userId, status: "accepted", createdAt: Date.now(), respondedAt: Date.now() });
  }
  for (const index of GOING) {
    const eventId = demo.eventIds[index];
    const going = await ctx.db.query("going").withIndex("by_user_event", (q) => q.eq("userId", userId).eq("eventId", eventId)).unique();
    if (!going) await ctx.db.insert("going", { userId, eventId, createdAt: Date.now() });
  }
}

/** Daily cron: keeps the past demo events within the last week. Does nothing unless DEMO_SIGN_IN=1. */
export const refresh = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (process.env.DEMO_SIGN_IN !== "1") return null;
    await ensureDemoSocial(ctx, Date.now());
    return null;
  },
});

/** `convex run demo:seedSocial`: refreshes the demo social data and connects every existing demo account. */
export const seedSocial = internalMutation({
  args: {},
  returns: v.object({ events: v.number(), friends: v.number(), demoAccounts: v.number() }),
  handler: async (ctx) => {
    const demo = await ensureDemoSocial(ctx, Date.now());
    const users = await ctx.db.query("users").take(2000);
    const accounts = users.filter((u) => u.isDemo === true);
    for (const user of accounts) await connectDemoUser(ctx, user._id, demo);
    return { events: demo.eventIds.length, friends: demo.friendIds.length, demoAccounts: accounts.length };
  },
});
