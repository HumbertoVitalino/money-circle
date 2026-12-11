// CookieJar over next/headers for Server Actions and Server Components. Server Components
// cannot write cookies; there the session refresh is done by the proxy (src/proxy.ts).
import { cookies } from "next/headers";
import type { CookieJar } from "./cookies";

export async function nextCookieJar(): Promise<CookieJar> {
  const store = await cookies();
  return {
    getAll: () => store.getAll().map(({ name, value }) => ({ name, value })),
    set(name, value, options) {
      try {
        store.set({ name, value, ...options });
      } catch {
        // Called from a Server Component: the proxy already refreshed the session cookies.
      }
    },
  };
}
