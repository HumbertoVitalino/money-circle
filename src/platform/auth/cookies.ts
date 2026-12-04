// Session cookies written by the server only (NFR14.1, security-design §1): HttpOnly, Secure,
// SameSite=Lax and Path=/. The browser never runs an auth client and the page's JavaScript
// never reads the session.
import type { CookieOptions } from "@supabase/ssr";

export interface CookieJar {
  getAll(): { name: string; value: string }[];
  set(name: string, value: string, options: CookieOptions): void;
}

export const SESSION_COOKIE_FLAGS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const satisfies CookieOptions;

/** Keeps the lifetime chosen by the auth library and forces the security flags. */
export function sessionCookieOptions(options: CookieOptions = {}): CookieOptions {
  const { maxAge, expires } = options;
  return {
    ...(maxAge !== undefined ? { maxAge } : {}),
    ...(expires !== undefined ? { expires } : {}),
    ...SESSION_COOKIE_FLAGS,
  };
}

/** U7 (security-design §2): the signed cookie with the session's last use and accepted versions. */
export const SESSION_META_COOKIE = "session_meta";

/**
 * U7: as long-lived as the auth cookies (400 days), so a lost cookie never resets the 30 idle
 * days by itself; the value carries the last use, not the cookie's age.
 */
export const SESSION_META_MAX_AGE = 400 * 24 * 60 * 60;

/** U7: the value of the `session_meta` cookie in the jar, if any. */
export function sessionMetaValue(jar: CookieJar): string | null {
  return jar.getAll().find((c) => c.name === SESSION_META_COOKIE)?.value ?? null;
}

/** U7: writes the signed `session_meta` value with the session flags. */
export function writeSessionMeta(jar: CookieJar, value: string): void {
  jar.set(SESSION_META_COOKIE, value, { ...SESSION_COOKIE_FLAGS, maxAge: SESSION_META_MAX_AGE });
}

/** U7: drops `session_meta` when a new session starts in this browser (sign-in, Google, link). */
export function dropSessionMeta(jar: CookieJar): void {
  if (sessionMetaValue(jar) !== null) {
    jar.set(SESSION_META_COOKIE, "", { ...SESSION_COOKIE_FLAGS, maxAge: 0 });
  }
}

/** The Supabase Auth cookies (`sb-<ref>-auth-token`, its chunks and the PKCE verifier). */
function isAuthCookie(name: string): boolean {
  return name.startsWith("sb-") || name === SESSION_META_COOKIE;
}

/**
 * U7 (BR21.13, BR21.22): removes the session from this browser without asking Supabase Auth,
 * whose session may already be gone (revoked, signed out elsewhere, account deleted).
 */
export function clearSessionCookies(jar: CookieJar): void {
  for (const { name } of jar.getAll()) {
    if (isAuthCookie(name)) jar.set(name, "", { ...SESSION_COOKIE_FLAGS, maxAge: 0 });
  }
}

/** A cookie jar kept in memory (route handlers build responses from it; tests use it). */
export function createMemoryCookieJar(
  initial: { name: string; value: string }[] = [],
): CookieJar & {
  written: { name: string; value: string; options: CookieOptions }[];
} {
  const values = new Map(initial.map((cookie) => [cookie.name, cookie.value]));
  const written: { name: string; value: string; options: CookieOptions }[] = [];
  return {
    written,
    getAll: () => [...values].map(([name, value]) => ({ name, value })),
    set(name, value, options) {
      written.push({ name, value, options });
      if (value === "" || options.maxAge === 0) values.delete(name);
      else values.set(name, value);
    },
  };
}
