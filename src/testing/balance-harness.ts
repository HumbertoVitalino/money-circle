// A small world for the PersonalBalance and IncomeSplit (contract 3) unit tests of intent 261206,
// U4 (unit-test-instructions: "dublês em memória"): the IncomeSplit world (Ana owner of Casa with
// Caio, Beto with his Solo, Ana's Pessoal) plus, for each person, the ports of U4 over the
// in-memory doubles, wired as the composition wires them over the database. Used only by tests.
// Intent 261220 (FR5.3): the organizers port also gets the invitations and the injected clock.
import { createIncomeSplitPort } from "@/income-split/application/income-split-port";
import { giveConsent } from "@/income-split/application/manage-income";
import { recordTransaction } from "@/ledger/application/record-transaction";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import {
  createPersonalBalancePort,
  type PersonalBalanceDeps,
} from "@/personal-balance/application/personal-balance-port";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { createSavingsPort } from "@/savings/application/savings-port";
import type { SavingsPortV1 } from "@/savings/contracts/savings-port.v1";
import {
  type InMemoryStore,
  inMemoryBalanceSummary,
  inMemoryIncomeSources,
  inMemoryIncomeSplit,
  inMemoryRepositories,
  inMemorySavings,
  inMemoryStartingWealth,
} from "./in-memory";
import { ANA, BETO, CAIO, createSplitWorld, DAVI, type SplitWorld } from "./income-split-harness";

export { ANA, BETO, CAIO, DAVI };

export type ExpenseOwnership =
  | { ownership: "split" }
  | { ownership: "author" }
  | { ownership: "member"; ownerMembershipId: string };

export interface BalanceWorld extends SplitWorld {
  /** The dependencies of the PersonalBalance port of `personId`, each one replaceable. */
  balanceDeps: (personId: string) => PersonalBalanceDeps;
  balancePort: (personId: string) => ReturnType<typeof createPersonalBalancePort>;
  splitPort: (personId: string) => ReturnType<typeof createIncomeSplitPort>;
  /** Intent 261206, U6: the Savings port of `personId` over the store. */
  savingsPort: (personId: string) => SavingsPortV1;
  /** The starting wealth written at `month` (the start month is the month of the write). */
  wealthAt: (personId: string, month: MonthRef, amountCents: number) => Promise<void>;
  /** An expense of `personId` in `organizerId`, recorded by the Ledger's use case. */
  expense: (
    personId: string,
    organizerId: string,
    input: { amountCents: number; occurredOn: string; ownership?: ExpenseOwnership },
  ) => Promise<string>;
  /** The consent of `personId` in Casa (BR3.1 of U6). */
  consent: (personId: string) => Promise<void>;
}

export async function createBalanceWorld(
  now = "2026-11-20T15:00:00.000Z",
  options: { withDavi?: boolean } = {},
): Promise<BalanceWorld> {
  const world = await createSplitWorld(now, options);
  const { store } = world;

  function splitPort(personId: string) {
    const base = world.depsFor(personId);
    return createIncomeSplitPort({
      split: inMemoryIncomeSplit(store, personId).split,
      // As the composition: the series of her active organizers before the split totals.
      ensureMonths: async (month) => {
        const mine = await base.organizers.listMyOrganizers();
        if (!mine.ok) return;
        for (const organizer of mine.value)
          await base.ledger.ensureMonth(organizer.organizerId, month);
      },
      now: store.now,
    });
  }

  function balanceDeps(personId: string): PersonalBalanceDeps {
    const base = world.depsFor(personId);
    return {
      wealth: inMemoryStartingWealth(store, personId),
      income: createPersonalIncomePort({
        sources: inMemoryIncomeSources(store, personId),
        now: store.now,
      }),
      ledger: base.ledger,
      split: splitPort(personId),
      organizers: base.organizers,
      summary: inMemoryBalanceSummary(store, personId),
      savings: savingsPort(personId),
      now: store.now,
    };
  }

  function savingsPort(personId: string): SavingsPortV1 {
    return createSavingsPort({ repository: inMemorySavings(store, personId) });
  }

  return {
    ...world,
    balanceDeps,
    balancePort: (personId) => createPersonalBalancePort(balanceDeps(personId)),
    savingsPort,
    splitPort,
    wealthAt: async (personId, month, amountCents) => {
      const current = store.now();
      world.setNow(`${month}-10T15:00:00.000Z`);
      await inMemoryStartingWealth(store, personId).save(amountCents);
      world.setNow(current.toISOString());
    },
    expense: async (personId, organizerId, input) => {
      const deps = world.depsFor(personId).deps;
      const category = store.categories.find(
        (c) => c.organizerId === organizerId && c.kind === "expense",
      )!.categoryId;
      const result = await recordTransaction(
        {
          organizerId,
          amountCents: input.amountCents,
          categoryId: category,
          occurredOn: input.occurredOn,
          idempotencyKey: crypto.randomUUID(),
          ...(input.ownership ? { ownership: input.ownership } : {}),
        },
        deps,
      );
      if (!result.ok) throw new Error(`expense refused: ${JSON.stringify(result.error)}`);
      return result.value.transactionId;
    },
    consent: async (personId) => {
      await giveConsent({ organizerId: world.casa }, world.splitDeps(personId));
    },
  };
}

/**
 * The U4 ports of `personId` over any in-memory store (the equivalence test fills one from the
 * database, NFR8.8), wired as balanceDepsFor wires them over the person's transaction.
 */
export function balancePortsOver(
  store: InMemoryStore,
  personId: string,
  options: { withoutSummary?: boolean } = {},
) {
  const repos = inMemoryRepositories(store, personId);
  const organizers = createOrganizersPort({
    personId,
    organizers: repos.organizers,
    memberships: repos.memberships,
    invitations: repos.invitations,
    now: store.now,
  });
  const ledger = createLedgerPort({
    organizers,
    transactions: repos.transactions,
    series: repos.series,
    now: store.now,
  });
  const income = createPersonalIncomePort({
    sources: inMemoryIncomeSources(store, personId),
    now: store.now,
  });
  const incomeSplit = createIncomeSplitPort({
    split: inMemoryIncomeSplit(store, personId).split,
    now: store.now,
  });
  const savings = createSavingsPort({ repository: inMemorySavings(store, personId) });
  const personalBalance = createPersonalBalancePort({
    wealth: inMemoryStartingWealth(store, personId),
    income,
    ledger,
    split: incomeSplit,
    organizers,
    summary: options.withoutSummary ? undefined : inMemoryBalanceSummary(store, personId),
    savings,
    now: store.now,
  });
  return { organizers, ledger, income, incomeSplit, personalBalance };
}
