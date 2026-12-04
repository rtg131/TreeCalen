import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { checkCalendarEmail } from "./lib/calendarEmail";
import { INTEREST_IDS, isInterest } from "./lib/categories";
import { friendshipsOf } from "./lib/friends";
import { deleteCalendar } from "./myCalendars";
import { currentUser, requireUser } from "./lib/me";
import { checkProfile } from "./lib/profile";

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name ?? null,
      email: user.email,
      sunetId: user.sunetId,
      image: (user.photoId ? await ctx.storage.getUrl(user.photoId) : null) ?? user.image ?? null,
      hasPhoto: user.photoId !== undefined,
      interests: user.interests,
      onboarded: user.onboardedAt !== undefined,
      calendarEmail: user.calendarEmail ?? null,
      pronouns: user.pronouns ?? null,
      degree: user.degree ?? null,
      major: user.major ?? null,
      minor: user.minor ?? null,
      classYear: user.classYear ?? null,
      residence: user.residence ?? null,
      bio: user.bio ?? null,
      /** Demo accounts can change their SUNet ID; real ones come verified from Stanford Login. */
      isDemo: user.isDemo === true,
    };
  },
});

export const setInterests = mutation({
  args: { interests: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { interests }) => {
    const user = await requireUser(ctx);
    const clean = [...new Set(interests.filter(isInterest))].slice(0, INTEREST_IDS.length);
    await ctx.db.patch(user._id, { interests: clean, onboardedAt: user.onboardedAt ?? Date.now() });
    return null;
  },
});

const nullableText = v.optional(v.union(v.string(), v.null()));

/** Saves the Me-tab profile. Missing keys are left alone; null or "" clears a field. */
export const updateProfile = mutation({
  args: {
    name: nullableText,
    sunetId: nullableText,
    pronouns: nullableText,
    degree: nullableText,
    major: nullableText,
    minor: nullableText,
    classYear: v.optional(v.union(v.number(), v.null())),
    residence: nullableText,
    bio: nullableText,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const checked = checkProfile(args);
    if (!checked.ok) throw new ConvexError({ code: "invalid", field: checked.field, message: checked.message });
    const { sunetId, ...rest } = checked.patch;
    const patch: Record<string, unknown> = {};
    // Only keys the student sent are written; the rest of the profile stays as it is.
    for (const key of Object.keys(args) as (keyof typeof args)[]) if (key !== "sunetId" && args[key] !== undefined) patch[key] = rest[key as keyof typeof rest];
    if (args.sunetId !== undefined && sunetId !== user.sunetId) {
      if (!user.isDemo) throw new ConvexError({ code: "invalid", field: "sunetId", message: "Your SUNet ID comes from Stanford Login and can't be changed" });
      const taken = await ctx.db.query("users").withIndex("by_sunet", (q) => q.eq("sunetId", sunetId!)).first();
      if (taken && taken._id !== user._id) throw new ConvexError({ code: "invalid", field: "sunetId", message: "That SUNet ID is already in use" });
      patch.sunetId = sunetId;
    }
    await ctx.db.patch(user._id, patch);
    return null;
  },
});

/** Most bytes a profile photo can be. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** A one-time URL the app uploads a profile photo to; then it calls setPhoto with the storage ID. */
export const photoUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Sets (or removes, with null) the profile photo. The previous upload is deleted. */
export const setPhoto = mutation({
  args: { storageId: v.union(v.id("_storage"), v.null()) },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const user = await requireUser(ctx);
    if (storageId) {
      const file = await ctx.db.system.get(storageId);
      const bad = !file || !file.contentType?.startsWith("image/") || file.size > MAX_PHOTO_BYTES;
      if (bad) {
        if (file) await ctx.storage.delete(storageId);
        throw new ConvexError({ code: "invalid", field: "photo", message: "Pick an image under 5 MB" });
      }
    }
    if (user.photoId && user.photoId !== storageId) await ctx.storage.delete(user.photoId);
    await ctx.db.patch(user._id, { photoId: storageId ?? undefined });
    return null;
  },
});

/** Saves (or clears, with null) the personal Google account events get added to. */
export const setCalendarEmail = mutation({
  args: { email: v.union(v.string(), v.null()) },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { email }) => {
    const user = await requireUser(ctx);
    let clean: string | undefined;
    if (email !== null && email.trim() !== "") {
      const checked = checkCalendarEmail(email);
      if (!checked.ok) throw new ConvexError({ code: checked.code, message: checked.message });
      clean = checked.email;
    }
    await ctx.db.patch(user._id, { calendarEmail: clean });
    return clean ?? null;
  },
});

/** Removes the student and everything tied to them: saves, going, ratings, takes, friendships, corrections, activity days, their own calendars and forwarding address, sign-in sessions. */
export const deleteAccount = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const owned = await Promise.all([
      ctx.db.query("saves").withIndex("by_user", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("going").withIndex("by_user_event", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("ratings").withIndex("by_user", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("event_takes").withIndex("by_user_event", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("rate_limits").withIndex("by_user_kind", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("corrections").withIndex("by_user", (q) => q.eq("userId", user._id)).collect(),
      ctx.db.query("activity_days").withIndex("by_user", (q) => q.eq("userId", user._id)).collect(),
      friendshipsOf(ctx, user._id),
      ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", user._id)).collect(),
    ]);
    for (const rows of owned) for (const row of rows) await ctx.db.delete(row._id);
    const calendars = await ctx.db.query("my_calendars").withIndex("by_user", (q) => q.eq("userId", user._id)).collect();
    for (const cal of calendars) await deleteCalendar(ctx, cal._id);
    const sessions = await ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", user._id)).collect();
    for (const session of sessions) {
      const tokens = await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", session._id)).collect();
      for (const token of tokens) await ctx.db.delete(token._id);
      await ctx.db.delete(session._id);
    }
    if (user.photoId) await ctx.storage.delete(user.photoId);
    await ctx.db.delete(user._id);
    return null;
  },
});
