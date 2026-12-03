// SwitchArea and MembersArea, server side (U3): create, switch and delete an organizer; invite,
// resend and cancel; leave and remove. Each one checks the origin and the session, validates
// the input at the boundary and is logged and measured with its own code, never with a name,
// an email, an organizer name or an invitation code (NFR13.8, NFR13.9, NFR14.4).
//
// Inviting and resending send the email after the measured action and its commit (NFR1.10,
// NFR9.13): a failure of the provider answers emailSent false, the invitation stays (BR10.7).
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
} from "@/app/_server/organizer-use-cases";
import { LIMIT_REASONS, type PreparedInvitation } from "@/organizers/application/invitations";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import { normalizeInvitedEmail } from "@/organizers/domain/invitation";
import type { Identity } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionFailureKind, type ActionResult, type AppDeps, guarded } from "./app-handlers";
import { alreadyMemberMessage, organizerMessage } from "./messages";

const organizerInput = z.object({ organizerId: z.uuid() });
const createInput = z.object({ name: z.string().max(1_000) });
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

function handle<Input, T>(
  route: string,
  schema: z.ZodType<Input>,
  run: (personId: string, input: Input) => Promise<Result<T>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<T>> =>
    guarded(route, deps, async (identity: Identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) return invalidInput;
      return fromResult(await run(identity.personId, parsed.data));
    });
}

export const handleCreateOrganizer = handle<{ name: string }, OrganizerCreated>(
  "organizer.create",
  createInput,
  createOrganizerFor,
);
export const handleSwitchOrganizer = handle("organizer.switch", organizerInput, switchOrganizerFor);
export const handleDeleteOrganizer = handle("organizer.delete", organizerInput, deleteOrganizerFor);
export const handleLeaveOrganizer = handle("membership.leave", organizerInput, leaveOrganizerFor);
export const handleRemoveMember = handle("membership.remove", membershipInput, removeMemberFor);
export const handleCancelInvitation = handle(
  "invitation.cancel",
  invitationInput,
  cancelInvitationFor,
);

export interface InviteAnswer {
  invitationId: string;
  email: string;
  resent: boolean;
  /** False when the email did not go out: the screen offers "Reenviar" (BR10.7). */
  emailSent: boolean;
}

/** Sends the email of a prepared invitation; an unexpected failure is emailSent false. */
async function deliver(
  prepared: ActionResult<PreparedInvitation>,
  deps: AppDeps,
): Promise<ActionResult<InviteAnswer>> {
  if (!prepared.ok) return prepared;
  const { invitationId, email, resent } = prepared.value;
  try {
    return {
      ok: true,
      value: await deliverInvitationEmail(prepared.value, deps.meta.correlationId),
    };
  } catch {
    return { ok: true, value: { invitationId, email, resent, emailSent: false } };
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
    const result = fromResult(await prepareInvitationFor(identity.personId, parsed.data));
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
    return fromResult(await prepareResendFor(identity.personId, parsed.data));
  });
  return deliver(prepared, deps);
}
