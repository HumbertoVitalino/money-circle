// Rate limiter of sign-in, sign-up and resend (security-design §2, NFR3.7). It calls the
// private.* functions through the path without a person (withServerCall).
//
// | Action            | Key                | Limit | Window | Counts           |
// | Sign-in           | email + address    | 5     | 15 min | password failures|
// | Sign-in           | email              | 30    | 60 min | password failures|
// | Sign-in / sign-up | address            | 20    | 15 min | every attempt    |
// | Resend link       | email              | 1     | 60 s   | every request    |
// | Invitation link   | address            | 20    | 15 min | unknown codes    | (U3, NFR3.15)
// | Recovery link     | email              | 1     | 60 s   | every request    | (U7, BR21.9)
// | Recovery link     | email              | 5     | 60 min | every request    | (U7, BR21.9)
// The provider ceiling (300 per 5 min) is configured in supabase/config.jsonc.
//
// U3 also takes the invitation sending counters here (BR10.9, NFR3.16): 10 emails per person
// in 24 h, 1 per invitation in 10 min and 100 per day in the whole application, counted
// atomically by private.take_invite_quota.
import { withServerCall, type ServerFunctions } from "@/platform/db/server-call";
import { addressKey, emailAddressKey, emailKey, invitationKey, personKey } from "./keys";

export interface Limit {
  action: string;
  max: number;
  windowSeconds: number;
}

export const LIMITS = {
  signInFailuresByEmailAndAddress: {
    action: "sign_in_fail_email_address",
    max: 5,
    windowSeconds: 15 * 60,
  },
  signInFailuresByEmail: { action: "sign_in_fail_email", max: 30, windowSeconds: 60 * 60 },
  attemptsByAddress: { action: "auth_address", max: 20, windowSeconds: 15 * 60 },
  resendByEmail: { action: "resend_email", max: 1, windowSeconds: 60 },
  // The same limit as the sign-in by address (security-design.md of U3).
  unknownInviteCodesByAddress: { action: "invite_open", max: 20, windowSeconds: 15 * 60 },
  // U7 (security-design §5): only the HMAC of the email is kept (BR21.20).
  recoveryByEmailMinute: { action: "recovery_email", max: 1, windowSeconds: 60 },
  recoveryByEmailHour: { action: "recovery_email_hour", max: 5, windowSeconds: 60 * 60 },
} as const satisfies Record<string, Limit>;

type Call = <F extends keyof ServerFunctions>(
  fn: F,
  args: ServerFunctions[F]["args"],
) => Promise<ServerFunctions[F]["result"]>;

export interface RateLimiter {
  /** Counts the attempt by address and tells whether a sign-in may go on. */
  allowSignIn(email: string, address: string): Promise<boolean>;
  /** Adds a password failure for email + address and for email. */
  recordSignInFailure(email: string, address: string): Promise<void>;
  /** Counts the attempt by address and tells whether a sign-up may go on. */
  allowSignUp(address: string): Promise<boolean>;
  /** At most one resend per email every 60 s. */
  allowResend(email: string): Promise<boolean>;
  /** U3. Whether the address may still try an invitation code (below 20 unknown in 15 min). */
  allowInviteOpen(address: string): Promise<boolean>;
  /** U3. Counts an unknown invitation code for the address. */
  recordUnknownInvite(address: string): Promise<void>;
  /** U3. Takes one invitation email from the three counters; false when any limit is reached. */
  takeInviteQuota(input: {
    personId: string;
    organizerId: string;
    email: string;
  }): Promise<boolean>;
  /** U7. At most one recovery link per email every 60 s and five per hour (BR21.9). */
  allowRecovery(email: string): Promise<boolean>;
}

export function createRateLimiter(options: { call?: Call; secret?: string } = {}): RateLimiter {
  const call: Call = options.call ?? ((fn, args) => withServerCall(fn, args));
  const { secret } = options;

  const check = (limit: Limit, key: string) =>
    call("private.check_attempt", {
      action: limit.action,
      keyHash: key,
      max: limit.max,
      windowSeconds: limit.windowSeconds,
    });
  const blocked = (limit: Limit, key: string) =>
    call("private.is_blocked", {
      action: limit.action,
      keyHash: key,
      max: limit.max,
      windowSeconds: limit.windowSeconds,
    });
  const fail = (limit: Limit, key: string) =>
    call("private.record_failure", {
      action: limit.action,
      keyHash: key,
      windowSeconds: limit.windowSeconds,
    });

  return {
    async allowSignIn(email, address) {
      if (!(await check(LIMITS.attemptsByAddress, addressKey(address, secret)))) return false;
      if (
        await blocked(
          LIMITS.signInFailuresByEmailAndAddress,
          emailAddressKey(email, address, secret),
        )
      )
        return false;
      return !(await blocked(LIMITS.signInFailuresByEmail, emailKey(email, secret)));
    },

    async recordSignInFailure(email, address) {
      await fail(LIMITS.signInFailuresByEmailAndAddress, emailAddressKey(email, address, secret));
      await fail(LIMITS.signInFailuresByEmail, emailKey(email, secret));
    },

    async allowSignUp(address) {
      return check(LIMITS.attemptsByAddress, addressKey(address, secret));
    },

    async allowResend(email) {
      return check(LIMITS.resendByEmail, emailKey(email, secret));
    },

    async allowInviteOpen(address) {
      return !(await blocked(LIMITS.unknownInviteCodesByAddress, addressKey(address, secret)));
    },

    async recordUnknownInvite(address) {
      await fail(LIMITS.unknownInviteCodesByAddress, addressKey(address, secret));
    },

    async takeInviteQuota({ personId, organizerId, email }) {
      return call("private.take_invite_quota", {
        personKey: personKey(personId, secret),
        invitationKey: invitationKey(organizerId, email, secret),
      });
    },

    async allowRecovery(email) {
      const key = emailKey(email, secret);
      if (!(await check(LIMITS.recoveryByEmailMinute, key))) return false;
      return check(LIMITS.recoveryByEmailHour, key);
    },
  };
}
