// Account domain: the signed `session_meta` cookie (security-design §2, BR21.12, BR21.4). It
// carries { sid, pv, tv, lu }: the session_id of the token, the accepted versions of the policy
// and of the terms, and the last use (epoch milliseconds). It is signed with HMAC-SHA256 and
// SESSION_META_SECRET; a value with an invalid signature, or with another sid, counts as absent.
// The proxy reads it before any token refresh, so the 30 idle days need no query per request.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { CurrentVersions } from "@/account/legal/catalog";

export interface SessionMeta {
  /** session_id of the access token. */
  sid: string;
  /** Accepted privacy policy version, or null when the person has no acceptance yet. */
  pv: string | null;
  /** Accepted terms version, or null when the person has no acceptance yet. */
  tv: string | null;
  /** Last use of the session on this device, epoch milliseconds. */
  lu: number;
}

/** BR21.12: more than 30 days (720 h) without use ends the session. */
export const IDLE_LIMIT_MS = 720 * 60 * 60 * 1000;
/** The cookie is rewritten at most once an hour (NFR10.16). */
export const REWRITE_AFTER_MS = 60 * 60 * 1000;
/** NFR4.7: the secret has at least 32 characters. */
export const MIN_SECRET_LENGTH = 32;

export class SessionMetaSecretError extends Error {
  override readonly name = "SessionMetaSecretError";
  constructor() {
    super(`SESSION_META_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }
}

function checkedSecret(secret: string | undefined): string {
  if (!secret || secret.length < MIN_SECRET_LENGTH) throw new SessionMetaSecretError();
  return secret;
}

function signatureOf(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** The cookie value: base64url(JSON).base64url(HMAC). */
export function signSessionMeta(meta: SessionMeta, secret: string | undefined): string {
  const payload = Buffer.from(JSON.stringify(meta), "utf8").toString("base64url");
  return `${payload}.${signatureOf(payload, checkedSecret(secret))}`;
}

function isSessionMeta(value: unknown): value is SessionMeta {
  if (typeof value !== "object" || value === null) return false;
  const { sid, pv, tv, lu } = value as Record<string, unknown>;
  const version = (v: unknown) => v === null || (typeof v === "string" && v.length <= 40);
  return (
    typeof sid === "string" &&
    sid.length > 0 &&
    version(pv) &&
    version(tv) &&
    typeof lu === "number" &&
    Number.isFinite(lu)
  );
}

/** The cookie of `sessionId`, or null when absent, forged, malformed or of another session. */
export function readSessionMeta(
  value: string | null | undefined,
  sessionId: string,
  secret: string | undefined,
): SessionMeta | null {
  const meta = verifySessionMeta(value, secret);
  return meta && meta.sid === sessionId ? meta : null;
}

/**
 * The cookie with a valid signature, whatever its sid. Only for the 30-day check, which runs
 * before the token is validated or refreshed (security-design §2, step 1); every other use goes
 * through readSessionMeta with the session of the validated token.
 */
export function verifySessionMeta(
  value: string | null | undefined,
  secret: string | undefined,
): SessionMeta | null {
  const key = checkedSecret(secret);
  if (!value) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(signatureOf(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  return isSessionMeta(parsed) ? parsed : null;
}

/** BR21.12, checked alone before any token refresh. */
export function isIdleExpired(meta: SessionMeta, now: Date): boolean {
  return now.getTime() - meta.lu > IDLE_LIMIT_MS;
}

export interface SessionMetaDecision {
  /** BR21.12: more than 720 h since the last use; sign out locally without refreshing. */
  expired: boolean;
  /** BR21.4: the accepted versions are not the current ones. */
  acceptancePending: boolean;
  /** More than 1 h since the last write: rewrite with lu = now. */
  rewrite: boolean;
}

/** What the proxy does with a valid cookie (security-design §2, steps 1, 3 and 4). */
export function decideSessionMeta(
  meta: SessionMeta,
  now: Date,
  current: CurrentVersions,
): SessionMetaDecision {
  const idle = now.getTime() - meta.lu;
  return {
    expired: isIdleExpired(meta, now),
    acceptancePending: meta.pv !== current.policyVersion || meta.tv !== current.termsVersion,
    rewrite: idle > REWRITE_AFTER_MS,
  };
}

/**
 * `lu` of a cookie written without a valid one (security-design §2, step 2): the sign-in moment
 * on the first write after signing in; now when the cookie was lost, because the request itself
 * is a use of the session.
 */
export function initialLastUse(signedInAt: Date | null, now: Date): number {
  if (!signedInAt || signedInAt.getTime() > now.getTime()) return now.getTime();
  return signedInAt.getTime();
}
