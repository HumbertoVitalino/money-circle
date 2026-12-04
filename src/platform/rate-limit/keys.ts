// Keys of the rate limiter (security-design §2): an HMAC of the normalised email or of the
// client address, with a server secret. The plain value is never stored.
import { createHmac } from "node:crypto";
import { normalizeEmail } from "@/account/domain/registration";
import { ServerConfigurationError } from "@/platform/db/errors";

export function hmacSecret(): string {
  const value = process.env.AUTH_ATTEMPT_HMAC_SECRET;
  if (!value || value.length < 32) throw new ServerConfigurationError("AUTH_ATTEMPT_HMAC_SECRET");
  return value;
}

export function keyHash(
  kind: "email" | "address" | "email+address" | "person" | "invitation",
  value: string,
  secret = hmacSecret(),
): string {
  return createHmac("sha256", secret).update(`${kind}:${value}`).digest("hex");
}

/** U3, BR10.9: key of the person's invitation sending counter. */
export function personKey(personId: string, secret?: string): string {
  return keyHash("person", personId.toLowerCase(), secret);
}

/**
 * U3, BR10.9: key of one pending invitation's sending counter. An organizer has at most one
 * pending invitation per email, so the pair identifies it before it is even written; the email
 * itself is never stored.
 */
export function invitationKey(organizerId: string, email: string, secret?: string): string {
  return keyHash("invitation", `${organizerId.toLowerCase()}|${normalizeEmail(email)}`, secret);
}

export function emailKey(email: string, secret?: string): string {
  return keyHash("email", normalizeEmail(email), secret);
}

export function addressKey(address: string, secret?: string): string {
  return keyHash("address", address.trim().toLowerCase(), secret);
}

export function emailAddressKey(email: string, address: string, secret?: string): string {
  return keyHash(
    "email+address",
    `${normalizeEmail(email)}|${address.trim().toLowerCase()}`,
    secret,
  );
}

/** Address used when no trusted source exists (local development and tests). */
export const LOCAL_ADDRESS = "local";

/**
 * The real client address. On Vercel (homologação and produção) it is the first value of the
 * forwarded-for header, which the platform fills and overwrites. Elsewhere the header is not
 * trusted, because any client could forge it.
 */
export function clientAddress(
  headers: { get(name: string): string | null },
  trustForwarded = process.env.VERCEL === "1",
): string {
  if (!trustForwarded) return LOCAL_ADDRESS;
  const forwarded = headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim() ?? "";
  return first.length > 0 && first.length <= 64 ? first : LOCAL_ADDRESS;
}
