// SwitchArea and MembersArea, server side (U3): create, switch and delete an organizer; invite,
// resend and cancel; leave and remove. Each one checks the origin and the session, validates
// the input at the boundary and is logged and measured with its own code, never with a name,
// an email, an organizer name or an invitation code (NFR13.8, NFR13.9, NFR14.4).
//
// Inviting and resending send the email after the measured action and its commit (NFR1.10,
// NFR9.13): a failure of the provider answers emailSent false, the invitation stays (BR10.7).
// Intent 261220 (FR3.2, NFR2): the answer carries the link for who invited; it is built after the
// logged and measured action, so it never reaches a log line nor a metric.
import { z } from "zod";
import {
  cancelInvitationFor,
  createOrganizerFor,
  deleteOrganizerFor,
  deliverInvitationEmail,
  leaveOrganizerFor,
  prepareInvitationFor,
  prepareResendFor,
  removeMemberFor,
  switchOrganizerFor,
  undeliveredInvitation,
} from "@/app/_server/organizer-use-cases";
import { LIMIT_REASONS, type PreparedInvitation } from "@/organizers/application/invitations";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import { normalizeInvitedEmail } from "@/organizers/domain/invitation";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionFailureKind, type ActionResult, type AppDeps, guarded } from "./app-handlers";
import { alreadyMemberMessage, organizerMessage } from "./messages";

const organizerInput = z.object({ organizerId: z.uuid() });
export const createInput = z.object({ name: z.string().max(1_000) });
const membershipInput = organizerInput.extend({ membershipId: z.uuid() });
const invitationInput = organizerInput.extend({ invitationId: z.uuid() });
const inviteInput = organizerInput.extend({ email: z.string().max(1_000) });

const LIMITS: readonly string[] = Object.values(LIMIT_REASONS);

function kindOf(code: string, reason: string): ActionFailureKind {
  if (code === "NOT_FOUND") return "not_found";
  if (code === "FORBIDDEN") return "forbidden";
  if (code === "CONFLICT") return LIMITS.includes(reason) ? "rate_limited" : "conflict";
  return "validation";
}

function fromResult<T>(result: Result<T>): ActionResult<T> {
  if (result.ok) return { ok: true, value: result.value };
  const { code, reason } = result.error;
  return { ok: false, kind: kindOf(code, reason), reason, message: organizerMessage(reason) };
}

const invalidInput = {
  ok: false,
  kind: "validation",
  reason: "input",
  message: organizerMessage("input"),
} as const;

/** One organizer action: validates the input, runs it and answers with the organizers' own texts. */
export function organizerHandler<Input, T>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<T>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<T>> =>
    guarded(route, deps, async (identity: Identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) return invalidInput;
      return fromResult(await run(identity, parsed.data));
    });
}

export const handleCreateOrganizer = organizerHandler<{ name: string }, OrganizerCreated>(
  "organizer.create",
  createInput,
  createOrganizerFor,
);
export const handleSwitchOrganizer = organizerHandler(
  "organizer.switch",
  organizerInput,
  switchOrganizerFor,
);
export const handleDeleteOrganizer = organizerHandler(
  "organizer.delete",
  organizerInput,
  deleteOrganizerFor,
);
export const handleLeaveOrganizer = organizerHandler(
  "membership.leave",
  organizerInput,
  leaveOrganizerFor,
);
export const handleRemoveMember = organizerHandler(
  "membership.remove",
  membershipInput,
  removeMemberFor,
);
export const handleCancelInvitation = organizerHandler(
  "invitation.cancel",
  invitationInput,
  cancelInvitationFor,
);

export interface InviteAnswer {
  invitationId: string;
  email: string;
  resent: boolean;
  /** False when the email did not go out: the screen offers to share the link (FR3.5). */
  emailSent: boolean;
  /** Intent 261220 (FR3.2, FR3.6): the link, once, only to who invited. */
  shareUrl: string;
  /** Intent 261220 (FR3.3): the text that goes with the link. */
  shareText: string;
}

/** Sends the email of a prepared invitation; an unexpected failure is emailSent false. */
async function deliver(
  prepared: ActionResult<PreparedInvitation>,
  deps: AppDeps,
): Promise<ActionResult<InviteAnswer>> {
  if (!prepared.ok) return prepared;
  try {
    return {
      ok: true,
      value: await deliverInvitationEmail(prepared.value, deps.meta.correlationId),
    };
  } catch {
    return { ok: true, value: undeliveredInvitation(prepared.value) };
  }
}

/** F4, BR10.1: "Convidar alguém". */
export async function handleInvite(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<InviteAnswer>> {
  const prepared = await guarded("invitation.create", deps, async (identity) => {
    const parsed = inviteInput.safeParse(raw);
    if (!parsed.success) return invalidInput;
    const result = fromResult(await prepareInvitationFor(identity, parsed.data));
    if (!result.ok && result.reason === "invitation.alreadyMember") {
      return { ...result, message: alreadyMemberMessage(normalizeInvitedEmail(parsed.data.email)) };
    }
    return result;
  });
  return deliver(prepared, deps);
}

/** F4, BR10.2: "Reenviar". */
export async function handleResend(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<InviteAnswer>> {
  const prepared = await guarded("invitation.resend", deps, async (identity) => {
    const parsed = invitationInput.safeParse(raw);
    if (!parsed.success) return invalidInput;
    return fromResult(await prepareResendFor(identity, parsed.data));
  });
  return deliver(prepared, deps);
}
