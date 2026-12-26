// Account domain: the acceptance of the privacy policy and the terms of use (PolicyAcceptance and
// SignupAcceptance in entities.md; BR21.2–BR21.5, BR21.25). Only the current versions of both
// texts let a person into the product; the acceptance given in the sign-up form travels in the
// provider's user metadata until the confirmation of that same sign-up activates the person.
import type { CurrentVersions } from "@/account/legal/catalog";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok, validation } from "@/shared-kernel/result";

export type AcceptanceChannel = "signup-form" | "before-you-start";

export interface AcceptedVersions {
  policyVersion: string;
  termsVersion: string;
}

/** The acceptance given in the sign-up form (BR21.2), kept until the activation (BR21.3). */
export interface SignupAcceptance extends AcceptedVersions {
  acceptedAt: Date;
}

/** A PolicyAcceptance to be written with the activation or on "Continuar". */
export interface NewPolicyAcceptance extends AcceptedVersions {
  acceptedAt: Date;
  channel: AcceptanceChannel;
}

export const ACCEPTANCE_REASONS = {
  /** BR21.2: the box was not ticked. */
  required: "policy.acceptanceRequired",
  /** BR21.4: the versions shown are no longer the current ones. */
  versionChanged: "policy.versionChanged",
} as const;

const VERSION = /^[A-Za-z0-9._-]{1,40}$/;

function isVersion(value: unknown): value is string {
  return typeof value === "string" && VERSION.test(value);
}

/** BR21.4: whether the latest acceptance cites both current versions. */
export function acceptsCurrent(latest: AcceptedVersions | null, current: CurrentVersions): boolean {
  return (
    latest !== null &&
    latest.policyVersion === current.policyVersion &&
    latest.termsVersion === current.termsVersion
  );
}

/** BR21.4: the person must go through "Antes de começar". */
export function needsAcceptance(
  latest: AcceptedVersions | null,
  current: CurrentVersions,
): boolean {
  return !acceptsCurrent(latest, current);
}

/** BR21.2: the sign-up only goes on with the box ticked; the server checks it again. */
export function signupAcceptanceFor(
  accepted: unknown,
  current: CurrentVersions,
  now: Date,
): Result<SignupAcceptance> {
  if (accepted !== true) return validation("accepted", ACCEPTANCE_REASONS.required);
  return ok({ ...current, acceptedAt: now });
}

/**
 * BR21.4 ("Continuar"): accepts exactly the versions shown on the screen; when the current
 * version changed with the screen open, refuses without writing (NFR9.33).
 */
export function acceptanceOnContinue(
  shown: { policyVersion: unknown; termsVersion: unknown; accepted: unknown },
  current: CurrentVersions,
  now: Date,
): Result<NewPolicyAcceptance> {
  if (shown.accepted !== true) return validation("accepted", ACCEPTANCE_REASONS.required);
  const versions = { policyVersion: shown.policyVersion, termsVersion: shown.termsVersion };
  if (!acceptsCurrent(versions as AcceptedVersions, current)) {
    return fail("CONFLICT", ACCEPTANCE_REASONS.versionChanged);
  }
  return ok({ ...current, acceptedAt: now, channel: "before-you-start" });
}

/**
 * BR21.3, BR21.25: the form's acceptance becomes the PolicyAcceptance of the activation only when
 * it cites the current versions; otherwise the person goes through "Antes de começar".
 */
export function acceptanceFromSignup(
  signup: SignupAcceptance | null,
  current: CurrentVersions,
): NewPolicyAcceptance | null {
  if (!signup || !acceptsCurrent(signup, current)) return null;
  return {
    policyVersion: signup.policyVersion,
    termsVersion: signup.termsVersion,
    acceptedAt: signup.acceptedAt,
    channel: "signup-form",
  };
}

/** The keys written by the server in the provider's user_metadata (security-design §3). */
export function signupAcceptanceToMetadata(acceptance: SignupAcceptance): Record<string, string> {
  return {
    accepted_policy_version: acceptance.policyVersion,
    accepted_terms_version: acceptance.termsVersion,
    accepted_at: acceptance.acceptedAt.toISOString(),
  };
}

/** Reads the form's acceptance back from user_metadata; anything malformed counts as none. */
export function signupAcceptanceFromMetadata(metadata: unknown): SignupAcceptance | null {
  if (typeof metadata !== "object" || metadata === null) return null;
  const record = metadata as Record<string, unknown>;
  const { accepted_policy_version: policy, accepted_terms_version: terms } = record;
  const at = typeof record.accepted_at === "string" ? new Date(record.accepted_at) : null;
  if (!isVersion(policy) || !isVersion(terms) || !at || Number.isNaN(at.getTime())) return null;
  return { policyVersion: policy, termsVersion: terms, acceptedAt: at };
}
