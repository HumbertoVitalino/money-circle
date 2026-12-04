// Runs the real activation chain (Account → Organizers → Categories) over the in-memory
// repositories and the real event bus, as the registry wires it. Used only by unit tests.
import { activatePerson, type ActivationIdentity } from "@/account/application/activate-person";
import type { NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { onAccountActivated } from "@/organizers/application/on-account-activated";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { type InMemoryStore, inMemoryRepositories } from "./in-memory";

/** U7: the activation requires an acceptance of the current versions (BR21.3). */
export const TEST_ACCEPTANCE: NewPolicyAcceptance = {
  policyVersion: "2026-12-v1",
  termsVersion: "2026-12-v1",
  acceptedAt: new Date("2026-12-01T12:00:00.000Z"),
  channel: "signup-form",
};

export async function activateInMemory(
  store: InMemoryStore,
  identity: ActivationIdentity,
  options: { failCategories?: boolean; acceptance?: NewPolicyAcceptance } = {},
) {
  const repos = inMemoryRepositories(store, identity.personId);
  const bus = createEventBus<null>([
    subscribe<null, "AccountActivated">(
      "AccountActivated",
      "Organizers (U1)",
      (event, { publish }) =>
        onAccountActivated(event, {
          organizers: repos.organizers,
          memberships: repos.memberships,
          publish,
        }),
    ),
    subscribe<null, "OrganizerCreated">("OrganizerCreated", "Categories (U1)", async (event) => {
      if (options.failCategories) throw new Error("categories failed");
      await onOrganizerCreated(event, { categories: repos.categories });
    }),
  ]);
  return activatePerson(identity, options.acceptance ?? TEST_ACCEPTANCE, {
    profiles: repos.profiles,
    acceptances: repos.acceptances,
    publish: (e) => bus.publish(null, e),
  });
}
