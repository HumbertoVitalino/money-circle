import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCategoriesPort } from "@/categories/application/categories-port";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories, type InMemoryStore } from "@/testing/in-memory";
import { addCard, createLedgerWorld } from "@/testing/ledger-harness";
import { createLedgerPort } from "./ledger-port";
import { recordTransaction, type RecordTransactionInput } from "./record-transaction";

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
    invitations: repos.invitations,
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
        amountCents: 5000,
        organizerId,
        authorMembershipId: membership.id,
        description: null,
        ownership: null,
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

describe("full record of U4 (F1, BR14.1–BR14.3, BR15.1, BR17.1)", () => {
  async function u4() {
    const world = await createLedgerWorld("2026-11-20T15:00:00.000Z");
    const ana = world.depsFor(ANA).deps;
    const record = (input: Partial<RecordTransactionInput> = {}) =>
      recordTransaction(
        {
          organizerId: world.pessoal,
          amountCents: 5000,
          categoryId: world.category(world.pessoal, "Alimentação"),
          idempotencyKey: randomUUID(),
          ...input,
        },
        ana,
      );
    return { world, record, ana };
  }

  it("records an expense with the date, the description and the chosen organizer made the last used", async () => {
    const { world, record } = await u4();
    const result = await record({
      organizerId: world.casa,
      categoryId: world.category(world.casa, "Moradia"),
      amountCents: 400_000,
      occurredOn: "2026-11-05",
      description: "  Aluguel de novembro  ",
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        occurredOn: "2026-11-05",
        description: "Aluguel de novembro",
        recurring: false,
        installment: null,
      },
    });
    expect(result.ok && "kind" in result.value).toBe(false);
    const anaInCasa = world.store.memberships.find(
      (m) => m.organizerId === world.casa && m.personId === ANA,
    )!;
    expect(anaInCasa.lastUsedAt).not.toBeNull();
  });

  it("refuses an income with VALIDATION and writes nothing (intent 261206 BR4.1, AC1.5.2)", async () => {
    const { world, record } = await u4();
    expect(await record({ organizerId: world.casa, kind: "income" })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "kind.expenseOnly" },
    });
    expect(world.store.transactions).toHaveLength(0);
  });

  it("refuses a date more than 12 months ahead and a recurring start more than 12 months back", async () => {
    const { record } = await u4();
    expect(await record({ occurredOn: "2027-11-21" })).toMatchObject({
      error: { reason: "date.tooFar" },
    });
    expect(await record({ occurredOn: "2025-11-19", recurring: true })).toMatchObject({
      error: { reason: "date.recurringTooOld" },
    });
  });

  it("creates a series whose first occurrence is the recorded transaction (BR15.1)", async () => {
    const { world, record } = await u4();
    const key = randomUUID();
    const result = await record({ recurring: true, occurredOn: "2026-11-10", idempotencyKey: key });
    expect(result).toMatchObject({
      ok: true,
      value: { recurring: true, occurredOn: "2026-11-10" },
    });
    expect(world.store.series).toEqual([
      expect.objectContaining({
        dayOfMonth: 10,
        startMonth: "2026-11",
        lastMaterializedMonth: "2026-11",
        idempotencyKey: key,
      }),
    ]);
    expect(world.store.transactions.filter((t) => t.recurringSeriesId)).toHaveLength(1);
  });

  it("returns the same series for a resend and CONFLICT with other data (BR14.7)", async () => {
    const { world, record } = await u4();
    const input = { recurring: true, occurredOn: "2026-11-10", idempotencyKey: randomUUID() };
    const first = await record(input);
    expect(await record(input)).toEqual(first);
    expect(await record({ ...input, amountCents: 1 })).toMatchObject({
      error: { code: "CONFLICT" },
    });
    expect(world.store.series).toHaveLength(1);
    expect(world.store.transactions).toHaveLength(1);
  });

  it("records a purchase in 24 installments on her own card, once per key (BR17.1, BR17.3)", async () => {
    const { world, record } = await u4();
    const cardId = await addCard(world, ANA, { closingDay: 5 });
    const input = {
      amountCents: 999_999_999,
      occurredOn: "2026-11-10",
      installments: { cardId, count: 24 },
      idempotencyKey: randomUUID(),
    };
    const first = await record(input);
    expect(first).toMatchObject({
      ok: true,
      value: { installment: { number: 1, count: 24 }, occurredOn: "2026-12-10" },
    });
    expect(await record(input)).toEqual(first);
    expect(await record({ ...input, amountCents: 999_999_998 })).toMatchObject({
      error: { code: "CONFLICT" },
    });
    const installments = world.store.transactions.filter((t) => t.installmentPurchaseId);
    expect(installments).toHaveLength(24);
    expect(installments.reduce((sum, t) => sum + t.amountCents, 0)).toBe(999_999_999);
    expect(world.store.purchases[0]).toMatchObject({
      closingDayUsed: 5,
      firstInstallmentMonth: "2026-12",
    });
  });

  it("refuses installments on someone else's card, on income, and with Repetir todo mês", async () => {
    const { world, record } = await u4();
    const betoCard = await addCard(world, BETO);
    const anaCard = await addCard(world, ANA);
    expect(await record({ installments: { cardId: betoCard, count: 3 } })).toMatchObject({
      error: { reason: "installments.card" },
    });
    // Intent 261206: an income is refused before the installments are looked at.
    expect(
      await record({ kind: "income", installments: { cardId: anaCard, count: 3 } }),
    ).toMatchObject({ error: { reason: "kind.expenseOnly" } });
    expect(
      await record({ recurring: true, installments: { cardId: anaCard, count: 3 } }),
    ).toMatchObject({ error: { reason: "installments.notRecurring" } });
    expect(world.store.purchases).toHaveLength(0);
  });

  it("answers NOT_FOUND to a non-member for every kind of record", async () => {
    const { world } = await u4();
    const beto = world.depsFor(BETO).deps;
    for (const extra of [{}, { recurring: true }]) {
      expect(
        await recordTransaction(
          {
            organizerId: world.casa,
            amountCents: 100,
            categoryId: world.category(world.casa, "Moradia"),
            idempotencyKey: randomUUID(),
            ...extra,
          },
          beto,
        ),
      ).toMatchObject({ error: { code: "NOT_FOUND" } });
    }
    expect(world.store.transactions.filter((t) => t.organizerId === world.casa)).toHaveLength(0);
  });
});

