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
