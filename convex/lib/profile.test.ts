import { describe, expect, it } from "vitest";
import { checkProfile, classYearRange, profileLine } from "./profile";

const NOW = new Date("2026-12-03T12:00:00Z");

describe("checkProfile", () => {
  it("trims text, collapses spaces and clears empty fields", () => {
    const r = checkProfile({ name: "  Ada   Lovelace ", major: "Computer  Science", minor: "", pronouns: null }, NOW);
    expect(r).toEqual({ ok: true, patch: { name: "Ada Lovelace", major: "Computer Science", minor: undefined, pronouns: undefined } });
  });

  it("keeps line breaks in the bio but caps blank lines", () => {
    const r = checkProfile({ bio: "Line one\n\n\n\nLine  two  " }, NOW);
    expect(r).toEqual({ ok: true, patch: { bio: "Line one\n\nLine two" } });
  });

  it("rejects text over its limit", () => {
    const r = checkProfile({ pronouns: "x".repeat(31) }, NOW);
    expect(r).toMatchObject({ ok: false, field: "pronouns" });
  });

  it("checks SUNet IDs and lowercases them", () => {
    expect(checkProfile({ sunetId: " AdaL " }, NOW)).toEqual({ ok: true, patch: { sunetId: "adal" } });
    for (const bad of ["ab", "1abc", "toolongid", "ada.l", ""]) expect(checkProfile({ sunetId: bad }, NOW)).toMatchObject({ ok: false, field: "sunetId" });
  });

  it("accepts only listed programs", () => {
    expect(checkProfile({ degree: "Coterm" }, NOW)).toEqual({ ok: true, patch: { degree: "Coterm" } });
    expect(checkProfile({ degree: "Wizard" }, NOW)).toMatchObject({ ok: false, field: "degree" });
    expect(checkProfile({ degree: null }, NOW)).toEqual({ ok: true, patch: { degree: undefined } });
  });

  it("keeps class years to a plausible range", () => {
    const { min, max } = classYearRange(NOW);
    expect([min, max]).toEqual([2025, 2033]);
    expect(checkProfile({ classYear: 2028 }, NOW)).toEqual({ ok: true, patch: { classYear: 2028 } });
    expect(checkProfile({ classYear: 1999 }, NOW)).toMatchObject({ ok: false, field: "classYear" });
    expect(checkProfile({ classYear: 2028.5 }, NOW)).toMatchObject({ ok: false, field: "classYear" });
    expect(checkProfile({ classYear: null }, NOW)).toEqual({ ok: true, patch: { classYear: undefined } });
  });
});

describe("profileLine", () => {
  it("joins what's filled in and leaves out Undergraduate", () => {
    expect(profileLine({ major: "Symbolic Systems", degree: "Undergraduate", classYear: 2028, pronouns: "she/her" })).toBe("Symbolic Systems · Class of 2028 · she/her");
    expect(profileLine({ major: "Electrical Engineering", degree: "PhD" })).toBe("Electrical Engineering · PhD");
    expect(profileLine({})).toBe("");
  });
});
