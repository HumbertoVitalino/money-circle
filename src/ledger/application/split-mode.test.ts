import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  addCard,
  ANA,
  BETO,
  CAIO,
  createLedgerWorld,
  type LedgerWorld,
} from "@/testing/ledger-harness";
import { changeSplitMode } from "./change-split-mode";
import { editPurchase, editTransaction } from "./edit-transaction";
import { recordTransaction, type RecordTransactionInput } from "./record-transaction";

// U6, BR20.7, FR8.4, AC5.3.1, AC5.3.2, AC2.9.3: the split mark of the Ledger.

function record(w: LedgerWorld, input: Partial<RecordTransactionInput>, personId = ANA) {
  const organizerId = input.organizerId ?? w.casa;
  return recordTransaction(
    {
      organizerId,
      amountCents: 10_000,
      categoryId: w.category(organizerId, organizerId === w.casa ? "Moradia" : "Alimentação"),
      idempotencyKey: randomUUID(),
      ...input,
    },
    w.depsFor(personId).deps,
  );
}

describe("recording (BR20.7, AC5.3.1)", () => {
  it("an expense of a shared organizer is split by default; the author may choose individual", async () => {
    const w = await createLedgerWorld();
    expect(await record(w, {})).toMatchObject({ ok: true, value: { splitMode: "split" } });
    expect(await record(w, { splitMode: "individual" })).toMatchObject({
      ok: true,
      value: { splitMode: "individual" },
    });
  });

  it("incomes and Pessoal have no mark, and asking for one there is refused", async () => {
    const w = await createLedgerWorld();
    const salary = { kind: "income" as const, categoryId: w.category(w.casa, "Salário", "income") };
    expect(await record(w, salary)).toMatchObject({ ok: true, value: { splitMode: null } });
    expect(await record(w, { ...salary, splitMode: "split" })).toMatchObject({
      error: { reason: "splitMode.notAllowed" },
    });
    expect(await record(w, { organizerId: w.pessoal })).toMatchObject({
      ok: true,
      value: { splitMode: null },
    });
    expect(await record(w, { organizerId: w.pessoal, splitMode: "individual" })).toMatchObject({
      error: { reason: "splitMode.notAllowed" },
    });
    expect(await record(w, { splitMode: "half" as unknown as "split" })).toMatchObject({
      error: { reason: "splitMode.invalid" },
    });
  });

  it("a series passes the mark to every occurrence and a purchase to every installment (AC2.9.3)", async () => {
    const w = await createLedgerWorld();
    await record(w, { recurring: true, occurredOn: "2026-09-10", splitMode: "individual" });
    await w.depsFor(CAIO).ledger.ensureMonth(w.casa, "2026-11");
    const occurrences = w.store.transactions.filter((t) => t.recurringSeriesId);
    expect(occurrences.map((t) => t.splitMode)).toEqual(["individual", "individual", "individual"]);

    const cardId = await addCard(w, ANA);
    await record(w, { amountCents: 30_000, installments: { cardId, count: 3 } });
    const installments = w.store.transactions.filter((t) => t.installmentPurchaseId);
    expect(installments.map((t) => t.splitMode)).toEqual(["split", "split", "split"]);
  });
});

