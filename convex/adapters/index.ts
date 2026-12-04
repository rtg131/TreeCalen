import type { Adapter } from "../lib/adapter";
import { RSS_URL, cardinalEngageAdapter } from "./cardinalengage";
import { SEARCH_URL, eventbriteSearchAdapter } from "./eventbriteSearch";
import { SCHEDULE_URL, goStanfordAdapter } from "./gostanford";
import { LISTING_URL as GROVE_URL, groveAdapter } from "./grove";
import { icalAdapter } from "./ical";
import { jsonldAdapter } from "./jsonld";
import { llmExtractAdapter } from "./llm/adapter";
import { localistAdapter } from "./localist";
import { DISCOVER_URL, lumaDiscoverAdapter } from "./lumaDiscover";
import { STANFORD_SITE_FEEDS, stanfordSitesAdapter } from "./stanfordSites";

export const ADAPTERS: Record<string, Adapter> = {
  [localistAdapter.source]: localistAdapter,
  [icalAdapter.source]: icalAdapter,
  [jsonldAdapter.source]: jsonldAdapter,
  [llmExtractAdapter.source]: llmExtractAdapter,
  [cardinalEngageAdapter.source]: cardinalEngageAdapter,
  [lumaDiscoverAdapter.source]: lumaDiscoverAdapter,
  [goStanfordAdapter.source]: goStanfordAdapter,
  [eventbriteSearchAdapter.source]: eventbriteSearchAdapter,
  [groveAdapter.source]: groveAdapter,
  [stanfordSitesAdapter.source]: stanfordSitesAdapter,
};

/** A feed whose `source` is a label (e.g. "luma-startx") picks its parser by tier. */
export const TIER_ADAPTERS: Record<string, Adapter> = {
  localist: localistAdapter,
  ical: icalAdapter,
  "JSON-LD": jsonldAdapter,
  extraction: llmExtractAdapter,
  "stanford-sites": stanfordSitesAdapter,
};

export function resolveAdapter(feed: { source: string; tier?: string }): Adapter | undefined {
  return ADAPTERS[feed.source] ?? (feed.tier ? TIER_ADAPTERS[feed.tier] : undefined);
}

/**
 * Public Stanford sources only: no SUNet login, no attendee data, robots.txt checked on every fetch.
 * Skipped on purpose: Stanford Live (robots.txt disallows all), Stanford Law events (/events/
 * disallowed), Stanford Libraries (/calendar/ disallowed), the logged-in parts of CardinalEngage.
 * Cantor, CS, and most departments list on events.stanford.edu, so Localist already covers them.
 *
 * More feeds get added at run time (see lib/discover.ts): Luma calendars of Stanford clubs, and
 * Partiful / Luma / Eventbrite event pages linked from a Stanford listing.
 */
export const DEFAULT_FEEDS: { source: string; name: string; url: string; intervalMinutes: number; enabled?: boolean; tier?: string }[] = [
  {
    source: "localist",
    name: "Stanford Events (events.stanford.edu)",
    url: "https://events.stanford.edu/api/2/events?days=100&pp=100",
    intervalMinutes: 120,
    tier: "localist",
  },
  {
    source: "luma-startx",
    name: "StartX (Luma)",
    url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-6Us0Fb1Cvz3T2YV",
    intervalMinutes: 360,
    tier: "ical",
  },
  {
    source: "luma-bases",
    name: "BASES (Luma)",
    url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-my6RoKBxUMrkaoV",
    intervalMinutes: 360,
    tier: "ical",
  },
  { source: "cardinalengage", name: "CardinalEngage student orgs (public RSS)", url: RSS_URL, intervalMinutes: 120 },
  { source: "grove", name: "Grove student-group calendar", url: GROVE_URL, intervalMinutes: 180 },
  { source: "luma-discover", name: "Luma events on campus", url: DISCOVER_URL, intervalMinutes: 360 },
  { source: "gostanford", name: "Stanford Athletics home games", url: SCHEDULE_URL, intervalMinutes: 720 },
  { source: "eventbrite", name: "Eventbrite events at Stanford", url: SEARCH_URL, intervalMinutes: 720 },
  // No feed or structured data on these; the model reads the listing page (only when it changes).
  { source: "gsb-events", name: "Stanford GSB events", url: "https://www.gsb.stanford.edu/events", intervalMinutes: 720, tier: "extraction" },
  { source: "hai-events", name: "Stanford HAI events", url: "https://hai.stanford.edu/events", intervalMinutes: 720, tier: "extraction" },
  { source: "fsi-events", name: "Stanford FSI events", url: "https://fsi.stanford.edu/events", intervalMinutes: 720, tier: "extraction" },
  // Department, center and program sites with their own event lists, found by scripts/discover-stanford-events.mts.
  ...STANFORD_SITE_FEEDS.map((f) => ({
    source: `site:${new URL(f.url).host}`,
    name: `${f.name} (events)`,
    url: f.url,
    intervalMinutes: 720,
    tier: f.tier,
  })),
  // Added by hand (checked 2026-12-03: robots.txt allows them, not on Localist). The H&S sites use
  // "hb-card" teasers, which stanford-sites reads without a model.
  ...[
    { name: "Mathematics seminars", url: "https://mathematics.stanford.edu/events/upcoming-events" },
    { name: "Statistics seminars", url: "https://statistics.stanford.edu/seminars-events/all-upcoming-events" },
    { name: "Chemistry", url: "https://chemistry.stanford.edu/events/upcoming-events" },
    { name: "Philosophy", url: "https://philosophy.stanford.edu/events/upcoming-events" },
    { name: "History & Philosophy of Science colloquia", url: "https://hps.stanford.edu/colloquia/colloquia-2026-27" },
    { name: "Anthropology colloquium", url: "https://anthropology.stanford.edu/events/colloquium" },
    { name: "Stanford Redwood City", url: "https://redwoodcity.stanford.edu/events" },
    { name: "SystemX Alliance", url: "https://systemx.stanford.edu/events" },
  ].map((f) => ({ source: `site:${new URL(f.url).host}`, name: `${f.name} (events)`, url: f.url, intervalMinutes: 720, tier: "stanford-sites" })),
  // Public iCal feeds of Stanford groups (WordPress events-calendar and club Luma calendars). The
  // Founders' Club calendar isn't listed: Luma discovery (lib/discover.ts) already subscribes to it.
  { source: "site:srp.med.stanford.edu", name: "Stanford Medicine at Research Park (events)", url: "https://srp.med.stanford.edu/events/?ical=1", intervalMinutes: 720, tier: "ical" },
  { source: "luma-blockchain-club", name: "Stanford Blockchain Club (Luma)", url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-8cG76po3kxyjrJP", intervalMinutes: 360, tier: "ical" },
  { source: "luma-ases", name: "ASES Stanford (Luma)", url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-j6ULzOr7M54L7Yd", intervalMinutes: 360, tier: "ical" },
  { source: "luma-ai-club", name: "Stanford AI Club (Luma)", url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-3fJaRNpMdcI1XRH", intervalMinutes: 360, tier: "ical" },
];
