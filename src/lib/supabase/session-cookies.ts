import type { CookieOptions } from "@supabase/ssr";

export const rememberSessionCookie = "synesis-remember-session";
export const passwordRecoveryCookie = "synesis-password-recovery";

export const authPreferenceCookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

export function getSessionCookieOptions(options: CookieOptions, persist: boolean) {
  if (persist || options.maxAge === 0) return options;

  return { ...options, maxAge: undefined, expires: undefined };
}
