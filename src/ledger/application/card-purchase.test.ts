import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCard, ANA, BETO, CAIO, createLedgerWorld, shareCard } from "@/testing/ledger-harness";
import { editTransaction, loadForEdit } from "./edit-transaction";
import { recordTransaction, type RecordTransactionInput } from "./record-transaction";

// Intent 261206, U5 (F7 to F9, BR3.1 to BR3.6): the purchase without installments on a card, its
// invoice month and the month it counts in, over the in-memory doubles. Clock: 2026-11-20.

async function setup() {
  const w = await createLedgerWorld();
  const mercado = w.category(w.casa, "Mercado");
  const record = (personId: string, input: Partial<RecordTransactionInput>) =>
    recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 5_000,
        categoryId: mercado,
        idempotencyKey: randomUUID(),
        occurredOn: "2026-11-10",
        ...input,
      },
      w.depsFor(personId).deps,
    );
  return { w, mercado, record };
}

describe("a purchase without installments on a card (F7, BR3.1, BR3.4)", () => {
  it("counts in the invoice month: after the closing day, in the next month", async () => {
    const { w, record } = await setup();
    const cardId = await addCard(w, ANA, { closingDay: 5 });
    const after = await record(ANA, { cardId, occurredOn: "2026-11-10" });
    const before = await record(ANA, { cardId, occurredOn: "2026-11-03" });
    expect(after).toMatchObject({ ok: true, value: { card: { cardId, invoiceMonth: "2026-12" } } });
    expect(before).toMatchObject({
      ok: true,
      value: { card: { cardId, invoiceMonth: "2026-11" } },
    });

    const ledger = w.depsFor(ANA).ledger;
    expect(await ledger.getMonthTotals(w.casa, "2026-11")).toMatchObject({
      ok: true,
      value: { expenseCents: 5_000 },
    });
    expect(await ledger.getMonthTotals(w.casa, "2026-12")).toMatchObject({
      ok: true,
      value: { expenseCents: 5_000 },
    });
    const december = await ledger.listMonthExpenses(w.casa, "2026-12", { limit: 50 });
    expect(december.ok && december.value.items.map((i) => i.card)).toEqual([
      { cardId, invoiceMonth: "2026-12" },
    ]);
  });

  it("takes a card shared with her, and refuses one she does not use", async () => {
    const { w, record } = await setup();
    const anas = await addCard(w, ANA, { closingDay: 25 });
    expect(await record(CAIO, { cardId: anas })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "cardId", reason: "card.unusable" }] },
    });
    await shareCard(w, ANA, anas, CAIO);
    expect(await record(CAIO, { cardId: anas })).toMatchObject({
      ok: true,
      value: { card: { cardId: anas, invoiceMonth: "2026-11" } },
    });
    const betos = await addCard(w, BETO);
    expect(await record(ANA, { cardId: betos })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(await record(ANA, { cardId: "nubank" })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "cardId", reason: "card.invalid" }] },
    });
  });

  it("never puts a card on a recurring expense, and a retry with another card is a conflict", async () => {
    const { w, record } = await setup();
    const cardId = await addCard(w, ANA);
    expect(await record(ANA, { cardId, recurring: true })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "cardId", reason: "card.notRecurring" }] },
    });
    const key = randomUUID();
    const first = await record(ANA, { cardId, idempotencyKey: key });
    expect(first.ok).toBe(true);
    expect(await record(ANA, { cardId, idempotencyKey: key })).toEqual(first);
    const other = await addCard(w, ANA, { name: "Inter" });
    expect(await record(ANA, { cardId: other, idempotencyKey: key })).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
  });

  it("puts the installments of a purchase on a card shared with her, with its closing day", async () => {
    const { w, record } = await setup();
    const anas = await addCard(w, ANA, { closingDay: 25 });
    await shareCard(w, ANA, anas, CAIO);
    const bought = await record(CAIO, {
      amountCents: 30_000,
      installments: { cardId: anas, count: 3 },
    });
    expect(bought.ok).toBe(true);
    const installments = w.store.transactions.filter((t) => t.installmentPurchaseId !== null);
    expect(installments.map((t) => [t.cardId, t.invoiceMonth])).toEqual([
      [anas, "2026-11"],
      [anas, "2026-12"],
      [anas, "2027-01"],
    ]);
    expect(w.store.purchases[0]?.closingDayUsed).toBe(25);
  });
});

describe("the card in the edit screen (F9, BR3.1)", () => {
  it("adds, moves the date of and takes off the card of a single purchase", async () => {
    const { w, mercado, record } = await setup();
    const cardId = await addCard(w, ANA, { closingDay: 5 });
    const plain = await record(ANA, { occurredOn: "2026-11-03" });
    if (!plain.ok) throw new Error("setup");
    const edit = (changes: { occurredOn?: string; cardId?: unknown }) =>
      editTransaction(
        {
          organizerId: w.casa,
          transactionId: plain.value.transactionId,
          amountCents: 5_000,
          categoryId: mercado,
          occurredOn: changes.occurredOn ?? "2026-11-03",
          description: null,
          ...("cardId" in changes ? { cardId: changes.cardId } : {}),
        },
        w.depsFor(ANA).deps,
      );
    expect(await edit({ cardId })).toMatchObject({
      ok: true,
      value: { card: { cardId, invoiceMonth: "2026-11" } },
    });
    // A new date by a member who does not use the card: the card's closing day again.
    const caio = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: plain.value.transactionId,
        amountCents: 5_000,
        categoryId: mercado,
        occurredOn: "2026-11-10",
        description: null,
      },
      w.depsFor(CAIO).deps,
    );
    expect(caio).toMatchObject({ ok: true, value: { card: { cardId, invoiceMonth: "2026-12" } } });
    expect(await edit({ occurredOn: "2026-11-10", cardId: null })).toMatchObject({
      ok: true,
      value: { card: null },
    });
    const loaded = await loadForEdit(
      { organizerId: w.casa, transactionId: plain.value.transactionId },
      w.depsFor(ANA).deps,
    );
    expect(loaded.ok && loaded.value.transaction.card).toBeNull();
  });

  it("refuses a card she does not use and a card on an occurrence of a series", async () => {
    const { w, mercado, record } = await setup();
    const betos = await addCard(w, BETO);
    const anas = await addCard(w, ANA);
    const plain = await record(ANA, {});
    const series = await record(ANA, { recurring: true });
    if (!plain.ok || !series.ok) throw new Error("setup");
    const edit = (transactionId: string, cardId: string) =>
      editTransaction(
        {
          organizerId: w.casa,
          transactionId,
          amountCents: 5_000,
          categoryId: mercado,
          occurredOn: "2026-11-10",
          description: null,
          cardId,
        },
        w.depsFor(ANA).deps,
      );
    expect(await edit(plain.value.transactionId, betos)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "cardId", reason: "card.unusable" }] },
    });
    expect(await edit(series.value.transactionId, anas)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "cardId", reason: "card.notRecurring" }] },
    });
  });
});
