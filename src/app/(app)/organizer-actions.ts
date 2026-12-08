"use server";

// Server Actions of the organizer switcher and the Members tab (U3). Thin wrappers over
// organizer-handlers.ts with the request facts and the validated identity of the session
// cookies. Identifiers travel in the body of the action, never in the address (NFR7.6).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import {
  handleCancelInvitation,
  handleCreateOrganizer,
  handleDeleteOrganizer,
  handleInvite,
  handleLeaveOrganizer,
  handleRemoveMember,
  handleResend,
  handleSwitchOrganizer,
  type InviteAnswer,
} from "./organizer-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** The current organizer changed: the screens that read it must not keep the old one. */
function changed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/inicio");
    revalidatePath("/membros");
    revalidatePath("/perfil/categorias");
    // Intent 261206, U4 (NFR9.1): leaving, removing or deleting changes the balance.
    revalidateBalance();
  }
  return result;
}

export async function createOrganizerAction(input: {
  name: string;
}): Promise<ActionResult<OrganizerCreated>> {
  return changed(await handleCreateOrganizer(input, await deps()));
}

export async function switchOrganizerAction(input: {
  organizerId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleSwitchOrganizer(input, await deps()));
}

export async function deleteOrganizerAction(input: {
  organizerId: string;
}): Promise<ActionResult<{ organizerId: string }>> {
  return changed(await handleDeleteOrganizer(input, await deps()));
}

export async function leaveOrganizerAction(input: {
  organizerId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleLeaveOrganizer(input, await deps()));
}

export async function removeMemberAction(input: {
  organizerId: string;
  membershipId: string;
}): Promise<ActionResult<{ membershipId: string }>> {
  return changed(await handleRemoveMember(input, await deps()));
}

export async function inviteAction(input: {
  organizerId: string;
  email: string;
}): Promise<ActionResult<InviteAnswer>> {
  return changed(await handleInvite(input, await deps()));
}

export async function resendInvitationAction(input: {
  organizerId: string;
  invitationId: string;
}): Promise<ActionResult<InviteAnswer>> {
  return changed(await handleResend(input, await deps()));
}

export async function cancelInvitationAction(input: {
  organizerId: string;
  invitationId: string;
}): Promise<ActionResult<{ invitationId: string }>> {
  return changed(await handleCancelInvitation(input, await deps()));
}
