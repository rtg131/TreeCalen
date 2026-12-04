/**
 * What a student can say about themselves on the Me tab, and the rules each field follows.
 * Pure functions so the app (live form hints) and the server (users.updateProfile) share them.
 */

export const DEGREES = ["Undergraduate", "Coterm", "Master's", "PhD", "MBA", "JD", "MD", "Postdoc", "Other"] as const;
export type Degree = (typeof DEGREES)[number];

export const LIMITS = { name: 60, pronouns: 30, major: 80, minor: 80, residence: 60, bio: 280 } as const;

/** Fields a student edits. `null` clears a field; a missing key leaves it alone. */
export type ProfileInput = {
  name?: string | null;
  sunetId?: string | null;
  pronouns?: string | null;
  degree?: string | null;
  major?: string | null;
  minor?: string | null;
  classYear?: number | null;
  residence?: string | null;
  bio?: string | null;
};

export type ProfilePatch = {
  name?: string;
  sunetId?: string;
  pronouns?: string;
  degree?: Degree;
  major?: string;
  minor?: string;
  classYear?: number;
  residence?: string;
  bio?: string;
};

export type ProfileCheck = { ok: true; patch: ProfilePatch } | { ok: false; field: keyof ProfileInput; message: string };

/** A SUNet ID: 3 to 8 characters, lowercase letters and digits, starting with a letter. */
export const SUNET_PATTERN = /^[a-z][a-z0-9]{2,7}$/;

/** Class years a current student, coterm or grad student could have. */
export function classYearRange(now = new Date()) {
  const year = now.getFullYear();
  return { min: year - 1, max: year + 7 };
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Checks and tidies a profile edit. Text is trimmed with inner runs of whitespace collapsed
 * (the bio keeps its line breaks); an empty string clears the field, like `null`.
 */
export function checkProfile(input: ProfileInput, now = new Date()): ProfileCheck {
  const patch: ProfilePatch = {};
  const text = (field: keyof typeof LIMITS, label: string) => {
    const raw = input[field];
    if (raw === undefined) return true;
    const clean = raw === null ? "" : field === "bio" ? raw.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() : squash(raw);
    if (clean.length > LIMITS[field]) return { ok: false as const, field, message: `${label} can be at most ${LIMITS[field]} characters` };
    patch[field] = clean || undefined;
    return true;
  };
  for (const [field, label] of [
    ["name", "Name"],
    ["pronouns", "Pronouns"],
    ["major", "Major"],
    ["minor", "Minor"],
    ["residence", "Residence"],
    ["bio", "Bio"],
  ] as const) {
    const r = text(field, label);
    if (r !== true) return r;
  }

  if (input.sunetId !== undefined) {
    const id = (input.sunetId ?? "").trim().toLowerCase();
    if (!SUNET_PATTERN.test(id)) return { ok: false, field: "sunetId", message: "A SUNet ID is 3–8 lowercase letters and digits, starting with a letter" };
    patch.sunetId = id;
  }

  if (input.degree !== undefined) {
    const degree = input.degree === null ? "" : input.degree.trim();
    if (degree && !(DEGREES as readonly string[]).includes(degree)) return { ok: false, field: "degree", message: "Pick a program from the list" };
    patch.degree = (degree || undefined) as Degree | undefined;
  }

  if (input.classYear !== undefined) {
    if (input.classYear === null) patch.classYear = undefined;
    else {
      const { min, max } = classYearRange(now);
      if (!Number.isInteger(input.classYear) || input.classYear < min || input.classYear > max) {
        return { ok: false, field: "classYear", message: `Class year must be between ${min} and ${max}` };
      }
      patch.classYear = input.classYear;
    }
  }
  return { ok: true, patch };
}

/** One line under the name, e.g. "Computer Science · Class of 2028 · she/her". */
export function profileLine(p: { major?: string | null; degree?: string | null; classYear?: number | null; pronouns?: string | null }) {
  const program = p.degree && p.degree !== "Undergraduate" ? p.degree : null;
  const year = p.classYear ? `Class of ${p.classYear}` : null;
  return [p.major, program, year, p.pronouns].filter(Boolean).join(" · ");
}
