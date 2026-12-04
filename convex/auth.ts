import Google from "@auth/core/providers/google";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { convexAuth } from "@convex-dev/auth/server";
import type { MutationCtx } from "./_generated/server";
import { connectDemoUser, ensureDemoSocial } from "./demo";
import { NotStanfordError, stanfordEmail, stanfordProfile, sunetIdOf, type GoogleProfile } from "./lib/stanford";

/**
 * Stanford-only sign-in.
 *
 * Students tap "Sign in with Stanford", which opens Google sign-in limited to the stanford.edu
 * domain. Google hands stanford.edu accounts to Stanford Login (SUNet ID + password + Duo), then
 * returns an ID token. We accept it only when Google marks it as hd=stanford.edu with a verified
 * @stanford.edu address, so personal Gmail and alumni addresses are rejected on the server, not
 * just hidden in the UI.
 *
 * Env (set with `npx convex env set`): AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, SITE_URL, JWT keys from
 * `npx @convex-dev/auth`. APP_REDIRECT_SCHEMES lists extra redirect prefixes for native builds.
 *
 * Demo deployments only: DEMO_SIGN_IN=1 turns on the Anonymous provider, which the app's auth shell
 * (EXPO_PUBLIC_AUTH_SHELL) uses to give each demo device its own account. Unset, it refuses.
 */
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Google({
      authorization: { params: { hd: "stanford.edu", prompt: "select_account", scope: "openid email profile" } },
      profile: (profile: GoogleProfile) => stanfordProfile(profile),
    }),
    Anonymous({
      profile: () => {
        if (!demoSignIn()) throw new Error("Demo sign-in is off on this deployment");
        return { isAnonymous: true };
      },
    }),
  ],
  callbacks: {
    async redirect({ redirectTo }) {
      return allowedRedirect(redirectTo, process.env.SITE_URL, process.env.APP_REDIRECT_SCHEMES);
    },
    async createOrUpdateUser(genericCtx, { existingUserId, profile, provider }) {
      const ctx = genericCtx as unknown as MutationCtx;
      if (provider.id === "anonymous") {
        if (!demoSignIn()) throw new Error("Demo sign-in is off on this deployment");
        if (existingUserId) return existingUserId;
        const id = `demo${crypto.randomUUID().replace(/-/g, "").slice(0, 4)}`;
        const userId = await ctx.db.insert("users", { email: `${id}@demo.invalid`, sunetId: id, interests: [], isDemo: true });
        // A new demo account starts with made-up friends, their ratings, and two past events to rate.
        await connectDemoUser(ctx, userId, await ensureDemoSocial(ctx, Date.now()));
        return userId;
      }
      const email = stanfordEmail(profile.email);
      if (!email) throw new NotStanfordError("email is not @stanford.edu");
      const name = typeof profile.name === "string" ? profile.name : undefined;
      const image = typeof profile.image === "string" ? profile.image : undefined;
      if (existingUserId) {
        await ctx.db.patch(existingUserId, { name, image });
        return existingUserId;
      }
      const existing = await ctx.db
        .query("users")
        .withIndex("email", (q) => q.eq("email", email))
        .unique();
      if (existing) {
        await ctx.db.patch(existing._id, { name: existing.name ?? name, image });
        return existing._id;
      }
      return ctx.db.insert("users", { email, sunetId: sunetIdOf(email), name, image, interests: [], emailVerificationTime: Date.now() });
    },
  },
});

const demoSignIn = () => process.env.DEMO_SIGN_IN === "1";

/** The app's own scheme (e.g. treecalendar://) plus the web origin are the only redirect targets. */
export function allowedRedirect(redirectTo: string, siteUrl = "", extraSchemes = ""): string {
  const site = siteUrl.replace(/\/$/, "");
  if (redirectTo.startsWith("/") || redirectTo.startsWith("?")) return `${site}${redirectTo}`;
  const schemes = ["treecalendar://", ...extraSchemes.split(",").map((s) => s.trim()).filter((s) => s.includes("://"))];
  if (schemes.some((scheme) => redirectTo.startsWith(scheme))) return redirectTo;
  if (site && (redirectTo === site || redirectTo.startsWith(`${site}/`) || redirectTo.startsWith(`${site}?`))) return redirectTo;
  throw new Error(`Invalid redirectTo ${redirectTo}`);
}