describe("editing (BR20.7, T6)", () => {
  it("any member changes the mark with the edit; 'este e os próximos' changes the series", async () => {
    const w = await createLedgerWorld();
    await record(w, { recurring: true, occurredOn: "2026-09-10" });
    await w.depsFor(ANA).ledger.ensureMonth(w.casa, "2026-11");
    const october = w.store.transactions.find((t) => t.occurrenceMonth === "2026-10")!;
    const edited = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: october.transactionId,
        amountCents: october.amountCents,
        categoryId: october.categoryId,
        occurredOn: october.occurredOn,
        description: null,
        scope: "forward",
        splitMode: "individual",
      },
      w.depsFor(CAIO).deps,
    );
    expect(edited).toMatchObject({ ok: true, value: { splitMode: "individual" } });
    const byMonth = Object.fromEntries(
      w.store.transactions.map((t) => [t.occurrenceMonth, t.splitMode]),
    );
    expect(byMonth).toEqual({
      "2026-09": "split",
      "2026-10": "individual",
      "2026-11": "individual",
    });
    expect(w.store.series[0]!.splitMode).toBe("individual");
  });

  it("an edit without the mark keeps it, and a purchase passes a new mark to its installments", async () => {
    const w = await createLedgerWorld();
    const single = await record(w, { splitMode: "individual" });
    if (!single.ok) throw new Error("setup");
    const kept = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: single.value.transactionId,
        amountCents: 20_000,
        categoryId: single.value.categoryId,
        occurredOn: single.value.occurredOn,
        description: null,
      },
      w.depsFor(ANA).deps,
    );
    expect(kept).toMatchObject({
      ok: true,
      value: { amountCents: 20_000, splitMode: "individual" },
    });

    const cardId = await addCard(w, ANA);
    await record(w, { amountCents: 30_000, installments: { cardId, count: 3 } });
    const purchase = w.store.purchases[0]!;
    const saved = await editPurchase(
      {
        organizerId: w.casa,
        purchaseId: purchase.purchaseId,
        totalAmountCents: 30_000,
        installmentCount: 3,
        purchasedOn: purchase.purchasedOn,
        categoryId: purchase.categoryId,
        description: null,
        splitMode: "individual",
      },
      w.depsFor(CAIO).deps,
    );
    expect(saved.ok).toBe(true);
    const marks = w.store.transactions
      .filter((t) => t.installmentPurchaseId)
      .map((t) => t.splitMode);
    expect(marks).toEqual(["individual", "individual", "individual"]);
  });
});

describe("changeSplitMode, the mark alone (transaction.split_mode)", () => {
  it("changes a single transaction, or a whole purchase from one of its installments", async () => {
    const w = await createLedgerWorld();
    const single = await record(w, {});
    if (!single.ok) throw new Error("setup");
    const deps = w.depsFor(CAIO).deps;
    expect(
      await changeSplitMode(
        { organizerId: w.casa, transactionId: single.value.transactionId, splitMode: "individual" },
        deps,
      ),
    ).toMatchObject({ ok: true, value: { splitMode: "individual" } });

    const cardId = await addCard(w, ANA);
    const first = await record(w, { amountCents: 30_000, installments: { cardId, count: 3 } });
    if (!first.ok) throw new Error("setup");
    await changeSplitMode(
      { organizerId: w.casa, transactionId: first.value.transactionId, splitMode: "individual" },
      deps,
    );
    expect(w.store.purchases[0]!.splitMode).toBe("individual");
    expect(
      w.store.transactions.filter((t) => t.installmentPurchaseId).map((t) => t.splitMode),
    ).toEqual(["individual", "individual", "individual"]);
  });

  it("refuses Pessoal, an income, a missing mark and answers NOT_FOUND to a non-member", async () => {
    const w = await createLedgerWorld();
    const personal = await record(w, { organizerId: w.pessoal });
    const income = await record(w, {
      kind: "income",
      categoryId: w.category(w.casa, "Salário", "income"),
    });
    const expense = await record(w, {});
    if (!personal.ok || !income.ok || !expense.ok) throw new Error("setup");
    const deps = w.depsFor(ANA).deps;
    expect(
      await changeSplitMode(
        { organizerId: w.pessoal, transactionId: personal.value.transactionId, splitMode: "split" },
        deps,
      ),
    ).toMatchObject({ error: { reason: "splitMode.notAllowed" } });
    expect(
      await changeSplitMode(
        { organizerId: w.casa, transactionId: income.value.transactionId, splitMode: "split" },
        deps,
      ),
    ).toMatchObject({ error: { reason: "splitMode.notAllowed" } });
    expect(
      await changeSplitMode(
        { organizerId: w.casa, transactionId: expense.value.transactionId, splitMode: null },
        deps,
      ),
    ).toMatchObject({ error: { reason: "splitMode.invalid" } });
    expect(
      await changeSplitMode(
        { organizerId: w.casa, transactionId: expense.value.transactionId, splitMode: "split" },
        w.depsFor(BETO).deps,
      ),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
