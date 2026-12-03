import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** The signed-in Stanford student, or null when signed out. */
export async function currentUser(ctx: QueryCtx): Promise<Doc<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  return userId ? ctx.db.get(userId) : null;
}

/**
 * Demo deployments set DEMO_PUBLIC_READS=1 so public event reads (calendar, feed, map, Explore,
 * event detail) answer signed out, for the app's auth shell (EXPO_PUBLIC_AUTH_SHELL). Unset everywhere else.
 */
export const demoPublicReads = () => process.env.DEMO_PUBLIC_READS === "1";

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await currentUser(ctx);
  if (!user) throw new ConvexError({ code: "signed_out", message: "Sign in with your Stanford account first" });
  return user;
}

const DAY = 86_400_000;

/** Sliding-window limiter. Throws rate_limited once `max` hits land within `windowMs`. */
export async function hitRateLimit(ctx: MutationCtx, userId: Id<"users">, kind: string, max: number, windowMs = DAY, message?: string) {
  const now = Date.now();
  const row = await ctx.db
    .query("rate_limits")
    .withIndex("by_user_kind", (q) => q.eq("userId", userId).eq("kind", kind))
    .unique();
  const hits = (row?.hits ?? []).filter((t) => t > now - windowMs);
  if (hits.length >= max) throw new ConvexError({ code: "rate_limited", message: message ?? "Slow down and try again later" });
  hits.push(now);
  if (row) await ctx.db.patch(row._id, { hits });
  else await ctx.db.insert("rate_limits", { userId, kind, hits });
}
