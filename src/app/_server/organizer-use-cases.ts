// Composition of the U3 organizer use cases for the screens (server only). Each person
// transaction builds the Organizers scope over that `tx`; the events run in the same transaction.
// The sending counters, the invitation preview and the email run outside any person
// transaction (the function holds one connection, NFR10.2), in the order of invitations.ts.
import { createLedgerPort } from "@/ledger/application/ledger-port";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import {
  acceptInvitation,
  type AcceptResult,
  cancelInvitation,
  deliverInvitation,
  type InvitationSent,
  invitationSent,
  openInvitation,
  type OpenOutcome,
  prepareInvitation,
  prepareResend,
  type PreparedInvitation,
} from "@/organizers/application/invitations";
import {
  createOrganizer,
  deleteOrganizer,
  type OrganizerCreated,
  switchOrganizer,
} from "@/organizers/application/manage-organizers";
import {
  leaveOrganizer,
  loadMembers,
  type MembersView,
  removeMember,
} from "@/organizers/application/members";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import type { OrganizersScope, RunInScope } from "@/organizers/application/scope";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import {
  createInvitationMailer,
  type SmtpErrorType,
} from "@/organizers/infrastructure/invitation-mailer";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { withServerCall } from "@/platform/db/server-call";
import { eventBus } from "@/platform/events/registry";
import { appOrigin } from "@/platform/http/origin";
import { writeLog } from "@/platform/log/logger";
import { createRateLimiter } from "@/platform/rate-limit/limiter";
import type { Result } from "@/shared-kernel/contracts/result.v1";

function scopeFor(tx: PersonTx, personId: string): OrganizersScope {
  const organizers = createOrganizerRepository(tx);
  const memberships = createMembershipRepository(tx);
  const invitations = createInvitationRepository(tx);
  const port = createOrganizersPort({ personId, organizers, memberships, invitations });
  return {
    personId,
    port,
    organizers,
    memberships,
    invitations,
    ledger: createLedgerPort({ organizers: port, transactions: createTransactionRepository(tx) }),
    publish: (event) => eventBus.publish(tx, event),
  };
}

function runFor(session: PersonSession): RunInScope {
  return (work) => withPersonTransaction(session, (tx) => work(scopeFor(tx, session.personId)));
}

/** F1: "Criar organizador". */
export function createOrganizerFor(
  session: PersonSession,
  input: { name: string },
): Promise<Result<OrganizerCreated>> {
  return createOrganizer(input, { run: runFor(session) });
}

/** F2: a choice in the switcher. */
export function switchOrganizerFor(
  session: PersonSession,
  input: { organizerId: string },
): Promise<Result<void>> {
  return switchOrganizer(input, { run: runFor(session) });
}

/** F8: "Apagar organizador". */
export function deleteOrganizerFor(
  session: PersonSession,
  input: { organizerId: string },
): Promise<Result<{ organizerId: string }>> {
  return deleteOrganizer(input, { run: runFor(session) });
}

/** F3 (T12): the Members tab of the current organizer (BR2.4). */
export async function loadCurrentMembers(session: PersonSession): Promise<Result<MembersView>> {
  const current = await withPersonTransaction(session, (tx) =>
    scopeFor(tx, session.personId).port.getLastUsedOrganizer(),
  );
  if (!current.ok) return current;
  return loadMembers({ organizerId: current.value }, { run: runFor(session) });
}

/** The switcher's organizers, Pessoal first (BR9.2). */
export function loadSwitcher(session: PersonSession): Promise<Result<OrganizerSummaryV1[]>> {
  return withPersonTransaction(session, (tx) =>
    scopeFor(tx, session.personId).port.listMyOrganizers(),
  );
}

/** F6: "Sair deste organizador". */
export function leaveOrganizerFor(
  session: PersonSession,
  input: { organizerId: string },
): Promise<Result<void>> {
  return leaveOrganizer(input, { run: runFor(session) });
}

/** F7: "Remover". */
export function removeMemberFor(
  session: PersonSession,
  input: { organizerId: string; membershipId: string },
): Promise<Result<{ membershipId: string }>> {
  return removeMember(input, { run: runFor(session) });
}

function inviteDeps(session: PersonSession) {
  const limiter = createRateLimiter();
  return {
    run: runFor(session),
    personId: session.personId,
    takeQuota: (input: { personId: string; organizerId: string; email: string }) =>
      limiter.takeInviteQuota(input),
  };
}

/** F4, steps 1–3: checks, counters and the written invitation (no email yet). */
export function prepareInvitationFor(
  session: PersonSession,
  input: { organizerId: string; email: string },
): Promise<Result<PreparedInvitation>> {
  return prepareInvitation(input, inviteDeps(session));
}

/** F4, steps 1–3 of a resend. */
export function prepareResendFor(
  session: PersonSession,
  input: { organizerId: string; invitationId: string },
): Promise<Result<PreparedInvitation>> {
  return prepareResend(input, inviteDeps(session));
}

/** F4: "Cancelar". */
export function cancelInvitationFor(
  session: PersonSession,
  input: { organizerId: string; invitationId: string },
): Promise<Result<{ invitationId: string }>> {
  return cancelInvitation(input, { run: runFor(session) });
}

/** invitation.email_failed: the log line with the SMTP error kind and the metric (NFR13.10). */
async function reportEmailFailure(
  errorType: SmtpErrorType,
  correlationId: string,
  durationMs: number,
): Promise<void> {
  writeLog({
    ts: new Date().toISOString(),
    level: "warn",
    correlationId,
    route: "invitation.email_failed",
    outcome: "email_failed",
    errorType,
    durationMs,
  });
  await withServerCall("private.record_metric", {
    route: "invitation.email_failed",
    outcome: "email_failed",
    durationMs,
  });
}

/** F4, step 4: the email, after the commit and outside the measured action (NFR1.10). */
export async function deliverInvitationEmail(
  prepared: PreparedInvitation,
  correlationId: string,
): Promise<InvitationSent> {
  const started = performance.now();
  return deliverInvitation(prepared, {
    mailer: createInvitationMailer(),
    appOrigin: appOrigin(),
    reportFailure: (errorType) =>
      reportEmailFailure(errorType, correlationId, performance.now() - started),
  });
}

/** Intent 261220 (FR3.5): the answer when the sending broke; the link can still be shared. */
export function undeliveredInvitation(prepared: PreparedInvitation): InvitationSent {
  return invitationSent(prepared, appOrigin(), false);
}

/** F5 before a session: the state of the link and the names for the banner (BR10.4, BR10.6). */
export function openInvitationFor(code: string | null, address: string): Promise<OpenOutcome> {
  return openInvitation(code, {
    limiter: createRateLimiter(),
    address,
    preview: (tokenHash) => withServerCall("private.invitation_preview", { tokenHash }),
  });
}

/** F5 with a session: the accept (BR10.5). */
export function acceptInvitationFor(
  session: PersonSession,
  code: string | null,
  address: string,
): Promise<AcceptResult> {
  return acceptInvitation(code, { run: runFor(session), limiter: createRateLimiter(), address });
}

/** The SMTP check of /api/saude/email: connects and authenticates, sends nothing. */
export async function checkInvitationSmtp(): Promise<boolean> {
  return (await createInvitationMailer().verify()).ok;
}
