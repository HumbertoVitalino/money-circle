// Runs the real activation chain (Account → Organizers → Categories) over the in-memory
// repositories and the real event bus, as the registry wires it. Used only by unit tests.
import { activatePerson, type ActivationIdentity } from "@/account/application/activate-person";
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { onAccountActivated } from "@/organizers/application/on-account-activated";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { type InMemoryStore, inMemoryRepositories } from "./in-memory";

export async function activateInMemory(
  store: InMemoryStore,
  identity: ActivationIdentity,
  options: { failCategories?: boolean } = {},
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
  return activatePerson(identity, {
    profiles: repos.profiles,
    publish: (e) => bus.publish(null, e),
  });
}
