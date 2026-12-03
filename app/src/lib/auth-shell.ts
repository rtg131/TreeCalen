/**
 * Revyl builds set EXPO_PUBLIC_AUTH_SHELL=1 (app/.revyl/config.yaml) for demos: the app skips
 * Stanford sign-in and opens straight to the calendar, signed out.
 * Every other build leaves it unset and keeps real Stanford sign-in.
 */
export const AUTH_SHELL = process.env.EXPO_PUBLIC_AUTH_SHELL === "1";
