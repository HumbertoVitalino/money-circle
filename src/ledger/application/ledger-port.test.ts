import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCard, ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { recordTransaction } from "./record-transaction";

async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const record = async (extra: Record<string, unknown>, organizerId = w.casa) => {
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 10_000,
        categoryId: w.category(organizerId, organizerId === w.casa ? "Moradia" : "Alimentação"),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
    return result.value;
  };
  return { w, record };
}

describe("ensureMonth (BR15.6, contract 3)", () => {
  it("writes the missing occurrences once and reports how many (month.ensure)", async () => {
    const { w, record } = await world();
    await record({ recurring: true, occurredOn: "2026-01-31" });
    const caio = w.depsFor(CAIO);
    expect(await caio.ledger.ensureMonth(w.casa, "2026-04")).toEqual({
      ok: true,
      value: undefined,
    });
    expect(caio.ensured).toEqual([{ written: 3 }]);
    expect(await caio.ledger.ensureMonth(w.casa, "2026-04")).toMatchObject({ ok: true });
    // The cheap check finds nothing behind: the database function is not called again.
    expect(caio.ensured).toHaveLength(1);
    const dates = w.store.transactions.map((t) => t.occurredOn).sort();
    expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("writes nothing more than 12 months ahead, and refuses a malformed month or a non-member", async () => {
    const { w, record } = await world();
    await record({ recurring: true, occurredOn: "2026-03-10" });
    const ana = w.depsFor(ANA).ledger;
    expect(await ana.ensureMonth(w.casa, "2027-04")).toMatchObject({ ok: true });
    expect(w.store.transactions).toHaveLength(1);
    expect(await ana.ensureMonth(w.casa, "2026-3")).toMatchObject({
      error: { reason: "month.invalid" },
    });
    expect(await w.depsFor(BETO).ledger.ensureMonth(w.casa, "2026-03")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("totals and export (BR14.9, BR15.8)", () => {
  async function filled() {
    const base = await world();
    const { w, record } = base;
    await record({ occurredOn: "2026-03-05", amountCents: 1_000 });
    await record({
      kind: "income",
      categoryId: w.category(w.casa, "Salário", "income"),
      occurredOn: "2026-03-06",
      amountCents: 400_000,
    });
    await record({ recurring: true, occurredOn: "2026-01-10", amountCents: 200_000 });
    const cardId = await addCard(w, ANA, { closingDay: 31 });
    await record({
      categoryId: w.category(w.casa, "Mercado"),
      occurredOn: "2026-03-07",
      amountCents: 30_000,
      installments: { cardId, count: 3 },
    });
    return base;
  }

  it("ensures the month and sums by kind and by category, every kind of transaction included", async () => {
    const { w } = await filled();
    const ledger = w.depsFor(CAIO).ledger;
    expect(await ledger.getMonthTotals(w.casa, "2026-03")).toEqual({
      ok: true,
      value: { incomeCents: 400_000, expenseCents: 1_000 + 200_000 + 10_000 },
    });
    expect(await ledger.getMonthExpensesByCategory(w.casa, "2026-03")).toEqual({
      ok: true,
      value: [
        { categoryId: w.category(w.casa, "Moradia"), totalCents: 201_000 },
        { categoryId: w.category(w.casa, "Mercado"), totalCents: 10_000 },
      ],
    });
  });

  it("gives one entry per month of the range, zeros included, and refuses an inverted range", async () => {
    const { w } = await filled();
    const ledger = w.depsFor(ANA).ledger;
    const result = await ledger.getMonthlyTotals(w.casa, "2025-12", "2026-05");
    expect(result.ok && result.value.map((m) => [m.month, m.expenseCents])).toEqual([
      ["2025-12", 0],
      ["2026-01", 200_000],
      ["2026-02", 200_000],
      ["2026-03", 211_000],
      ["2026-04", 210_000],
      ["2026-05", 210_000],
    ]);
    expect(await ledger.getMonthlyTotals(w.casa, "2026-05", "2026-01")).toMatchObject({
      error: { reason: "range.inverted" },
    });
    expect(await ledger.getMonthlyTotals(w.casa, "2016-01", "2026-01")).toMatchObject({
      error: { reason: "range.tooLong" },
    });
  });

  it("exports with the marks after ensuring each organizer's current month, never a non-member's", async () => {
    const { w, record } = await filled();
    await record({ occurredOn: "2026-02-01" }, w.pessoal);
    const ledger = w.depsFor(ANA).ledger;
    const exported = await ledger.listTransactionsForExport(
      [w.casa, w.pessoal],
      "2026-01",
      "2026-03",
    );
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    expect(exported.value.filter((t) => t.recurring).map((t) => t.occurredOn)).toEqual([
      "2026-01-10",
      "2026-02-10",
      "2026-03-10",
    ]);
    expect(exported.value.filter((t) => t.installment).map((t) => t.installment)).toEqual([
      { number: 1, count: 3 },
    ]);
    expect(exported.value.some((t) => t.organizerId === w.pessoal)).toBe(true);
    expect(
      await w
        .depsFor(CAIO)
        .ledger.listTransactionsForExport([w.casa, w.pessoal], "2026-01", "2026-03"),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("U6: sums the split expenses of the ensured month, after the membership check (BR20.8)", async () => {
    const { w, record } = await filled();
    await record({ occurredOn: "2026-03-08", amountCents: 5_000, splitMode: "individual" });
    // 1.000 + the series' 200.000 + the first installment's 10.000; incomes and individual ones
    // never enter (AC5.3.2).
    expect(await w.depsFor(ANA).ledger.getSplitExpensesTotal(w.casa, "2026-03")).toEqual({
      ok: true,
      value: { totalCents: 211_000 },
    });
    expect(await w.depsFor(ANA).ledger.getSplitExpensesTotal(w.pessoal, "2026-03")).toEqual({
      ok: true,
      value: { totalCents: 0 },
    });
    expect(await w.depsFor(BETO).ledger.getSplitExpensesTotal(w.casa, "2026-03")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("U5: gives the first and last month of the organizers, future dates included (BR19.8)", async () => {
    const { w, record } = await filled();
    await record({ occurredOn: "2025-07-02" }, w.pessoal);
    await record({ occurredOn: "2027-02-01" });
    const ledger = w.depsFor(ANA).ledger;
    expect(await ledger.getTransactionMonthRange([w.casa, w.pessoal, w.casa])).toEqual({
      ok: true,
      value: { first: "2025-07", last: "2027-02" },
    });
    expect(await ledger.getTransactionMonthRange([w.pessoal])).toEqual({
      ok: true,
      value: { first: "2025-07", last: "2025-07" },
    });
  });

  it("U5: answers null without transactions or organizers, and NOT_FOUND to a non-member of any id", async () => {
    const { w } = await world();
    const ana = w.depsFor(ANA).ledger;
    expect(await ana.getTransactionMonthRange([w.pessoal])).toEqual({ ok: true, value: null });
    expect(await ana.getTransactionMonthRange([])).toEqual({ ok: true, value: null });
    // Caio is a member of Casa, not of Ana's Pessoal: the whole read is refused.
    expect(
      await w.depsFor(CAIO).ledger.getTransactionMonthRange([w.casa, w.pessoal]),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await ana.getTransactionMonthRange(["not-a-uuid"])).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("U5: ensures the month of each organizer and sums them in the given order, zeros included (BR19.7)", async () => {
    const { w, record } = await filled();
    await record({ occurredOn: "2026-04-03", amountCents: 7_000 }, w.pessoal);
    const ana = w.depsFor(ANA);
    const result = await ana.ledger.getMonthTotalsByOrganizer(
      [w.pessoal, w.casa, w.pessoal],
      "2026-04",
    );
    // April of Casa: the series' occurrence (written by the ensure) and the 2nd installment.
    expect(result).toEqual({
      ok: true,
      value: [
        { organizerId: w.pessoal, incomeCents: 0, expenseCents: 7_000 },
        { organizerId: w.casa, incomeCents: 0, expenseCents: 200_000 + 10_000 },
      ],
    });
    // February to April of the series were written once, by the ensure of Casa.
    expect(ana.ensured).toEqual([{ written: 3 }]);
    expect(await ana.ledger.getMonthTotalsByOrganizer([w.pessoal], "2025-01")).toEqual({
      ok: true,
      value: [{ organizerId: w.pessoal, incomeCents: 0, expenseCents: 0 }],
    });
  });

  it("U5: refuses the totals to a non-member, an empty list gives none and a malformed month is refused", async () => {
    const { w } = await filled();
    expect(
      await w.depsFor(BETO).ledger.getMonthTotalsByOrganizer([w.casa], "2026-03"),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    const ana = w.depsFor(ANA).ledger;
    expect(await ana.getMonthTotalsByOrganizer([], "2026-03")).toEqual({ ok: true, value: [] });
    expect(await ana.getMonthTotalsByOrganizer([w.casa], "2026-3")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "month.invalid" },
    });
    expect(await ana.getMonthTotalsByOrganizer([], "março")).toMatchObject({
      error: { reason: "month.invalid" },
    });
  });

  it("lists the month with the marks recorrente and n/N (BR14.8)", async () => {
    const { w } = await filled();
    const ledger = w.depsFor(CAIO).ledger;
    await ledger.ensureMonth(w.casa, "2026-03");
    const page = await ledger.listMonthTransactions(w.casa, "2026-03", { limit: 50 });
    expect(page.ok && page.value.items.map((t) => [t.recurring, t.installment])).toEqual(
      expect.arrayContaining([
        [true, null],
        [false, { number: 1, count: 3 }],
        [false, null],
      ]),
    );
  });
});
