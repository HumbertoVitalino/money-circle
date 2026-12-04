// The validated identity of the request (security-design §1). The access token is validated
// by its signature with the project's public keys, cached on the server; when the project signs
// with a symmetric secret, or the keys are not available, the library asks Supabase Auth
// (getClaims). Only personId and sessionId go into the database transaction; email and name are
// used once, to write the profile on activation.
//
// U7 (NFR14.15): the identity carries the `session_id` of the token. A signature stays valid
// until the token expires, even after "Sair", a password change or the account deletion, so every
// person transaction checks that this session still exists (private.assert_live_session). A token
// without `session_id` fails closed: no identity.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/shared-kernel/result";
import type { CookieJar } from "./cookies";
import { createAuthClient } from "./supabase-server";

/** The person and the device session a database transaction runs for (U7). */
export interface PersonSession {
  personId: string;
  sessionId: string;
}

export interface Identity extends PersonSession {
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
  const sessionId = (claims as { session_id?: unknown }).session_id;
  if (!isUuid(sessionId)) return null;
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = typeof metadata.display_name === "string" ? metadata.display_name : null;
  return { personId: claims.sub, sessionId, verifiedEmail: claims.email, displayName };
}

/**
 * The `session_id` of an access token Supabase Auth has just issued to this server (sign-in,
 * confirmation link), before its cookies can be read back. The token is not trusted for anything
 * else: every person transaction checks the session against auth.sessions (NFR14.15).
 */
export function sessionIdOf(accessToken: string | null | undefined): string | null {
  const payload = accessToken?.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      session_id?: unknown;
    };
    return isUuid(claims.session_id) ? claims.session_id : null;
  } catch {
    return null;
  }
}

/** The identity of the request whose cookies are in `jar`, or null without a valid session. */
export async function getIdentity(jar: CookieJar): Promise<Identity | null> {
  return identityFromClient(createAuthClient(jar));
}
