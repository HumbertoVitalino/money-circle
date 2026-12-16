// Supabase Auth client for the server only (security-design §1). It reads and writes the
// session cookies through a CookieJar, always with the security flags. SUPABASE_URL and
// SUPABASE_PUBLISHABLE_KEY have no public prefix, so they never reach the browser bundle
// (NFR4.2). Calls to Supabase Auth time out after 5 s (reliability-design.md).
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ServerConfigurationError } from "@/platform/db/errors";
import { type CookieJar, sessionCookieOptions } from "./cookies";

export const AUTH_TIMEOUT_MS = 5_000;

function required(name: "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY"): string {
  const value = process.env[name];
  if (!value) throw new ServerConfigurationError(name);
  return value;
}

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(AUTH_TIMEOUT_MS) });

export function createAuthClient(jar: CookieJar): SupabaseClient {
  return createServerClient(required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (cookies) => {
        for (const cookie of cookies) {
          jar.set(cookie.name, cookie.value, sessionCookieOptions(cookie.options));
        }
      },
    },
    cookieOptions: { ...sessionCookieOptions() },
    auth: { detectSessionInUrl: false, autoRefreshToken: false },
    global: { fetch: fetchWithTimeout },
  });
}
