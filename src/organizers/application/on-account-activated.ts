// Organizers application: reaction to AccountActivated (contract 5, "Organizers (U1)").
// Creates the personal organizer "Pessoal", the person's owner membership and publishes
// OrganizerCreated, once (BR2.1). Runs with the person's identity under RLS (NFR3.5).
import { randomUUID } from "node:crypto";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type { OrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { PERSONAL_ORGANIZER_NAME } from "@/organizers/domain/organizer";
import {
  createEvent,
  type AccountActivatedV1,
  type OrganizerCreatedV1,
} from "@/platform/events/events.v1";

export interface OnAccountActivatedDeps {
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
  publish: (event: OrganizerCreatedV1) => Promise<void>;
  newId?: () => string;
  now?: () => Date;
}

export async function onAccountActivated(
  event: AccountActivatedV1,
  deps: OnAccountActivatedDeps,
): Promise<void> {
  const existing = await deps.organizers.findPersonalOf(event.personId);
  if (existing) return; // never a second personal organizer (AC1.5.2)

  const newId = deps.newId ?? randomUUID;
  // Ids are generated here, so nothing has to be read back before the membership exists.
  const organizerId = newId();
  await deps.organizers.createPersonal({
    organizerId,
    ownerPersonId: event.personId,
    name: PERSONAL_ORGANIZER_NAME,
  });
  await deps.memberships.createOwner({
    membershipId: newId(),
    organizerId,
    personId: event.personId,
  });
  await deps.publish(createEvent("OrganizerCreated", { organizerId, kind: "personal" }, deps.now));
}
