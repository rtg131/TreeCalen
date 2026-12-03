/**
 * Revyl builds set EXPO_PUBLIC_AUTH_SHELL=1 (app/.revyl/config.yaml): sign-in becomes a shell
 * whose button opens the app signed out, so cloud devices get past Stanford Login + Duo.
 * Every other build leaves it unset and keeps real Stanford sign-in.
 */
export const AUTH_SHELL = process.env.EXPO_PUBLIC_AUTH_SHELL === "1";
