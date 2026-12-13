// Intent 261211 (FR1.1, FR1.2): what the root address "/" does. A visitor without a session sees
// the landing page (200, no redirect); a person with a session keeps going to the panel, which
// sends on to the welcome or to "Antes de começar" as before (intent 261206, U4, BR2.1).
import type { Identity } from "@/platform/auth/identity";

export type RootDestination = { kind: "landing" } | { kind: "redirect"; to: "/painel" };

export function rootDestination(identity: Identity | null): RootDestination {
  return identity ? { kind: "redirect", to: "/painel" } : { kind: "landing" };
}

/**
 * The public origin of the site (APP_ORIGIN), for absolute addresses in metadata, robots.txt and
 * sitemap.xml. `undefined` when it is missing or invalid: the caller then omits absolute URLs
 * rather than inventing an address. The caller passes `process.env.APP_ORIGIN` explicitly, so
 * this function never reads the environment itself.
 */
export function siteOrigin(value: string | undefined): URL | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? new URL(url.origin) : undefined;
  } catch {
    return undefined;
  }
}
