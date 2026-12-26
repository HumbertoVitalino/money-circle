// Organizers application: invite, resend, cancel, open and accept (F4, F5; BR10.1–BR10.9).
//
// Order of an invitation (NFR9.13, NFR3.16, NFR1.10):
//   1. one transaction checks the caller and the email (no write except the expired cleanup);
//   2. the sending counters are taken by the path without a person (never inside a person
//      transaction, which holds the only connection of the function);
//   3. a second transaction writes the invitation with a new code;
//   4. only after the commit, the email is sent, with its own 5 s deadline, outside the measured
//      action. A failure keeps the invitation and offers "Reenviar" (BR10.7).
// Intent 261220 (FR3.2 to FR3.6): the answer of a sending carries the link once, for who invited, so
// she can share it from the phone, also when the email failed. Only its hash is stored, so no other
// read can give it back: to share it again she resends, which makes a new link.
import { checkPermission } from "@/organizers/domain/membership";
import { invitationExpiry, validateInvitedEmail } from "@/organizers/domain/invitation";
import { invitationLink, invitationShareText } from "@/organizers/domain/invitation-share";
import { generateInviteCode, hashInviteCode, isInviteCode } from "@/organizers/domain/invite-code";
import type { AcceptOutcome } from "@/organizers/infrastructure/invitation-repository";
import type {
  InvitationMailer,
  SmtpErrorType,
} from "@/organizers/infrastructure/invitation-mailer";
import type { InvitationPreviewResult } from "@/platform/db/server-call";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, isUuid, notFound, ok } from "@/shared-kernel/result";
import type { OrganizersScope, RunInScope } from "./scope";
import { randomUUID } from "node:crypto";

/**
 * What the email needs; the code is a secret that only travels in the email and, since intent
 * 261220, in the answer to who invited (NFR3.15).
 */
export interface PreparedInvitation {
  invitationId: string;
  organizerId: string;
  email: string;
  code: string;
  inviterName: string;
  organizerName: string;
  resent: boolean;
}

export interface InvitationSent {
  invitationId: string;
  email: string;
  resent: boolean;
  /** False when the provider refused or did not answer: the invitation stays (BR10.7). */
  emailSent: boolean;
  /** Intent 261220 (FR3.2, FR3.6): the link, only in this answer; never logged nor stored. */
  shareUrl: string;
  /** Intent 261220 (FR3.3): what goes with the link when she shares it. */
  shareText: string;
}

export interface InviteDeps {
  run: RunInScope;
  /** private.take_invite_quota through the rate limiter (BR10.9). */
  takeQuota: (input: { personId: string; organizerId: string; email: string }) => Promise<boolean>;
  personId: string;
  now?: () => Date;
  newId?: () => string;
  newCode?: () => string;
}

/** The limits of BR10.9, as stable reasons of the refusal. */
export const LIMIT_REASONS = {
  daily: "invitation.limitReached",
  resend: "invitation.resendTooSoon",
} as const;

async function callerFor(scope: OrganizersScope, organizerId: string) {
  const caller = await scope.port.requireActiveMembership(organizerId);
  if (!caller.ok) return caller;
  const allowed = checkPermission(caller.value, "invite");
  return allowed.ok ? caller : allowed;
}

/** The inviter's name as the other members see it, and the organizer's name. */
async function namesFor(scope: OrganizersScope, organizerId: string, membershipId: string) {
  const members = await scope.memberships.listActiveMembers(organizerId);
  const organizers = await scope.port.listMyOrganizers();
  return {
    inviterName: members.find((m) => m.membershipId === membershipId)?.displayName ?? "",
    organizerName:
      (organizers.ok ? organizers.value.find((o) => o.organizerId === organizerId)?.name : "") ??
      "",
  };
}

