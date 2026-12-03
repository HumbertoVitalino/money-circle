import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { addCard, ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import {
  editPurchase,
  editTransaction,
  ForwardEditInterruptedError,
  loadForEdit,
} from "./edit-transaction";
import { recordTransaction } from "./record-transaction";

async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const moradia = w.category(w.casa, "Moradia");
  const mercado = w.category(w.casa, "Mercado");
  const record = async (extra: Record<string, unknown> = {}) => {
    const result = await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 200_000,
        categoryId: moradia,
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
    return result.value;
  };
  return { w, moradia, mercado, record };
}

const occurrences = (store: Awaited<ReturnType<typeof world>>["w"]["store"]) =>
  store.transactions
    .filter((t) => t.recurringSeriesId)
    .sort((a, b) => (a.occurrenceMonth ?? "").localeCompare(b.occurrenceMonth ?? ""))
    .map((t) => [t.occurrenceMonth, t.amountCents, t.occurredOn, t.authorMembershipId]);

describe("editTransaction (T6, BR14.5)", () => {
  it("lets any active member change amount, category, date and description of a single one", async () => {
    const { w, mercado, record } = await world();
    const tx = await record();
    const result = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: tx.transactionId,
        amountCents: 12_345,
        categoryId: mercado,
        occurredOn: "2026-03-01",
        description: "Compra do mês",
      },
      w.depsFor(CAIO).deps,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        amountCents: 12_345,
        categoryId: mercado,
        occurredOn: "2026-03-01",
        description: "Compra do mês",
        authorMembershipId: tx.authorMembershipId,
        kind: "expense",
      },
    });
  });

  it("refuses a category of another kind, a date too far and a non-member", async () => {
    const { w, record } = await world();
    const tx = await record();
    const base = {
      organizerId: w.casa,
      transactionId: tx.transactionId,
      amountCents: 100,
      categoryId: w.category(w.casa, "Salário", "income"),
      occurredOn: "2026-03-01",
      description: null,
    };
    expect(await editTransaction(base, w.depsFor(ANA).deps)).toMatchObject({ ok: false });
    expect(
      await editTransaction(
        { ...base, categoryId: tx.categoryId, occurredOn: "2027-03-21" },
        w.depsFor(ANA).deps,
      ),
    ).toMatchObject({ error: { reason: "date.tooFar" } });
    expect(
      await editTransaction({ ...base, categoryId: tx.categoryId }, w.depsFor(BETO).deps),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("editing an occurrence (BR15.3, BR15.4)", () => {
  async function aluguel() {
    const base = await world();
    const first = await base.record({ recurring: true, occurredOn: "2026-01-10" });
    await inMemoryRepositories(base.w.store, ANA).series.ensureMonth(base.w.casa, "2026-05");
    const march = base.w.store.transactions.find((t) => t.occurrenceMonth === "2026-03")!;
    return { ...base, first, march };
  }

  it("só este mês changes only that occurrence, which stays recurring", async () => {
    const { w, moradia, march } = await aluguel();
    const result = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: march.transactionId,
        amountCents: 210_000,
        categoryId: moradia,
        occurredOn: "2026-03-10",
        description: null,
        scope: "only",
      },
      w.depsFor(CAIO).deps,
    );
    expect(result).toMatchObject({ ok: true, value: { recurring: true, amountCents: 210_000 } });
    expect(occurrences(w.store).map((o) => o[1])).toEqual([
      200_000, 200_000, 210_000, 200_000, 200_000,
    ]);
    expect(w.store.series[0]?.amountCents).toBe(200_000);
  });

  it("este e os próximos changes March on, with the new day, and keeps January, February and the author (AC2.10.1)", async () => {
    const { w, moradia, march, first } = await aluguel();
    const result = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: march.transactionId,
        amountCents: 210_000,
        categoryId: moradia,
        occurredOn: "2026-03-31",
        description: null,
        scope: "forward",
      },
      w.depsFor(CAIO).deps,
    );
    expect(result).toMatchObject({ ok: true });
    const author = first.authorMembershipId;
    expect(occurrences(w.store)).toEqual([
      ["2026-01", 200_000, "2026-01-10", author],
      ["2026-02", 200_000, "2026-02-10", author],
      ["2026-03", 210_000, "2026-03-31", author],
      ["2026-04", 210_000, "2026-04-30", author],
      ["2026-05", 210_000, "2026-05-31", author],
    ]);
    expect(w.store.series[0]).toMatchObject({
      amountCents: 210_000,
      dayOfMonth: 31,
      authorMembershipId: author,
      lastMaterializedMonth: "2026-05",
      endMonth: null,
    });
    // The next months written follow the new values.
    await inMemoryRepositories(w.store, CAIO).series.ensureMonth(w.casa, "2026-06");
    expect(occurrences(w.store).at(-1)).toEqual(["2026-06", 210_000, "2026-06-30", author]);
  });

  it("este e os próximos throws, so the whole edit rolls back, when the occurrence update fails after the series was written (NFR9.18)", async () => {
    const { w, moradia, march } = await aluguel();
    const { deps } = w.depsFor(CAIO);
    const failing = { ...deps, transactions: { ...deps.transactions, update: async () => null } };
    await expect(
      editTransaction(
        {
          organizerId: w.casa,
          transactionId: march.transactionId,
          amountCents: 210_000,
          categoryId: moradia,
          occurredOn: "2026-03-10",
          description: null,
          scope: "forward",
        },
        failing,
      ),
    ).rejects.toBeInstanceOf(ForwardEditInterruptedError);
  });

  it("só este mês answers not found, without throwing, when the occurrence update finds no row", async () => {
    const { w, moradia, march } = await aluguel();
    const { deps } = w.depsFor(CAIO);
    const failing = { ...deps, transactions: { ...deps.transactions, update: async () => null } };
    const result = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: march.transactionId,
        amountCents: 210_000,
        categoryId: moradia,
        occurredOn: "2026-03-10",
        description: null,
        scope: "only",
      },
      failing,
    );
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(w.store.series[0]?.amountCents).toBe(200_000);
  });

  it("opens an occurrence with its series' month", async () => {
    const { w, march } = await aluguel();
    expect(
      await loadForEdit(
        { organizerId: w.casa, transactionId: march.transactionId },
        w.depsFor(CAIO).deps,
      ),
    ).toMatchObject({
      ok: true,
      value: { type: "occurrence", occurrenceMonth: "2026-03", startMonth: "2026-01" },
    });
  });
});

