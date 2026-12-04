// Organizers domain: the states of an invitation and the invited email (BR10.1, BR10.2, BR10.4,
// BR10.8). Pure TypeScript, also used by the invitation dialog in the browser.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

/** A link is valid for 7 days after the last sending (FR6.2). */
export const INVITATION_TTL_DAYS = 7;
const DAY_MS = 86_400_000;

const EMAIL_MAX = 254;
// "@" with text before it and a domain with a dot after it, as for the sign-up (BR1.1).
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Trimmed and in lower case (BR10.1). */
export function normalizeInvitedEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateInvitedEmail(email: string): Result<string> {
  const value = normalizeInvitedEmail(email);
  if (value.length === 0 || value.length > EMAIL_MAX || !EMAIL.test(value)) {
    return validation("email", "invitation.emailInvalid");
  }
  return ok(value);
}

/** sentAt + 7 days (BR10.1, BR10.2). */
export function invitationExpiry(sentAt: Date): Date {
  return new Date(sentAt.getTime() + INVITATION_TTL_DAYS * DAY_MS);
}

/** A pending invitation whose expiresAt is not in the future is expired (BR10.4). */
export function isInvitationExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() <= now.getTime();
}