/** Writes a new code and dates on the invitation to `email`, or a new invitation (step 3). */
async function writeInvitation(
  scope: OrganizersScope,
  input: { organizerId: string; email: string },
  deps: InviteDeps,
): Promise<Result<PreparedInvitation>> {
  const caller = await callerFor(scope, input.organizerId);
  if (!caller.ok) return caller;
  const code = (deps.newCode ?? generateInviteCode)();
  const sentAt = (deps.now ?? (() => new Date()))();
  const renewal = {
    organizerId: input.organizerId,
    tokenHash: hashInviteCode(code),
    sentAt,
    expiresAt: invitationExpiry(sentAt),
  };

  let invitationId: string | null = null;
  let resent = false;
  const existing = await scope.invitations.findByEmail(input.organizerId, input.email);
  if (
    existing &&
    (await scope.invitations.renew({ ...renewal, invitationId: existing.invitationId }))
  ) {
    invitationId = existing.invitationId;
    resent = true;
  } else {
    const id = (deps.newId ?? randomUUID)();
    const inserted = await scope.invitations.insert({
      ...renewal,
      invitationId: id,
      invitedEmail: input.email,
      invitedByMembershipId: caller.value.membershipId,
    });
    if (inserted) {
      invitationId = id;
    } else {
      // Another invitation to the same email was written meanwhile: it becomes a resend (NFR9.14).
      const winner = await scope.invitations.findByEmail(input.organizerId, input.email);
      if (
        winner &&
        (await scope.invitations.renew({ ...renewal, invitationId: winner.invitationId }))
      ) {
        invitationId = winner.invitationId;
        resent = true;
      }
    }
  }
  if (!invitationId) return notFound("invitation.not_found");

  const names = await namesFor(scope, input.organizerId, caller.value.membershipId);
  return ok({
    invitationId,
    organizerId: input.organizerId,
    email: input.email,
    code,
    resent,
    ...names,
  });
}

/**
 * F4, BR10.1: invites someone by email. Already an active member: CONFLICT. A pending invitation
 * to the email becomes a resend (BR10.2). Above a limit: CONFLICT with a limit reason, and
 * nothing is written nor sent (BR10.9).
 */
export async function prepareInvitation(
  input: { organizerId: string; email: string },
  deps: InviteDeps,
): Promise<Result<PreparedInvitation>> {
  const email = validateInvitedEmail(input.email);
  if (!email.ok) return email;
  const now = deps.now ?? (() => new Date());

  const checked = await deps.run(async (scope): Promise<Result<{ pending: boolean }>> => {
    const caller = await callerFor(scope, input.organizerId);
    if (!caller.ok) return caller;
    await scope.invitations.deleteExpired(input.organizerId, now());
    if (await scope.memberships.isMemberEmail(input.organizerId, email.value)) {
      return fail("CONFLICT", "invitation.alreadyMember");
    }
    const pending = await scope.invitations.findByEmail(input.organizerId, email.value);
    return ok({ pending: pending !== null });
  });
  if (!checked.ok) return checked;

  const allowed = await deps.takeQuota({
    personId: deps.personId,
    organizerId: input.organizerId,
    email: email.value,
  });
  if (!allowed) {
    return fail("CONFLICT", checked.value.pending ? LIMIT_REASONS.resend : LIMIT_REASONS.daily);
  }
  return deps.run((scope) =>
    writeInvitation(scope, { organizerId: input.organizerId, email: email.value }, deps),
  );
}

/** F4, BR10.2: a new link and a new deadline for a pending invitation, even an expired one. */
export async function prepareResend(
  input: { organizerId: string; invitationId: string },
  deps: InviteDeps,
): Promise<Result<PreparedInvitation>> {
  if (!isUuid(input.invitationId)) return notFound("invitation.not_found");
  const checked = await deps.run(async (scope): Promise<Result<{ email: string }>> => {
    const caller = await callerFor(scope, input.organizerId);
    if (!caller.ok) return caller;
    const found = await scope.invitations.findById(input.organizerId, input.invitationId);
    return found ? ok({ email: found.invitedEmail }) : notFound("invitation.not_found");
  });
  if (!checked.ok) return checked;

  const allowed = await deps.takeQuota({
    personId: deps.personId,
    organizerId: input.organizerId,
    email: checked.value.email,
  });
  if (!allowed) return fail("CONFLICT", LIMIT_REASONS.resend);
  return deps.run((scope) =>
    writeInvitation(scope, { organizerId: input.organizerId, email: checked.value.email }, deps),
  );
}

