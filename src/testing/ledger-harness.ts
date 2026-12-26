// A small world for the Ledger and Account unit tests of U4 (unit-test-instructions:
// "repositórios em memória ... e portas de Organizers e Categories falsas"): Ana, Beto and Caio
// activated through the real chain, Ana's shared "Casa" with Caio as member, and the use case
// dependencies of each person over the in-memory repositories, with an injected clock. Used only
// by tests. Intent 261220 (FR5.3): the organizers port also gets the invitations and the clock.
import { createAccountPort } from "@/account/application/account-port";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { createCardsPort } from "@/cards/application/cards-port";
import { createCategoriesPort } from "@/categories/application/categories-port";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import type { LedgerDeps } from "@/ledger/application/record-transaction";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "./activation-harness";
import {
  createInMemoryStore,
  inMemoryBenefits,
  inMemoryRepositories,
  type InMemoryStore,
  todayIn,
} from "./in-memory";
import { ANA, BETO, CAIO, PEOPLE } from "./organizers-harness";

export { ANA, BETO, CAIO };

export interface LedgerWorld {
  store: InMemoryStore;
  /** Ana's personal organizer. */
  pessoal: string;
  /** Ana's shared organizer, with Caio as an active member. */
  casa: string;
  /** Moves the clock the use cases and the database stand-ins share. */
  setNow: (iso: string) => void;
  depsFor: (personId: string) => ReturnType<typeof buildDeps>;
  category: (organizerId: string, name: string, kind?: "expense") => string;
  membershipOf: (organizerId: string, personId: string) => string;
}

function buildDeps(store: InMemoryStore, personId: string) {
  const repos = inMemoryRepositories(store, personId);
  const organizers = createOrganizersPort({
    personId,
    organizers: repos.organizers,
    memberships: repos.memberships,
    invitations: repos.invitations,
    now: store.now,
  });
  const categories = createCategoriesPort({ organizers, categories: repos.categories });
  const account = createAccountPort({ personId, profiles: repos.profiles });
  // Intent 261206, U5: the cards are the Cards module's (CardsPortV1).
  const cards = createCardsPort({
    personId,
    cards: repos.cards,
    shares: repos.cardShares,
    invoices: repos.invoices,
    records: repos.invoiceRecords,
    now: store.now,
  });
  const ensured: { written: number }[] = [];
  const ledger = createLedgerPort({
    organizers,
    transactions: repos.transactions,
    series: repos.series,
    now: store.now,
    onEnsured: (written) => ensured.push({ written }),
  });
  const deps: Required<Omit<LedgerDeps, "newId">> = {
    organizers,
    categories,
    transactions: repos.transactions,
    series: repos.series,
    purchases: repos.purchases,
    cards,
    // Intent 261206, U7: the "Pago com" is checked against BenefitsPortV1.
    benefits: createBenefitsPort({
      repository: inMemoryBenefits(store, personId),
      today: () => todayIn(store),
    }),
    now: store.now,
  };
  return { repos, organizers, categories, account, cards, ledger, ensured, deps };
}

export async function createLedgerWorld(now = "2026-11-20T15:00:00.000Z"): Promise<LedgerWorld> {
  const store = createInMemoryStore();
  let instant = new Date(now);
  store.now = () => instant;
  for (const [personId, person] of Object.entries(PEOPLE)) {
    await activateInMemory(store, {
      personId,
      verifiedEmail: person.email,
      displayName: person.name,
    });
  }
  const pessoal = store.organizers.find((o) => o.personalOwnerId === ANA)!.id;
  const casa = await inMemoryRepositories(store, ANA).organizers.createShared("Casa");
  // The default categories of Casa, as Categories (U1) does on OrganizerCreated.
  await inMemoryRepositories(store, ANA).categories.insertDefaults(casa, [
    { name: "Moradia", kind: "expense", sortOrder: 0 },
    { name: "Mercado", kind: "expense", sortOrder: 1 },
  ]);
  store.memberships.push({
    id: crypto.randomUUID(),
    organizerId: casa,
    personId: CAIO,
    displayName: "Caio",
    role: "member",
    status: "active",
    joinedAt: new Date(10_000),
    lastUsedAt: null,
  });

  return {
    store,
    pessoal,
    casa,
    setNow: (iso) => {
      instant = new Date(iso);
    },
    depsFor: (personId) => buildDeps(store, personId),
    category: (organizerId, name, kind = "expense") =>
      store.categories.find(
        (c) => c.organizerId === organizerId && c.name === name && c.kind === kind,
      )!.categoryId,
    membershipOf: (organizerId, personId) =>
      store.memberships.find(
        (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
      )!.id,
  };
}

/** A card of `personId`, created through the in-memory repository. */
export async function addCard(
  world: LedgerWorld,
  personId: string,
  input: { name?: string; closingDay?: number } = {},
): Promise<string> {
  const card = await inMemoryRepositories(world.store, personId).cards.insert({
    cardId: crypto.randomUUID(),
    personId,
    name: input.name ?? "Nubank",
    closingDay: input.closingDay ?? 5,
  });
  return card.cardId;
}

/**
 * Intent 261206, U5: an active share of `cardId` from its owner to `guestId` (both must share a
 * shared organizer), through the in-memory functions: invited, then accepted.
 */
export async function shareCard(
  world: LedgerWorld,
  ownerId: string,
  cardId: string,
  guestId: string,
): Promise<void> {
  await inMemoryRepositories(world.store, ownerId).cardShares.invite(cardId, guestId);
  await inMemoryRepositories(world.store, guestId).cardShares.answer(cardId, true);
}
