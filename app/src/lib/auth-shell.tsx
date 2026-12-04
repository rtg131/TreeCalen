import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { useEffect, useRef } from "react";

/**
 * Revyl and demo builds set EXPO_PUBLIC_AUTH_SHELL=1 (app/.revyl/config.yaml): the app skips
 * Stanford sign-in and opens straight to the calendar. Every other build keeps real sign-in.
 */
export const AUTH_SHELL = process.env.EXPO_PUBLIC_AUTH_SHELL === "1";

/**
 * In the auth shell, gives this device its own demo account (the backend's Anonymous provider,
 * on only where DEMO_SIGN_IN=1), so Me, Saved and Friends work. The session is kept like a real
 * one, so the same device keeps the same demo account. Renders nothing.
 */
export function DemoSignIn() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signIn } = useAuthActions();
  const tried = useRef(false);
  useEffect(() => {
    if (!AUTH_SHELL || isLoading || isAuthenticated) return;
    if (tried.current) return;
    tried.current = true;
    // Without DEMO_SIGN_IN the backend refuses; the app then stays signed out, as before.
    signIn("anonymous")
      .catch(() => {})
      .finally(() => {
        tried.current = false;
      });
  }, [isLoading, isAuthenticated, signIn]);
  return null;
}