/** F4, BR10.3: cancelling deletes the invitation, with its email (BR10.8). */
export function cancelInvitation(
  input: { organizerId: string; invitationId: string },
  deps: { run: RunInScope },
): Promise<Result<{ invitationId: string }>> {
  return deps.run(async (scope) => {
    const caller = await callerFor(scope, input.organizerId);
    if (!caller.ok) return caller;
    if (!isUuid(input.invitationId)) return notFound("invitation.not_found");
    return (await scope.invitations.delete(input.organizerId, input.invitationId))
      ? ok({ invitationId: input.invitationId })
      : notFound("invitation.not_found");
  });
}

/** The answer of a sending, with the link to share (intent 261220, FR3.2, FR3.5). */
export function invitationSent(
  prepared: PreparedInvitation,
  appOrigin: string,
  emailSent: boolean,
): InvitationSent {
  return {
    invitationId: prepared.invitationId,
    email: prepared.email,
    resent: prepared.resent,
    emailSent,
    shareUrl: invitationLink(appOrigin, prepared.code),
    shareText: invitationShareText(prepared),
  };
}

/**
 * Step 4: sends the email after the commit. Never throws: a failure is reported by its kind
 * only (invitation.email_failed, NFR13.10) and answered as emailSent false.
 */
export async function deliverInvitation(
  prepared: PreparedInvitation,
  deps: {
    mailer: InvitationMailer;
    appOrigin: string;
    reportFailure: (errorType: SmtpErrorType) => Promise<void>;
  },
): Promise<InvitationSent> {
  const outcome = await deps.mailer.send({
    to: prepared.email,
    inviterName: prepared.inviterName,
    organizerName: prepared.organizerName,
    link: invitationLink(deps.appOrigin, prepared.code),
  });
  if (!outcome.ok) {
    try {
      await deps.reportFailure(outcome.errorType);
    } catch {
      // The report must not change the answer: the invitation exists either way.
    }
  }
  return invitationSent(prepared, deps.appOrigin, outcome.ok);
}

export interface InviteCodeLimiter {
  allowInviteOpen(address: string): Promise<boolean>;
  recordUnknownInvite(address: string): Promise<void>;
}

export type OpenOutcome = InvitationPreviewResult | { state: "rate_limited" };

/**
 * F5, BR10.4, BR10.6: the state of a link before a session, with only the names. Unknown codes
 * count in the limiter by client address (NFR3.15).
 */
export async function openInvitation(
  code: string | null,
  deps: {
    limiter: InviteCodeLimiter;
    address: string;
    preview: (tokenHash: string) => Promise<InvitationPreviewResult>;
  },
): Promise<OpenOutcome> {
  if (!(await deps.limiter.allowInviteOpen(deps.address))) return { state: "rate_limited" };
  if (!isInviteCode(code)) {
    await deps.limiter.recordUnknownInvite(deps.address);
    return { state: "not_found" };
  }
  const preview = await deps.preview(hashInviteCode(code));
  if (preview.state === "not_found") await deps.limiter.recordUnknownInvite(deps.address);
  return preview;
}

export type AcceptResult = AcceptOutcome | { outcome: "rate_limited" };

/**
 * F5, BR10.5: accepts the invitation of the code for the signed-in person. Another email keeps
 * it pending; an already active member only has it deleted, and the organizer becomes the
 * current one in both successful outcomes.
 */
export async function acceptInvitation(
  code: string | null,
  deps: { run: RunInScope; limiter: InviteCodeLimiter; address: string },
): Promise<AcceptResult> {
  if (!(await deps.limiter.allowInviteOpen(deps.address))) return { outcome: "rate_limited" };
  if (!isInviteCode(code)) {
    await deps.limiter.recordUnknownInvite(deps.address);
    return { outcome: "not_found" };
  }
  const tokenHash = hashInviteCode(code);
  const outcome = await deps.run(async (scope) => {
    const accepted = await scope.invitations.accept(tokenHash);
    if (accepted.outcome === "already_member") {
      await scope.port.setLastUsedOrganizer(accepted.organizerId);
    }
    return accepted;
  });
  if (outcome.outcome === "not_found") await deps.limiter.recordUnknownInvite(deps.address);
  return outcome;
}
