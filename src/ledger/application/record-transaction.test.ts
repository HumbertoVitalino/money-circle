import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCategoriesPort } from "@/categories/application/categories-port";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories, type InMemoryStore } from "@/testing/in-memory";
import { createLedgerPort } from "./ledger-port";
import { recordTransaction } from "./record-transaction";

const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";

afterEach(() => {
  vi.useRealTimers();
});

function servicesFor(store: InMemoryStore, personId: string) {
  const repos = inMemoryRepositories(store, personId);
  const organizers = createOrganizersPort({
    personId,
    organizers: repos.organizers,
    memberships: repos.memberships,
  });
  const categories = createCategoriesPort({ organizers, categories: repos.categories });
  const ledger = createLedgerPort({ organizers, transactions: repos.transactions });
  const record = (input: {
    organizerId: string;
    amountCents: number;
    categoryId: string;
    idempotencyKey: string;
  }) => recordTransaction(input, { organizers, categories, transactions: repos.transactions });
  return { record, ledger };
}

async function setup() {
  const store = createInMemoryStore();
  await activateInMemory(store, {
    personId: ANA,
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  });
  await activateInMemory(store, {
    personId: BETO,
    verifiedEmail: "beto@exemplo.com",
    displayName: "Beto",
  });
  const organizerId = store.organizers.find((o) => o.personalOwnerId === ANA)!.id;
  const category = (name: string) =>
    store.categories.find(
      (c) => c.organizerId === organizerId && c.name === name && c.kind === "expense",
    )!.categoryId;
  return { store, organizerId, category };
}

describe("recordTransaction (F4)", () => {
  it("records an expense with the author membership and marks the organizer as last used", async () => {
    const { store, organizerId, category } = await setup();
    const result = await servicesFor(store, ANA).record({
      organizerId,
      amountCents: 5000,
      categoryId: category("Alimentação"),
      idempotencyKey: randomUUID(),
    });
    const membership = store.memberships.find((m) => m.personId === ANA)!;
    expect(result).toMatchObject({
      ok: true,
      value: {
        kind: "expense",
        amountCents: 5000,
        organizerId,
        authorMembershipId: membership.id,
        description: null,
        splitMode: null,
        recurring: false,
        installment: null,
      },
    });
    expect(membership.lastUsedAt).not.toBeNull();
  });

  it("uses today's date in Brasília: 23h30 of 30/11 is recorded on 30/11 (BR4.4)", async () => {
    const { store, organizerId, category } = await setup();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T02:30:00.000Z"));
    const result = await servicesFor(store, ANA).record({
      organizerId,
      amountCents: 1990,
      categoryId: category("Mercado"),
      idempotencyKey: randomUUID(),
    });
    expect(result.ok && result.value.occurredOn).toBe("2026-11-30");
  });

  it("returns the same transaction for a repeated key with the same data (BR4.6)", async () => {
    const { store, organizerId, category } = await setup();
    const input = {
      organizerId,
      amountCents: 5000,
      categoryId: category("Alimentação"),
      idempotencyKey: randomUUID(),
    };
    const first = await servicesFor(store, ANA).record(input);
    const second = await servicesFor(store, ANA).record(input);
    expect(second).toEqual(first);
    expect(store.transactions).toHaveLength(1);
  });

  it("answers CONFLICT for a repeated key with different data", async () => {
    const { store, organizerId, category } = await setup();
    const input = {
      organizerId,
      amountCents: 5000,
      categoryId: category("Alimentação"),
      idempotencyKey: randomUUID(),
    };
    await servicesFor(store, ANA).record(input);
    const changed = await servicesFor(store, ANA).record({ ...input, amountCents: 6000 });
    expect(changed).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "transaction.idempotencyConflict" },
    });
    expect(store.transactions).toHaveLength(1);
  });

  it("answers NOT_FOUND to a non-member and writes nothing (BR2.2)", async () => {
    const { store, organizerId, category } = await setup();
    const result = await servicesFor(store, BETO).record({
      organizerId,
      amountCents: 5000,
      categoryId: category("Alimentação"),
      idempotencyKey: randomUUID(),
    });
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(store.transactions).toHaveLength(0);
  });

  it("refuses a zero amount, an invalid category and an invalid key, in this order", async () => {
    const { store, organizerId, category } = await setup();
    const services = servicesFor(store, ANA);
    const valid = {
      organizerId,
      amountCents: 5000,
      categoryId: category("Alimentação"),
      idempotencyKey: randomUUID(),
    };
    expect(
      await services.record({ ...valid, categoryId: randomUUID(), amountCents: 0 }),
    ).toMatchObject({
      error: { reason: "category.invalid" },
    });
    expect(await services.record({ ...valid, amountCents: 0 })).toMatchObject({
      error: { reason: "amount.zero" },
    });
    expect(await services.record({ ...valid, idempotencyKey: "x" })).toMatchObject({
      error: { reason: "idempotencyKey.invalid" },
    });
    expect(store.transactions).toHaveLength(0);
  });
});

describe("listMonthTransactions (BR4.8)", () => {
  it("lists the month most recent first, 50 per page, with a cursor", async () => {
    const { store, organizerId, category } = await setup();
    const services = servicesFor(store, ANA);
    vi.useFakeTimers({ toFake: ["Date"] });
    for (let day = 1; day <= 3; day += 1) {
      vi.setSystemTime(new Date(`2026-11-0${day}T15:00:00.000Z`));
      for (let i = 0; i < 20; i += 1) {
        await services.record({
          organizerId,
          amountCents: 100 + i,
          categoryId: category("Mercado"),
          idempotencyKey: randomUUID(),
        });
      }
    }
    vi.setSystemTime(new Date("2026-12-01T15:00:00.000Z"));
    await services.record({
      organizerId,
      amountCents: 999,
      categoryId: category("Mercado"),
      idempotencyKey: randomUUID(),
    });

    const first = await services.ledger.listMonthTransactions(organizerId, "2026-11", {
      limit: 50,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.items).toHaveLength(50);
    expect(first.value.items[0]?.occurredOn).toBe("2026-11-03");
    expect(first.value.items[0]?.amountCents).toBe(119);
    expect(first.value.nextCursor).not.toBeNull();

    const second = await services.ledger.listMonthTransactions(organizerId, "2026-11", {
      cursor: first.value.nextCursor ?? undefined,
      limit: 50,
    });
    expect(second.ok && second.value.items).toHaveLength(10);
    expect(second.ok && second.value.nextCursor).toBeNull();
    expect(second.ok && second.value.items.at(-1)?.occurredOn).toBe("2026-11-01");
  });

  it("refuses a malformed month or cursor and a non-member", async () => {
    const { store, organizerId } = await setup();
    const ledger = servicesFor(store, ANA).ledger;
    expect(await ledger.listMonthTransactions(organizerId, "2026-13", { limit: 50 })).toMatchObject(
      {
        error: { code: "VALIDATION", reason: "month.invalid" },
      },
    );
    expect(
      await ledger.listMonthTransactions(organizerId, "2026-11", { cursor: "x", limit: 50 }),
    ).toMatchObject({
      error: { code: "VALIDATION", reason: "cursor.invalid" },
    });
    expect(
      await servicesFor(store, BETO).ledger.listMonthTransactions(organizerId, "2026-11", {
        limit: 50,
      }),
    ).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("returns an empty month without a cursor", async () => {
    const { store, organizerId } = await setup();
    expect(
      await servicesFor(store, ANA).ledger.listMonthTransactions(organizerId, "2026-11", {
        limit: 50,
      }),
    ).toEqual({
      ok: true,
      value: { items: [], nextCursor: null },
    });
  });
});
