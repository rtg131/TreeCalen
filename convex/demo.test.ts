import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "./**/*.js", "!./**/*.test.ts", "!./**/*.d.ts"]);
const NOW = Date.parse("2026-12-03T20:00:00-08:00");

describe("demo social data", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  test("a demo account gets friends with ratings, crowd takes, and events to rate; reruns don't duplicate", async () => {
    const t = convexTest(schema, modules);
    const userId: Id<"users"> = await t.run((ctx) => ctx.db.insert("users", { email: "demo1a2b@demo.invalid", sunetId: "demo1a2b", interests: [], isDemo: true }));
    expect(await t.mutation(internal.demo.seedSocial, {})).toEqual({ events: 8, friends: 4, demoAccounts: 1 });
    await t.mutation(internal.demo.seedSocial, {});
    const me = t.withIdentity({ subject: `${userId}|s` });

    const friends = (await me.query(api.friends.list, {}))!;
    expect(friends.friends.map((f) => f.name)).toEqual(["Jordan Ortiz", "Maya Chen", "Priya Patel", "Sam Kim"]);

    const feed = (await me.query(api.ratings.friendsFeed, {}))!;
    expect(feed).toHaveLength(16);
    const mine = (await me.query(api.ratings.mine, {}))!;
    expect(mine.toRate.map((e) => e.title)).toEqual(["Stanford Jazz Orchestra: Winter Preview", "Late Night Karaoke at the CoHo"]);

    const jazz = mine.toRate[0].eventId;
    const panel = (await me.query(api.ratings.forEvent, { eventId: jazz }))!;
    expect(panel.canRate).toBe(true);
    expect(panel.friends.map((f) => [f.firstName, f.score])).toEqual([["Maya", 9], ["Sam", 8]]);
    expect(panel.takes[0]).toMatchObject({ id: "fun", count: 6 });
    expect(panel.takeCount).toBe(7);

    const maya = friends.friends.find((f) => f.name === "Maya Chen")!;
    const profile = (await me.query(api.ratings.ofFriend, { userId: maya.userId }))!;
    expect(profile.profileLine).toBe("Computer Science · Class of 2027 · she/her");
    expect(profile.ratings[0]).toMatchObject({ title: "CS Seminar: How Large Language Models Reason", score: 10 });

    // Friends going to upcoming demo events, on the calendar and the event page.
    const range = (await me.query(api.events.range, { from: NOW - 86_400_000, to: NOW + 7 * 86_400_000 }))!;
    const diwali = range.find((e) => e.title === "Diwali Celebration")!;
    expect(diwali.friendsGoing.sort()).toEqual(["Jordan", "Maya", "Priya", "Sam"]);
    const page = (await me.query(api.events.get, { id: diwali._id }))!;
    expect(page.friendsGoingPeople.map((p) => p.name).sort()).toEqual(["Jordan Ortiz", "Maya Chen", "Priya Patel", "Sam Kim"]);
    expect(page.goingCount).toBe(4);

    const events = await t.run((ctx) => ctx.db.query("events").collect());
    expect(events.filter((e) => e.sourceId.startsWith("demo-past-"))).toHaveLength(8);
    expect(events.filter((e) => e.sourceId.startsWith("demo-past-")).every((e) => e.startTime < NOW)).toBe(true);
  });
});
