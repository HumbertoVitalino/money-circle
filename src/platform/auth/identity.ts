// The validated identity of the request (security-design §1). The access token is validated
// by its signature with the project's public keys, cached on the server; when the project signs
// with a symmetric secret, or the keys are not available, the library asks Supabase Auth
// (getClaims). Only personId goes into the database transaction; email and name are used once,
// to write the profile on activation.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/shared-kernel/result";
import type { CookieJar } from "./cookies";
import { createAuthClient } from "./supabase-server";

export interface Identity {
  personId: string;
  verifiedEmail: string;
  displayName: string | null;
}

export async function identityFromClient(client: SupabaseClient): Promise<Identity | null> {
  const { data, error } = await client.auth.getClaims();
  if (error || !data) return null;
  const claims = data.claims;
  if (claims.role !== "authenticated" || claims.is_anonymous === true) return null;
  if (!isUuid(claims.sub) || typeof claims.email !== "string" || claims.email.length === 0)
    return null;
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = typeof metadata.display_name === "string" ? metadata.display_name : null;
  return { personId: claims.sub, verifiedEmail: claims.email, displayName };
}

/** The identity of the request whose cookies are in `jar`, or null without a valid session. */
export async function getIdentity(jar: CookieJar): Promise<Identity | null> {
  return identityFromClient(createAuthClient(jar));
}
