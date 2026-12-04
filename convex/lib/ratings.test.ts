import { describe, expect, it } from "vitest";
import { average, canRate, checkRating, scoreWord, shareText } from "./ratings";

const H = 3_600_000;
const NOW = Date.parse("2026-12-03T20:00:00Z");

describe("canRate", () => {
  it("opens once the event is over", () => {
    expect(canRate({ startTime: NOW + H }, NOW)).toBe(false);
    expect(canRate({ startTime: NOW - H, endTime: NOW + H }, NOW)).toBe(false);
    expect(canRate({ startTime: NOW - 3 * H, endTime: NOW - H }, NOW)).toBe(true);
    expect(canRate({ startTime: NOW - 3 * H }, NOW)).toBe(true); // default 2h length
  });
  it("opens long events (fairs, exhibitions) once they've started", () => {
    expect(canRate({ startTime: NOW - H, endTime: NOW + 8 * H }, NOW)).toBe(true);
  });
});

describe("checkRating", () => {
  it("takes whole numbers 1 to 10", () => {
    expect(checkRating(10, null)).toEqual({ ok: true, score: 10, note: undefined });
    for (const bad of [0, 11, 7.5, Number.NaN]) expect(checkRating(bad, null)).toMatchObject({ ok: false, field: "score" });
  });
  it("tidies the note and caps its length", () => {
    expect(checkRating(8, "  great   talk\n\n\n\nfree pizza ")).toEqual({ ok: true, score: 8, note: "great talk\n\nfree pizza" });
    expect(checkRating(8, "   ")).toEqual({ ok: true, score: 8, note: undefined });
    expect(checkRating(8, "x".repeat(281))).toMatchObject({ ok: false, field: "note" });
  });
});

describe("display helpers", () => {
  it("averages to one decimal", () => {
    expect(average([])).toBeNull();
    expect(average([7, 8, 8])).toBe(7.7);
  });
  it("words and share text", () => {
    expect([10, 7, 5, 3, 1].map(scoreWord)).toEqual(["Loved it", "Really good", "Fine", "Meh", "Skip it"]);
    expect(shareText([{ title: "Jazz Night", score: 9, note: "so good" }])).toBe('I gave Jazz Night a 9/10 on Canopy: "so good"');
    expect(shareText([{ title: "A", score: 9 }, { title: "B", score: 7 }])).toBe("My top Stanford events on Canopy:\n1. A (9/10)\n2. B (7/10)");
  });
});

describe("takes", async () => {
  const { normalizeTakes, toggleTake } = await import("./ratings");
  it("orders, dedupes and drops unknown takes", () => {
    expect(normalizeTakes(["fun", "informative", "fun", "boring"])).toEqual(["informative", "fun"]);
  });
  it("meh excludes the rest", () => {
    expect(toggleTake(["fun", "career"], "meh")).toEqual(["meh"]);
    expect(toggleTake(["meh"], "fun")).toEqual(["fun"]);
    expect(toggleTake(["fun"], "fun")).toEqual([]);
    expect(toggleTake(["fun"], "informative")).toEqual(["informative", "fun"]);
  });
});
