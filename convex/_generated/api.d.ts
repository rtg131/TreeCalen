/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adapters_cardinalengage from "../adapters/cardinalengage.js";
import type * as adapters_eventbriteSearch from "../adapters/eventbriteSearch.js";
import type * as adapters_gostanford from "../adapters/gostanford.js";
import type * as adapters_grove from "../adapters/grove.js";
import type * as adapters_ical from "../adapters/ical.js";
import type * as adapters_index from "../adapters/index.js";
import type * as adapters_jsonld from "../adapters/jsonld.js";
import type * as adapters_llm_adapter from "../adapters/llm/adapter.js";
import type * as adapters_llm_client from "../adapters/llm/client.js";
import type * as adapters_llm_email from "../adapters/llm/email.js";
import type * as adapters_llm_extract from "../adapters/llm/extract.js";
import type * as adapters_llm_prompt from "../adapters/llm/prompt.js";
import type * as adapters_llm_strip from "../adapters/llm/strip.js";
import type * as adapters_llm_time from "../adapters/llm/time.js";
import type * as adapters_llm_validate from "../adapters/llm/validate.js";
import type * as adapters_localist from "../adapters/localist.js";
import type * as adapters_lumaDiscover from "../adapters/lumaDiscover.js";
import type * as adapters_stanfordSiteFeeds from "../adapters/stanfordSiteFeeds.js";
import type * as adapters_stanfordSites from "../adapters/stanfordSites.js";
import type * as ask from "../ask.js";
import type * as auth from "../auth.js";
import type * as corrections from "../corrections.js";
import type * as coverage from "../coverage.js";
import type * as crons from "../crons.js";
import type * as demo from "../demo.js";
import type * as events from "../events.js";
import type * as explore from "../explore.js";
import type * as friends from "../friends.js";
import type * as going from "../going.js";
import type * as http from "../http.js";
import type * as inbound from "../inbound.js";
import type * as ingest from "../ingest.js";
import type * as lib_adapter from "../lib/adapter.js";
import type * as lib_ask from "../lib/ask.js";
import type * as lib_calendarEmail from "../lib/calendarEmail.js";
import type * as lib_calendars from "../lib/calendars.js";
import type * as lib_categories from "../lib/categories.js";
import type * as lib_discover from "../lib/discover.js";
import type * as lib_fingerprint from "../lib/fingerprint.js";
import type * as lib_friends from "../lib/friends.js";
import type * as lib_geo from "../lib/geo.js";
import type * as lib_http from "../lib/http.js";
import type * as lib_inboundEmail from "../lib/inboundEmail.js";
import type * as lib_me from "../lib/me.js";
import type * as lib_media from "../lib/media.js";
import type * as lib_modelTagger from "../lib/modelTagger.js";
import type * as lib_places from "../lib/places.js";
import type * as lib_profile from "../lib/profile.js";
import type * as lib_ratings from "../lib/ratings.js";
import type * as lib_rawEvent from "../lib/rawEvent.js";
import type * as lib_robots from "../lib/robots.js";
import type * as lib_stanford from "../lib/stanford.js";
import type * as lib_stanfordVenues from "../lib/stanfordVenues.js";
import type * as lib_store from "../lib/store.js";
import type * as lib_subscribeUrl from "../lib/subscribeUrl.js";
import type * as lib_tagger from "../lib/tagger.js";
import type * as lib_time from "../lib/time.js";
import type * as lib_when from "../lib/when.js";
import type * as map from "../map.js";
import type * as myCalendars from "../myCalendars.js";
import type * as normalize_dedupe from "../normalize/dedupe.js";
import type * as normalize_index from "../normalize/index.js";
import type * as ratings from "../ratings.js";
import type * as saves from "../saves.js";
import type * as seed from "../seed.js";
import type * as sources from "../sources.js";
import type * as stats from "../stats.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "adapters/cardinalengage": typeof adapters_cardinalengage;
  "adapters/eventbriteSearch": typeof adapters_eventbriteSearch;
  "adapters/gostanford": typeof adapters_gostanford;
  "adapters/grove": typeof adapters_grove;
  "adapters/ical": typeof adapters_ical;
  "adapters/index": typeof adapters_index;
  "adapters/jsonld": typeof adapters_jsonld;
  "adapters/llm/adapter": typeof adapters_llm_adapter;
  "adapters/llm/client": typeof adapters_llm_client;
  "adapters/llm/email": typeof adapters_llm_email;
  "adapters/llm/extract": typeof adapters_llm_extract;
  "adapters/llm/prompt": typeof adapters_llm_prompt;
  "adapters/llm/strip": typeof adapters_llm_strip;
  "adapters/llm/time": typeof adapters_llm_time;
  "adapters/llm/validate": typeof adapters_llm_validate;
  "adapters/localist": typeof adapters_localist;
  "adapters/lumaDiscover": typeof adapters_lumaDiscover;
  "adapters/stanfordSiteFeeds": typeof adapters_stanfordSiteFeeds;
  "adapters/stanfordSites": typeof adapters_stanfordSites;
  ask: typeof ask;
  auth: typeof auth;
  corrections: typeof corrections;
  coverage: typeof coverage;
  crons: typeof crons;
  demo: typeof demo;
  events: typeof events;
  explore: typeof explore;
  friends: typeof friends;
  going: typeof going;
  http: typeof http;
  inbound: typeof inbound;
  ingest: typeof ingest;
  "lib/adapter": typeof lib_adapter;
  "lib/ask": typeof lib_ask;
  "lib/calendarEmail": typeof lib_calendarEmail;
  "lib/calendars": typeof lib_calendars;
  "lib/categories": typeof lib_categories;
  "lib/discover": typeof lib_discover;
  "lib/fingerprint": typeof lib_fingerprint;
  "lib/friends": typeof lib_friends;
  "lib/geo": typeof lib_geo;
  "lib/http": typeof lib_http;
  "lib/inboundEmail": typeof lib_inboundEmail;
  "lib/me": typeof lib_me;
  "lib/media": typeof lib_media;
  "lib/modelTagger": typeof lib_modelTagger;
  "lib/places": typeof lib_places;
  "lib/profile": typeof lib_profile;
  "lib/ratings": typeof lib_ratings;
  "lib/rawEvent": typeof lib_rawEvent;
  "lib/robots": typeof lib_robots;
  "lib/stanford": typeof lib_stanford;
  "lib/stanfordVenues": typeof lib_stanfordVenues;
  "lib/store": typeof lib_store;
  "lib/subscribeUrl": typeof lib_subscribeUrl;
  "lib/tagger": typeof lib_tagger;
  "lib/time": typeof lib_time;
  "lib/when": typeof lib_when;
  map: typeof map;
  myCalendars: typeof myCalendars;
  "normalize/dedupe": typeof normalize_dedupe;
  "normalize/index": typeof normalize_index;
  ratings: typeof ratings;
  saves: typeof saves;
  seed: typeof seed;
  sources: typeof sources;
  stats: typeof stats;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
