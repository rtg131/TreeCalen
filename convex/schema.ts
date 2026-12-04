import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { CATEGORY_IDS } from "./lib/categories";
import { rawEvent } from "./lib/rawEvent";

export const category = v.union(...CATEGORY_IDS.map((id) => v.literal(id)));

export const eventFields = {
  title: v.string(),
  description: v.string(),
  startTime: v.number(),
  endTime: v.optional(v.number()),
  allDay: v.optional(v.boolean()),
  timezone: v.string(),
  venue: v.optional(v.string()),
  address: v.optional(v.string()),
  lat: v.optional(v.number()),
  lng: v.optional(v.number()),
  isOnline: v.boolean(),
  url: v.string(),
  imageUrl: v.optional(v.string()),
  source: v.string(),
  sourceId: v.string(),
  organizer: v.optional(v.string()),
  category,
  /** Interest ids (see lib/categories.ts INTERESTS). */
  tags: v.array(v.string()),
  freeFood: v.boolean(),
  /** Listed for students specifically, rather than only faculty, staff, or the public. */
  forStudents: v.boolean(),
};

export const CORRECTION_KINDS = ["time", "place", "tags", "cancelled", "not_stanford", "other"] as const;
export const correctionKind = v.union(...CORRECTION_KINDS.map((k) => v.literal(k)));

export const normalizedEvent = v.object(eventFields);

export const eventSource = v.object({ url: v.string(), source: v.string(), sourceId: v.string() });

const { users: _authUsers, ...authOnlyTables } = authTables;