describe("editPurchase (BR17.6)", () => {
  async function geladeira() {
    const base = await world();
    const cardId = await addCard(base.w, ANA, { closingDay: 5 });
    const installment = await base.record({
      amountCents: 150_000,
      occurredOn: "2026-03-02",
      installments: { cardId, count: 10 },
    });
    const purchase = base.w.store.purchases[0]!;
    return { ...base, cardId, installment, purchase };
  }

  it("opens the whole purchase from any installment", async () => {
    const { w, installment, cardId } = await geladeira();
    expect(
      await loadForEdit(
        { organizerId: w.casa, transactionId: installment.transactionId },
        w.depsFor(CAIO).deps,
      ),
    ).toMatchObject({
      ok: true,
      value: {
        type: "installment",
        purchase: {
          installmentCount: 10,
          cardId,
          firstMonth: "2026-03",
          lastMonth: "2026-12",
          installmentCents: 15_000,
        },
      },
    });
  });

  it("lets another member change the total and the count, recomputing with the kept closing day", async () => {
    const { w, moradia, purchase } = await geladeira();
    const result = await editPurchase(
      {
        organizerId: w.casa,
        purchaseId: purchase.purchaseId,
        totalAmountCents: 10_000,
        installmentCount: 3,
        purchasedOn: "2026-03-06",
        categoryId: moradia,
        description: "Geladeira",
      },
      w.depsFor(CAIO).deps,
    );
    expect(result).toMatchObject({
      ok: true,
      value: { installmentCount: 3, firstMonth: "2026-04", lastInstallmentCents: 3334 },
    });
    const installments = w.store.transactions.filter((t) => t.installmentPurchaseId);
    expect(installments.map((t) => t.authorMembershipId)).toEqual(
      Array(3).fill(purchase.authorMembershipId),
    );
  });

  it("lets only the card's owner swap the card, which brings its closing day", async () => {
    const { w, moradia, purchase } = await geladeira();
    const caioCard = await addCard(w, CAIO, { closingDay: 1 });
    const anaCard = await addCard(w, ANA, { closingDay: 1 });
    const input = {
      organizerId: w.casa,
      purchaseId: purchase.purchaseId,
      totalAmountCents: 150_000,
      installmentCount: 10,
      purchasedOn: "2026-03-02",
      categoryId: moradia,
      description: null,
    };
    expect(await editPurchase({ ...input, cardId: anaCard }, w.depsFor(CAIO).deps)).toMatchObject({
      error: { reason: "installments.card" },
    });
    expect(await editPurchase({ ...input, cardId: caioCard }, w.depsFor(CAIO).deps)).toMatchObject({
      ok: true,
      value: { cardId: caioCard, firstMonth: "2026-04" },
    });
  });

  it("refuses an installment through editTransaction, and a non-member", async () => {
    const { w, moradia, installment, purchase } = await geladeira();
    expect(
      await editTransaction(
        {
          organizerId: w.casa,
          transactionId: installment.transactionId,
          amountCents: 1,
          categoryId: moradia,
          occurredOn: "2026-03-02",
          description: null,
        },
        w.depsFor(ANA).deps,
      ),
    ).toMatchObject({ error: { reason: "transaction.isInstallment" } });
    expect(
      await editPurchase(
        {
          organizerId: w.casa,
          purchaseId: purchase.purchaseId,
          totalAmountCents: 1000,
          installmentCount: 2,
          purchasedOn: "2026-03-02",
          categoryId: moradia,
          description: null,
        },
        w.depsFor(BETO).deps,
      ),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
