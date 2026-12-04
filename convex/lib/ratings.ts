/**
 * Post-event ratings: a whole number from 1 to 10, an optional short note, and who sees it.
 * Pure rules shared by the server (convex/ratings.ts) and the app (live form state, share text).
 */
import { endOf } from "./when";

export const MIN_SCORE = 1;
export const MAX_SCORE = 10;
export const NOTE_LIMIT = 280;
export const VISIBILITIES = ["friends", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

const HOUR = 3_600_000;
/** An event this long (exhibitions, all-day fairs) can be rated once it has started. */
const LONG_EVENT = 6 * HOUR;

type Timed = { startTime: number; endTime?: number; allDay?: boolean };

/** Ratings are for events you've been to: open once the event is over (or underway, for long ones). */
export function canRate(event: Timed, now: number): boolean {
  if (now < event.startTime) return false;
  return endOf(event) <= now || endOf(event) - event.startTime >= LONG_EVENT;
}

export type RatingCheck = { ok: true; score: number; note?: string } | { ok: false; field: "score" | "note"; message: string };

export function checkRating(score: number, note: string | null | undefined): RatingCheck {
  if (!Number.isInteger(score) || score < MIN_SCORE || score > MAX_SCORE) return { ok: false, field: "score", message: `Pick a score from ${MIN_SCORE} to ${MAX_SCORE}` };
  const clean = (note ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length > NOTE_LIMIT) return { ok: false, field: "note", message: `Keep the note under ${NOTE_LIMIT} characters` };
  return { ok: true, score, note: clean || undefined };
}

/** Mean of the scores to one decimal, or null with none. */
export function average(scores: number[]): number | null {
  if (!scores.length) return null;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}

/** A word for the score, shown next to the number. */
export function scoreWord(score: number): string {
  if (score >= 9) return "Loved it";
  if (score >= 7) return "Really good";
  if (score >= 5) return "Fine";
  if (score >= 3) return "Meh";
  return "Skip it";
}

/** Text for the share sheet: one rating, or a ranked list. */
export function shareText(items: { title: string; score: number; note?: string | null }[], who?: string): string {
  if (items.length === 1) {
    const [r] = items;
    return `I gave ${r.title} a ${r.score}/10 on Canopy${r.note ? `: "${r.note}"` : "."}`;
  }
  const lines = items.map((r, i) => `${i + 1}. ${r.title} (${r.score}/10)`);
  return [`${who ? `${who}'s` : "My"} top Stanford events on Canopy:`, ...lines].join("\n");
}

/**
 * How students who went would describe an event. Shown to signed-in students as counts, never
 * with names. "meh" can't be picked together with the others.
 */
export const TAKES = [
  { id: "informative", label: "Informative" },
  { id: "career", label: "Useful for career" },
  { id: "fun", label: "Fun" },
  { id: "meh", label: "Meh" },
] as const;
export type Take = (typeof TAKES)[number]["id"];
const TAKE_IDS: readonly string[] = TAKES.map((t) => t.id);

/** Keeps known takes in TAKES order, drops repeats; "meh" alone wins over the rest only if it was picked last. */
export function normalizeTakes(takes: string[]): Take[] {
  const known = takes.filter((t) => TAKE_IDS.includes(t));
  if (known.includes("meh") && known[known.length - 1] === "meh") return ["meh"];
  return TAKE_IDS.filter((id) => id !== "meh" && known.includes(id)) as Take[];
}

/** Picking a take: "meh" clears the others, any other take clears "meh". */
export function toggleTake(current: Take[], take: Take): Take[] {
  if (current.includes(take)) return current.filter((t) => t !== take);
  return normalizeTakes([...current.filter((t) => (take === "meh" ? false : t !== "meh")), take]);
}