export default defineSchema({
  feeds: defineTable({
    source: v.string(),
    name: v.string(),
    url: v.string(),
    enabled: v.boolean(),
    intervalMinutes: v.number(),
    tier: v.optional(v.string()),
    lastFetchedAt: v.optional(v.number()),
    nextFetchAt: v.optional(v.number()),
    lastStatus: v.optional(v.union(v.literal("ok"), v.literal("error"))),
    /** Set on feeds found by following links (a Stanford club's Luma calendar, a linked Partiful page). */
    discoveredFrom: v.optional(v.string()),
    /** Hash of the last page sent to the model extractor; an unchanged page skips the model call. */
    contentHash: v.optional(v.string()),
  })
    .index("by_url", ["url"])
    .index("by_source", ["source"])
    .index("by_enabled_nextFetchAt", ["enabled", "nextFetchAt"]),

  fetch_log: defineTable({
    feedId: v.id("feeds"),
    startedAt: v.number(),
    finishedAt: v.number(),
    durationMs: v.number(),
    status: v.union(v.literal("ok"), v.literal("error"), v.literal("skipped_robots")),
    rawCount: v.number(),
    insertedCount: v.number(),
    error: v.optional(v.string()),
  }).index("by_feed", ["feedId", "startedAt"]),

  robots_cache: defineTable({
    domain: v.string(),
    body: v.string(),
    fetchedAt: v.number(),
    expiresAt: v.number(),
  }).index("by_domain", ["domain"]),

  domain_rate: defineTable({
    domain: v.string(),
    nextAllowedAt: v.number(),
  }).index("by_domain", ["domain"]),

  raw_listings: defineTable({
    feedId: v.optional(v.id("feeds")),
    source: v.string(),
    sourceId: v.string(),
    raw: rawEvent,
    fetchedAt: v.number(),
    missingSince: v.optional(v.number()),
    /** fingerprint() of `raw`; an unchanged listing skips normalizing and model tagging. */
    contentHash: v.optional(v.string()),
  })
    .index("by_source_sourceId", ["source", "sourceId"])
    .index("by_feed_missing_fetchedAt", ["feedId", "missingSince", "fetchedAt"]),

  events: defineTable({
    ...eventFields,
    /** title + organizer + venue + description start, for the search index. */
    searchText: v.string(),
    rawListingId: v.optional(v.id("raw_listings")),
    lastSeenAt: v.number(),
    dedupeKey: v.optional(v.string()),
    sources: v.optional(v.array(eventSource)),
    hiddenAt: v.optional(v.number()),
  })
    .index("by_start", ["startTime"])
    .index("by_dedupeKey", ["dedupeKey"])
    .index("by_source_sourceId", ["source", "sourceId"])
    .searchIndex("search_text", { searchField: "searchText", filterFields: ["category", "freeFood"] }),

  /** One row per signed-in Stanford student. Created by auth.ts on first Google sign-in. */
  users: defineTable({
    email: v.string(),
    sunetId: v.string(),
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    interests: v.array(v.string()),
    onboardedAt: v.optional(v.number()),
    /**
     * Personal Google account for "Add to calendar". Stanford student accounts have Google
     * Calendar turned off. Only ever returned to the student themselves (users.me).
     */
    calendarEmail: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    /** Profile the student fills in on the Me tab (rules in lib/profile.ts). */
    pronouns: v.optional(v.string()),
    degree: v.optional(v.string()),
    major: v.optional(v.string()),
    minor: v.optional(v.string()),
    classYear: v.optional(v.number()),
    residence: v.optional(v.string()),
    bio: v.optional(v.string()),
    /** Uploaded profile photo; shown instead of the Google picture in `image`. */
    photoId: v.optional(v.id("_storage")),
    /** A demo account from the Anonymous provider (DEMO_SIGN_IN=1 deployments only); its SUNet ID is editable. */
    isDemo: v.optional(v.boolean()),
  })
    .index("email", ["email"])
    .index("by_sunet", ["sunetId"]),

  /** A student's 1–10 rating of an event they went to (rules in lib/ratings.ts). One per student per event. */
  ratings: defineTable({
    userId: v.id("users"),
    eventId: v.id("events"),
    score: v.number(),
    note: v.optional(v.string()),
    /** No longer used: every rating shows on the student's profile to their friends. Kept for older rows. */
    visibility: v.optional(v.union(v.literal("friends"), v.literal("private"))),
    ratedAt: v.number(),
  })
    .index("by_user", ["userId", "ratedAt"])
    .index("by_user_score", ["userId", "score"])
    .index("by_user_event", ["userId", "eventId"])
    .index("by_event", ["eventId"]),

  /**
   * How a student who went describes an event ("informative", "career", "fun", "meh"; see
   * lib/ratings.ts TAKES). Other signed-in students see the counts only, never who picked what.
   */
  event_takes: defineTable({
    userId: v.id("users"),
    eventId: v.id("events"),
    takes: v.array(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user_event", ["userId", "eventId"])
    .index("by_event", ["eventId"]),

  saves: defineTable({
    userId: v.id("users"),
    eventId: v.id("events"),
    savedAt: v.number(),
    /** When the student last sent it to their own calendar (Add to calendar or Export). */
    addedToCalendarAt: v.optional(v.number()),
  })
    .index("by_user", ["userId", "savedAt"])
    .index("by_user_event", ["userId", "eventId"])
    .index("by_event", ["eventId"]),

  going: defineTable({
    userId: v.id("users"),
    eventId: v.id("events"),
    createdAt: v.number(),
  })
    .index("by_user_event", ["userId", "eventId"])
    .index("by_event", ["eventId", "userId"]),

  friendships: defineTable({
    requesterId: v.id("users"),
    addresseeId: v.id("users"),
    status: v.union(v.literal("pending"), v.literal("accepted")),
    createdAt: v.number(),
    respondedAt: v.optional(v.number()),
  })
    .index("by_pair", ["requesterId", "addresseeId"])
    .index("by_addressee", ["addresseeId", "requesterId"]),

  /**
   * A student's own calendar, subscribed by its ICS link (Outlook, Google, Canvas, iCloud...).
   * Only ever visible to that student. `url` works like a password for the calendar, so it is
   * never sent back to the app; the app only sees `host`.
   */
  my_calendars: defineTable({
    userId: v.id("users"),
    name: v.string(),
    url: v.string(),
    host: v.string(),
    kind: v.union(v.literal("outlook"), v.literal("google"), v.literal("canvas"), v.literal("apple"), v.literal("other"), v.literal("email")),
    /**
     * kind "email": the local part of the student's private forwarding address. `url` is then
     * `mailto:<address>` and `host` the address itself. Events arrive by email, never by fetching.
     */
    inboxToken: v.optional(v.string()),
    createdAt: v.number(),
    lastFetchedAt: v.optional(v.number()),
    nextFetchAt: v.number(),
    lastError: v.optional(v.string()),
    eventCount: v.optional(v.number()),
  })
    .index("by_user", ["userId", "createdAt"])
    .index("by_nextFetchAt", ["nextFetchAt"])
    .index("by_inboxToken", ["inboxToken"]),

  /** Events read from a my_calendars feed. Replaced on every sync; never shown to anyone else. */
  my_events: defineTable({
    userId: v.id("users"),
    calendarId: v.id("my_calendars"),
    /** UID (plus recurrence instant for repeats) from the feed. */
    uid: v.string(),
    title: v.string(),
    startTime: v.number(),
    endTime: v.number(),
    allDay: v.boolean(),
    timezone: v.string(),
    location: v.optional(v.string()),
    isOnline: v.boolean(),
    description: v.optional(v.string()),
    url: v.optional(v.string()),
  })
    .index("by_calendar", ["calendarId", "uid"])
    .index("by_user_start", ["userId", "startTime"]),

  /** A student's report that an event's details are wrong. Reviewed by hand in the Convex dashboard. */
  corrections: defineTable({
    eventId: v.id("events"),
    userId: v.id("users"),
    kinds: v.array(correctionKind),
    /** Theme ids (lib/calendars.ts) the student thinks fit, when "kinds" includes "tags". */
    themes: v.optional(v.array(v.string())),
    note: v.optional(v.string()),
    status: v.union(v.literal("open"), v.literal("applied"), v.literal("dismissed")),
    createdAt: v.number(),
  })
    .index("by_event", ["eventId", "createdAt"])
    .index("by_status", ["status", "createdAt"])
    .index("by_user", ["userId"]),

  /**
   * One row per student per day they opened the app, for usage numbers (daily/weekly/monthly
   * active). Nothing about what they looked at. Deleted with the account.
   */
  activity_days: defineTable({
    userId: v.id("users"),
    /** YYYY-MM-DD, Pacific. */
    day: v.string(),
  })
    .index("by_day", ["day", "userId"])
    .index("by_user", ["userId", "day"]),

  /** Sliding-window counters (friend requests, model calls) keyed by user + kind. */
  rate_limits: defineTable({
    userId: v.id("users"),
    kind: v.string(),
    hits: v.array(v.number()),
  }).index("by_user_kind", ["userId", "kind"]),

  ...authOnlyTables,
});
