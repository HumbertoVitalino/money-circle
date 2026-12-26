import { describe, expect, it } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { createInMemoryStore, inMemoryIncomeSources } from "@/testing/in-memory";
import { IncomeOfAnotherPersonError, onAccountDeleted } from "./on-account-deleted";

// Intent 261206, U1 (BR5.4, ADR-018): PersonalIncome's reaction to AccountDeleted deletes the
// person's sources and amounts, only hers, and repeating it finds nothing.

const ANA = "1d6e1c55-9b7a-4a4e-8d2f-3c4b5a6d7e8f";
const BETO = "2e7f2d66-ac8b-4b5f-9e30-4d5c6b7e8f90";

async function world() {
  const store = createInMemoryStore();
  store.now = () => new Date("2026-12-10T15:00:00.000Z");
  for (const personId of [ANA, BETO]) {
    store.profiles.push({
      personId,
      displayName: "X",
      email: `${personId}@example.com`,
      activatedAt: new Date(0),
      createdAt: new Date(0),
    });
    const sources = inMemoryIncomeSources(store, personId);
    await sources.create({ name: "Salário", startMonth: "2026-10", amountCents: 500_000 });
    await sources.create({ name: "Bico", startMonth: "2026-12", amountCents: 1_000 });
  }
  return store;
}

const deleted = (personId: string) => createEvent("AccountDeleted", { personId });

describe("onAccountDeleted (BR5.4, contract 15)", () => {
  it("deletes every source and amount of the person, only hers; repeating finds nothing", async () => {
    const store = await world();
    const sources = inMemoryIncomeSources(store, ANA, { accountDeleting: () => true });
    await onAccountDeleted(deleted(ANA), { sources });
    await onAccountDeleted(deleted(ANA), { sources });
    expect(store.incomeSources.map((s) => s.personId)).toEqual([BETO, BETO]);
    expect(store.incomeAmounts).toHaveLength(2);
  });

  it("refuses an event about another person, deleting nothing", async () => {
    const store = await world();
    const sources = inMemoryIncomeSources(store, ANA, { accountDeleting: () => true });
    await expect(onAccountDeleted(deleted(BETO), { sources })).rejects.toBeInstanceOf(
      IncomeOfAnotherPersonError,
    );
    expect(store.incomeSources).toHaveLength(4);
  });

  it("is refused with 42501 outside an account deletion, deleting nothing", async () => {
    const store = await world();
    await expect(
      onAccountDeleted(deleted(ANA), { sources: inMemoryIncomeSources(store, ANA) }),
    ).rejects.toMatchObject({ code: "42501" });
    expect(store.incomeSources).toHaveLength(4);
    expect(store.incomeAmounts).toHaveLength(4);
  });
});
