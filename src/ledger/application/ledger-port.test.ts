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

  it("ensures the month and sums the expenses and by category, every kind of expense included", async () => {
    const { w } = await filled();
    const ledger = w.depsFor(CAIO).ledger;
    expect(await ledger.getMonthTotals(w.casa, "2026-03")).toEqual({
      ok: true,
      value: { expenseCents: 1_000 + 200_000 + 10_000 },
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
    const exported = await ledger.listExpensesForExport([w.casa, w.pessoal], "2026-01", "2026-03");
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
      await w.depsFor(CAIO).ledger.listExpensesForExport([w.casa, w.pessoal], "2026-01", "2026-03"),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("U6: sums the split expenses of the ensured month, after the membership check (BR20.8)", async () => {
    const { w, record } = await filled();
    await record({
      occurredOn: "2026-03-08",
      amountCents: 5_000,
      ownership: { ownership: "author", ownerMembershipId: null },
    });
    // 1.000 + the series' 200.000 + the first installment's 10.000; "Só minha" never enters
    // (intent 261206 BR7.1).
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
        // Intent 261206, U4 (BR7.4): nothing pending or refused in either.
        { organizerId: w.pessoal, expenseCents: 7_000, outsideTotalCents: 0 },
        { organizerId: w.casa, expenseCents: 200_000 + 10_000, outsideTotalCents: 0 },
      ],
    });
    // February to April of the series were written once, by the ensure of Casa.
    expect(ana.ensured).toEqual([{ written: 3 }]);
    expect(await ana.ledger.getMonthTotalsByOrganizer([w.pessoal], "2025-01")).toEqual({
      ok: true,
      value: [{ organizerId: w.pessoal, expenseCents: 0, outsideTotalCents: 0 }],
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
    const page = await ledger.listMonthExpenses(w.casa, "2026-03", { limit: 50 });
    expect(page.ok && page.value.items.map((t) => [t.recurring, t.installment])).toEqual(
      expect.arrayContaining([
        [true, null],
        [false, { number: 1, count: 3 }],
        [false, null],
      ]),
    );
  });
});

// Intent 261206, U3 (contract 2; BR7.2, BR7.4; FR6.5, FR6.6; NFR1.22, NFR2.19).
describe("the reads of U3 for U4", () => {
  async function owned() {
    const { w, record } = await world();
    const caio = w.membershipOf(w.casa, CAIO);
    const named = { ownership: { ownership: "member", ownerMembershipId: caio } };
    const split = await record({ occurredOn: "2026-03-01" });
    const mine = await record({
      occurredOn: "2026-03-02",
      ownership: { ownership: "author", ownerMembershipId: null },
    });
    const pending = await record({ occurredOn: "2026-03-03", ...named });
    const refused = await record({ occurredOn: "2026-03-04", ...named });
    await w
      .depsFor(CAIO)
      .repos.transactions.answer("transaction", refused.transactionId, "refused", 0);
    const personal = await record({ occurredOn: "2026-03-05" }, w.pessoal);
    return { w, split, mine, pending, refused, personal };
  }

  it("getMyShareInputs: the caller's sums by organizer, month, category and rule, with no description (BR7.4, NFR1.23)", async () => {
    const { w, split, mine, pending, personal } = await owned();
    const ana = await w.depsFor(ANA).ledger.getMyShareInputs("2026-03", "2026-03");
    expect(ana.ok).toBe(true);
    const rules = (ana.ok ? ana.value : []).map((r) => [r.amountCents, r.organizerKind, r.rule]);
    // Casa: one row per rule (the four expenses are all in Moradia), plus the one of Pessoal.
    expect(rules).toHaveLength(4);
    expect(rules.filter(([, kind]) => kind === "personal")).toEqual([
      [personal.amountCents, "personal", "full"],
    ]);
    expect(ana.ok && ana.value.every((r) => !("description" in r))).toBe(true);
    expect(ana.ok && ana.value.every((r) => r.month === "2026-03")).toBe(true);
    const sharedOf = async (personId: string) => {
      const answer = await w.depsFor(personId).ledger.getMyShareInputs("2026-03", "2026-03");
      return answer.ok
        ? answer.value
            .filter((r) => r.organizerKind === "shared")
            .map((r) => [r.rule, r.amountCents])
            .sort()
        : [];
    };
    // Ana: split, her own; pending for Caio and refused by Caio are summed as zero.
    expect(await sharedOf(ANA)).toEqual([
      ["full", 10_000],
      ["split", 10_000],
      ["zero", 20_000],
    ]);
    // Caio: split; Ana's own, pending for him (zero until he confirms) and refused are zero.
    expect(await sharedOf(CAIO)).toEqual([
      ["split", 10_000],
      ["zero", 30_000],
    ]);
    expect([split, mine, pending].every((t) => t.organizerId === w.casa)).toBe(true);
  });

  it("getMyShareInputs writes the occurrences of a series behind before the read (contract 2)", async () => {
    const { w, record } = await world();
    await record({ recurring: true, occurredOn: "2026-01-10", amountCents: 200_000 });
    const answer = await w.depsFor(CAIO).ledger.getMyShareInputs("2026-01", "2026-03");
    const months = (answer.ok ? answer.value : [])
      .filter((r) => r.organizerId === w.casa)
      .map((r) => [r.month, r.amountCents, r.rule]);
    expect(months).toEqual([
      ["2026-01", 200_000, "split"],
      ["2026-02", 200_000, "split"],
      ["2026-03", 200_000, "split"],
    ]);
    // A second read finds nothing behind and gives the same sums.
    expect(await w.depsFor(CAIO).ledger.getMyShareInputs("2026-01", "2026-03")).toEqual(answer);
  });

  it("getMyShareInputs refuses a malformed or inverted range (VALIDATION)", async () => {
    const { w } = await world();
    const ledger = w.depsFor(ANA).ledger;
    expect(await ledger.getMyShareInputs("2026-3", "2026-03")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(await ledger.getMyShareInputs("2026-04", "2026-03")).toMatchObject({ ok: false });
  });

  it("lists the pending for the named person and the refused for the author, never to anyone else (NFR2.19)", async () => {
    const { w, pending, refused } = await owned();
    const ids = async (personId: string, list: "pending" | "refused") => {
      const ledger = w.depsFor(personId).ledger;
      const answer =
        list === "pending"
          ? await ledger.listMyPendingConfirmations()
          : await ledger.listMyRefusedExpenses();
      return answer.ok ? answer.value.map((e) => e.transactionId) : null;
    };
    expect(await ids(CAIO, "pending")).toEqual([pending.transactionId]);
    expect(await ids(ANA, "pending")).toEqual([]);
    expect(await ids(BETO, "pending")).toEqual([]);
    expect(await ids(ANA, "refused")).toEqual([refused.transactionId]);
    expect(await ids(CAIO, "refused")).toEqual([]);
  });

  it("leaves pending and refused expenses out of the month totals (BR7.2)", async () => {
    const { w, split, mine } = await owned();
    const totals = await w.depsFor(ANA).ledger.getMonthTotals(w.casa, "2026-03");
    expect(totals).toMatchObject({
      ok: true,
      value: { expenseCents: split.amountCents + mine.amountCents },
    });
  });
});

describe("the reads of intent 261206 U4 (contract 2)", () => {
  async function owned() {
    const { w, record } = await world();
    const caio = w.membershipOf(w.casa, CAIO);
    const named = { ownership: { ownership: "member", ownerMembershipId: caio } };
    await record({ occurredOn: "2026-03-01", amountCents: 40_000 });
    await record({ occurredOn: "2026-03-03", amountCents: 7_000, ...named });
    const refused = await record({ occurredOn: "2026-03-04", amountCents: 3_000, ...named });
    await w
      .depsFor(CAIO)
      .repos.transactions.answer("transaction", refused.transactionId, "refused", 0);
    await record({ occurredOn: "2026-03-05", amountCents: 2_000 }, w.pessoal);
    await record({ occurredOn: "2026-02-05", amountCents: 9_000 }, w.pessoal);
    return { w, caio };
  }

  it("getMonthTotalsByOrganizer answers the pending and refused left out as outsideTotalCents (BR7.4)", async () => {
    const { w } = await owned();
    expect(await w.depsFor(ANA).ledger.getMonthTotalsByOrganizer([w.casa], "2026-03")).toEqual({
      ok: true,
      value: [{ organizerId: w.casa, expenseCents: 40_000, outsideTotalCents: 10_000 }],
    });
  });

  it("listMyMonthExpenses lists every expense of the month of her active organizers, most recent first (BR5.4)", async () => {
    const { w } = await owned();
    const ana = await w.depsFor(ANA).ledger.listMyMonthExpenses("2026-03");
    if (!ana.ok) throw new Error(JSON.stringify(ana.error));
    expect(ana.value.map((e) => [e.organizerId, e.occurredOn, e.amountCents])).toEqual([
      [w.pessoal, "2026-03-05", 2_000],
      [w.casa, "2026-03-04", 3_000],
      [w.casa, "2026-03-03", 7_000],
      [w.casa, "2026-03-01", 40_000],
    ]);
    // Caio sees Casa, never Ana's Pessoal; Beto sees none of them.
    const caio = await w.depsFor(CAIO).ledger.listMyMonthExpenses("2026-03");
    expect(caio.ok && caio.value.every((e) => e.organizerId === w.casa)).toBe(true);
    expect(caio.ok && caio.value).toHaveLength(3);
    expect(await w.depsFor(BETO).ledger.listMyMonthExpenses("2026-03")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("listMyMonthExpenses refuses a malformed month (VALIDATION) and stops listing an organizer she left", async () => {
    const { w, caio } = await owned();
    expect(await w.depsFor(ANA).ledger.listMyMonthExpenses("2026-3")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.invalid" }] },
    });
    await w.depsFor(CAIO).repos.memberships.end(caio, "left");
    expect(await w.depsFor(CAIO).ledger.listMyMonthExpenses("2026-03")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("getMyShareInputs keeps an organizer she left up to the exit month, without category (BR3.3)", async () => {
    const { w, caio } = await owned();
    await w.depsFor(CAIO).repos.memberships.end(caio, "left");
    w.setNow("2026-05-20T15:00:00.000Z");
    const inputs = await w.depsFor(CAIO).ledger.getMyShareInputs("2026-01", "2026-05");
    if (!inputs.ok) throw new Error(JSON.stringify(inputs.error));
    const casa = inputs.value.filter((r) => r.organizerId === w.casa);
    expect(casa.length).toBeGreaterThan(0);
    expect(casa.every((r) => r.leftOrganizer && r.categoryId === null)).toBe(true);
    // He left in March: nothing of April or May comes.
    expect(casa.every((r) => r.month <= "2026-03")).toBe(true);
  });
});
