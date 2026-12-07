// A small world for the IncomeSplit unit tests of U6 (unit-test-instructions: "repositórios em
// memória ... ampliados com rendas, preferências e congelados, e portas falsas de Organizers e
// Ledger"): the Ledger world of U4 (Ana owner of Casa with Caio, Beto outside, Ana's Pessoal),
// plus Davi as a third member of Casa when asked, and a shared organizer of Beto with only him.
// Intent 261206, U1: the incomes are the people's profile sources (addSource), and ending a
// membership leaves its mark for the freeze (contract 16). Used only by tests.
import type { IncomeSplitDeps } from "@/income-split/application/deps";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { inMemoryIncomeSources, inMemoryIncomeSplit, inMemoryRepositories } from "./in-memory";
import { ANA, BETO, CAIO, createLedgerWorld, type LedgerWorld } from "./ledger-harness";

export { ANA, BETO, CAIO };

export const DAVI = "8b3c7d2e-3f40-4b5c-9d0e-2f3a4b5c6d7e";

export interface SplitWorld extends LedgerWorld {
  /** Beto's shared organizer, with Beto as its only member. */
  solo: string;
  splitDeps: (personId: string, onFrozen?: (count: number) => void) => IncomeSplitDeps;
  /** Ends a membership as app.end_membership does: the mark, then the person and name cleared. */
  endMembership: (organizerId: string, personId: string) => string;
  /** A profile source of `personId`, written directly in the store (no lock, no checks). */
  addSource: (
    personId: string,
    input: { startMonth: string; amountCents: number; name?: string; endMonth?: string },
  ) => string;
}

export async function createSplitWorld(
  now = "2026-11-20T15:00:00.000Z",
  options: { withDavi?: boolean } = {},
): Promise<SplitWorld> {
  const world = await createLedgerWorld(now);
  const solo = await inMemoryRepositories(world.store, BETO).organizers.createShared("Solo");
  if (options.withDavi) {
    world.store.memberships.push({
      id: crypto.randomUUID(),
      organizerId: world.casa,
      personId: DAVI,
      displayName: "Davi",
      role: "member",
      status: "active",
      joinedAt: new Date(20_000),
      lastUsedAt: null,
    });
  }
  return {
    ...world,
    solo,
    splitDeps: (personId, onFrozen) => {
      const base = world.depsFor(personId);
      const u6 = inMemoryIncomeSplit(world.store, personId);
      return {
        organizers: base.organizers,
        ledger: base.ledger,
        income: createPersonalIncomePort({
          sources: inMemoryIncomeSources(world.store, personId),
          now: world.store.now,
        }),
        settings: u6.settings,
        split: u6.split,
        now: world.store.now,
        onFrozen,
      };
    },
    endMembership: (organizerId, personId) => {
      const membership = world.store.memberships.find(
        (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
      )!;
      world.store.endMarks[membership.id] = personId;
      Object.assign(membership, {
        status: "ended",
        endedAt: world.store.now(),
        personId: null,
        displayName: null,
        lastUsedAt: null,
      });
      return membership.id;
    },
    addSource: (personId, input) => {
      const sourceId = crypto.randomUUID();
      world.store.incomeSources.push({
        sourceId,
        personId,
        name: input.name ?? "Salário",
        startMonth: input.startMonth,
        endMonth: input.endMonth ?? null,
        createdAt: (world.store.clock += 1),
      });
      world.store.incomeAmounts.push({
        sourceId,
        fromMonth: input.startMonth,
        amountCents: input.amountCents,
      });
      return sourceId;
    },
  };
}