describe("listMonthExpenses (BR4.8)", () => {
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

    const first = await services.ledger.listMonthExpenses(organizerId, "2026-11", {
      limit: 50,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.items).toHaveLength(50);
    expect(first.value.items[0]?.occurredOn).toBe("2026-11-03");
    expect(first.value.items[0]?.amountCents).toBe(119);
    expect(first.value.nextCursor).not.toBeNull();

    const second = await services.ledger.listMonthExpenses(organizerId, "2026-11", {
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
    expect(await ledger.listMonthExpenses(organizerId, "2026-13", { limit: 50 })).toMatchObject({
      error: { code: "VALIDATION", reason: "month.invalid" },
    });
    expect(
      await ledger.listMonthExpenses(organizerId, "2026-11", { cursor: "x", limit: 50 }),
    ).toMatchObject({
      error: { code: "VALIDATION", reason: "cursor.invalid" },
    });
    expect(
      await servicesFor(store, BETO).ledger.listMonthExpenses(organizerId, "2026-11", {
        limit: 50,
      }),
    ).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("returns an empty month without a cursor", async () => {
    const { store, organizerId } = await setup();
    expect(
      await servicesFor(store, ANA).ledger.listMonthExpenses(organizerId, "2026-11", {
        limit: 50,
      }),
    ).toEqual({
      ok: true,
      value: { items: [], nextCursor: null },
    });
  });
});
