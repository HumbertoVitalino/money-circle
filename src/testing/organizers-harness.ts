// A small world for the Organizers unit tests (unit-test-instructions: "repositórios falsos em
// memória e um enviador de email falso"): Ana, Beto and Caio activated through the real chain,
// a scope runner per person over the in-memory repositories and the real event bus with the
// Categories subscribers, and a recording mailer. Used only by tests. Intent 261220 (FR5.3): the
// organizers port also gets the invitation repository, for the pending invitations.
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { onOrganizerDeleted } from "@/categories/application/on-organizer-deleted";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import type { OrganizersScope, RunInScope } from "@/organizers/application/scope";
import type {
  InvitationEmail,
  InvitationMailer,
  SendOutcome,
} from "@/organizers/infrastructure/invitation-mailer";
import { createEventBus, subscribe } from "@/platform/events/bus";
import type { DomainEventV1 } from "@/platform/events/events.v1";
import { activateInMemory } from "./activation-harness";
import { createInMemoryStore, inMemoryRepositories, type InMemoryStore } from "./in-memory";

export const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
export const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
export const CAIO = "8b3c7d2e-3f40-4b6c-9d0e-2f3a4b5c6d7e";

export const PEOPLE = {
  [ANA]: { email: "ana@exemplo.com", name: "Ana" },
  [BETO]: { email: "beto@exemplo.com", name: "Beto" },
  [CAIO]: { email: "caio@exemplo.com", name: "Caio" },
} as const;

export interface World {
  store: InMemoryStore;
  events: DomainEventV1[];
  runFor: (personId: string) => RunInScope;
  personalOf: (personId: string) => string;
}

export async function createWorld(): Promise<World> {
  const store = createInMemoryStore();
  for (const [personId, person] of Object.entries(PEOPLE)) {
    await activateInMemory(store, {
      personId,
      verifiedEmail: person.email,
      displayName: person.name,
    });
  }
  const events: DomainEventV1[] = [];

  const runFor =
    (personId: string): RunInScope =>
    (work) => {
      const repos = inMemoryRepositories(store, personId);
      const port = createOrganizersPort({
        personId,
        organizers: repos.organizers,
        memberships: repos.memberships,
        invitations: repos.invitations,
      });
      const bus = createEventBus<null>([
        subscribe<null, "OrganizerCreated">("OrganizerCreated", "Categories (U1)", (event) =>
          onOrganizerCreated(event, { categories: repos.categories }),
        ),
        subscribe<null, "OrganizerDeleted">("OrganizerDeleted", "Categories (U2)", (event) =>
          onOrganizerDeleted(event, { categories: repos.categories }),
        ),
      ]);
      const scope: OrganizersScope = {
        personId,
        port,
        organizers: repos.organizers,
        memberships: repos.memberships,
        invitations: repos.invitations,
        ledger: createLedgerPort({ organizers: port, transactions: repos.transactions }),
        publish: async (event) => {
          events.push(event);
          await bus.publish(null, event);
        },
      };
      return work(scope);
    };

  const personalOf = (personId: string) =>
    store.organizers.find((o) => o.personalOwnerId === personId)?.id ?? "";

  return { store, events, runFor, personalOf };
}

/** A mailer that records what it would send, answering `outcome`. */
export function recordingMailer(outcome: SendOutcome = { ok: true }) {
  const sent: InvitationEmail[] = [];
  const mailer: InvitationMailer = {
    async send(email) {
      sent.push(email);
      return outcome;
    },
    async verify() {
      return outcome;
    },
  };
  return { sent, mailer };
}

/** Adds an active member directly, as the migration owner does in the integration tests. */
export function addMember(world: World, organizerId: string, personId: string, at = 1_000): string {
  const id = crypto.randomUUID();
  world.store.memberships.push({
    id,
    organizerId,
    personId,
    displayName: PEOPLE[personId as keyof typeof PEOPLE]?.name ?? "Pessoa",
    role: "member",
    status: "active",
    joinedAt: new Date(at),
    lastUsedAt: null,
  });
  return id;
}
