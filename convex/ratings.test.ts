import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "./**/*.js", "!./**/*.test.ts", "!./**/*.d.ts"]);
const NOW = Date.parse("2026-11-20T21:00:00-08:00");
const H = 3_600_000;
const codeOf = (p: Promise<unknown>) => p.then(() => "ok", (e: { data?: { code?: string } }) => e.data?.code ?? String(e));

async function setup() {
  const t = convexTest(schema, modules);
  const event = (title: string, startTime: number) =>
    t.run((ctx) =>
      ctx.db.insert("events", {
        title, description: "", startTime, endTime: startTime + 2 * H, timezone: "America/Los_Angeles", venue: "Bing Concert Hall",
        isOnline: false, url: `https://events.stanford.edu/${title}`, source: "localist", sourceId: title, category: "arts",
        tags: [], freeFood: false, forStudents: true, searchText: title, lastSeenAt: NOW,
      }),
    );
  const as = async (sunetId: string, name: string) => {
    const userId: Id<"users"> = await t.run((ctx) => ctx.db.insert("users", { email: `${sunetId}@stanford.edu`, sunetId, name, interests: [], onboardedAt: NOW }));
    return { userId, client: t.withIdentity({ subject: `${userId}|s-${sunetId}` }) };
  };
  const befriend = (a: Id<"users">, b: Id<"users">) =>
    t.run((ctx) => ctx.db.insert("friendships", { requesterId: a, addresseeId: b, status: "accepted", createdAt: NOW }));
  return { t, event, as, befriend };
}

describe("ratings", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  test("rate after the event, change it, rank by score; not before it happens", async () => {
    const { event, as } = await setup();
    const jazz = await event("Jazz Night", NOW - 5 * H);
    const talk = await event("AI Talk", NOW - 30 * H);
    const later = await event("Tomorrow Show", NOW + 20 * H);
    const { client } = await as("ada", "Ada Lovelace");

    expect(await codeOf(client.mutation(api.ratings.rate, { eventId: later, score: 8 }))).toBe("too_early");
    expect(await codeOf(client.mutation(api.ratings.rate, { eventId: jazz, score: 11 }))).toBe("invalid");
    await client.mutation(api.ratings.rate, { eventId: jazz, score: 6, note: "fine" });
    await client.mutation(api.ratings.rate, { eventId: talk, score: 8 });
    await client.mutation(api.ratings.rate, { eventId: jazz, score: 9, note: "  amazing  " });

    const mine = (await client.query(api.ratings.mine, {}))!;
    expect(mine.ratings.map((r) => [r.title, r.score, r.note])).toEqual([["Jazz Night", 9, "amazing"], ["AI Talk", 8, null]]);
    expect(mine.average).toBe(8.5);
    const panel = (await client.query(api.ratings.forEvent, { eventId: jazz }))!;
    expect(panel).toMatchObject({ canRate: true, mine: { score: 9, note: "amazing" } });
    expect((await client.query(api.ratings.forEvent, { eventId: later }))!.canRate).toBe(false);

    await client.mutation(api.ratings.remove, { eventId: talk });
    expect((await client.query(api.ratings.mine, {}))!.ratings).toHaveLength(1);
  });

  test("friends see every rating on your profile; non-friends see none", async () => {
    const { t, event, as, befriend } = await setup();
    const jazz = await event("Jazz Night", NOW - 5 * H);
    const talk = await event("AI Talk", NOW - 5 * H);
    const ada = await as("ada", "Ada Lovelace");
    const bob = await as("bob", "Bob Smith");
    const eve = await as("eve", "Eve Stranger");
    await befriend(ada.userId, bob.userId);

    await bob.client.mutation(api.ratings.rate, { eventId: jazz, score: 9, note: "go next time" });
    await bob.client.mutation(api.ratings.rate, { eventId: talk, score: 3 });
    await t.run((ctx) => ctx.db.patch(bob.userId, { major: "Physics", classYear: 2027, bio: "Concert regular" }));

    const panel = (await ada.client.query(api.ratings.forEvent, { eventId: jazz }))!;
    expect(panel.friends.map((f) => [f.firstName, f.score, f.note])).toEqual([["Bob", 9, "go next time"]]);
    expect(panel.friendsAverage).toBe(9);
    expect((await ada.client.query(api.ratings.forEvent, { eventId: talk }))!.friends.map((f) => f.score)).toEqual([3]);
    expect((await eve.client.query(api.ratings.forEvent, { eventId: jazz }))!.friends).toEqual([]);

    const feed = (await ada.client.query(api.ratings.friendsFeed, {}))!;
    expect(feed.map((f) => [f.firstName, f.title, f.score]).sort()).toEqual([["Bob", "AI Talk", 3], ["Bob", "Jazz Night", 9]]);
    const bobPage = (await ada.client.query(api.ratings.ofFriend, { userId: bob.userId }))!;
    expect(bobPage.ratings.map((r) => r.title)).toEqual(["Jazz Night", "AI Talk"]);
    expect(bobPage).toMatchObject({ name: "Bob Smith", profileLine: "Physics · Class of 2027", bio: "Concert regular", average: 6 });
    expect(await eve.client.query(api.ratings.ofFriend, { userId: bob.userId })).toBeNull();
  });

  test("events you went to wait in 'To rate' until rated", async () => {
    const { event, as } = await setup();
    const jazz = await event("Jazz Night", NOW - 5 * H);
    const old = await event("Old Fair", NOW - 30 * 24 * H);
    const { client } = await as("ada", "Ada Lovelace");
    await client.mutation(api.going.toggle, { eventId: jazz });
    await client.mutation(api.saves.toggle, { eventId: old });
    expect((await client.query(api.ratings.mine, {}))!.toRate.map((e) => e.title)).toEqual(["Jazz Night"]);
    await client.mutation(api.ratings.rate, { eventId: jazz, score: 7 });
    expect((await client.query(api.ratings.mine, {}))!.toRate).toEqual([]);
  });
});

describe("takes", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  test("students see counts from everyone who went, without names; not before the event", async () => {
    const { t, event, as } = await setup();
    const fair = await event("Career Fair", NOW - 5 * H);
    const later = await event("Tomorrow Talk", NOW + 20 * H);
    const ada = await as("ada", "Ada Lovelace");
    const bob = await as("bob", "Bob Smith");
    const eve = await as("eve", "Eve Stranger");

    expect(await codeOf(ada.client.mutation(api.ratings.setTakes, { eventId: later, takes: ["fun"] }))).toBe("too_early");
    await ada.client.mutation(api.ratings.setTakes, { eventId: fair, takes: ["career", "informative", "bogus"] });
    await bob.client.mutation(api.ratings.setTakes, { eventId: fair, takes: ["career"] });

    const seen = (await eve.client.query(api.ratings.forEvent, { eventId: fair }))!;
    expect(seen.takes).toEqual([
      { id: "career", label: "Useful for career", count: 2 },
      { id: "informative", label: "Informative", count: 1 },
    ]);
    expect(seen.takeCount).toBe(2);
    expect(JSON.stringify(seen)).not.toMatch(/Ada|Bob|ada|bob/);
    expect((await ada.client.query(api.ratings.forEvent, { eventId: fair }))!.myTakes).toEqual(["informative", "career"]);

    // Signed out (demo public reads): no takes.
    expect((await t.query(api.ratings.forEvent, { eventId: fair }))!.takes).toEqual([]);

    await ada.client.mutation(api.ratings.setTakes, { eventId: fair, takes: [] });
    expect((await eve.client.query(api.ratings.forEvent, { eventId: fair }))!.takeCount).toBe(1);
  });
});
