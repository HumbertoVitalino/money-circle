// Registry of the event subscribers wired in code, in the order of each channel's
// `x-subscribers` list (contract 5). The catalog test compares this list with
// catalog.asyncapi.yaml: every subscriber here must be listed there, and every listed
// subscriber of a unit in UNITS_WITH_SUBSCRIBERS must be here.
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { onOrganizerDeleted } from "@/categories/application/on-organizer-deleted";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { onAccountActivated } from "@/organizers/application/on-account-activated";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import type { PersonTx } from "@/platform/db/person-transaction";
import { createEventBus, subscribe, type EventBus, type Subscription } from "./bus";

/** Units whose subscribers are already wired in code. */
export const UNITS_WITH_SUBSCRIBERS: readonly string[] = ["U1", "U2"];

export const SUBSCRIPTIONS: readonly Subscription<PersonTx>[] = [
  // AccountActivated → creates the personal space "Pessoal" once (FR1.6, BR2.1).
  subscribe<PersonTx, "AccountActivated">(
    "AccountActivated",
    "Organizers (U1)",
    (event, { tx, publish }) =>
      onAccountActivated(event, {
        organizers: createOrganizerRepository(tx),
        memberships: createMembershipRepository(tx),
        publish,
      }),
  ),
  // OrganizerCreated → creates the default expense and income categories (FR3.1, BR3.1).
  subscribe<PersonTx, "OrganizerCreated">("OrganizerCreated", "Categories (U1)", (event, { tx }) =>
    onOrganizerCreated(event, { categories: createCategoryRepository(tx) }),
  ),
  // OrganizerDeleted → deletes the categories of the organizer (BR8.3). Publish it while the
  // caller is still an active owner, before deleting the memberships and the organizer.
  subscribe<PersonTx, "OrganizerDeleted">("OrganizerDeleted", "Categories (U2)", (event, { tx }) =>
    onOrganizerDeleted(event, { categories: createCategoryRepository(tx) }),
  ),
];

export const eventBus: EventBus<PersonTx> = createEventBus(SUBSCRIPTIONS);
