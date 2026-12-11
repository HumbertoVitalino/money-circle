import { describe, expect, it } from "vitest";
import { ANA, BETO, CAIO, createBalanceWorld, type BalanceWorld } from "@/testing/balance-harness";
import { BalanceOverflow } from "./month-computation";
import { createPersonalBalancePort, type PersonalBalanceDeps } from "./personal-balance-port";

// Intent 261206, U4: the PersonalBalancePortV1 use cases over the in-memory doubles (contract 5;
// F3 to F9; BR1, BR3 to BR5, BR7.1). The world: Ana, owner of Casa with Caio, and her Pessoal;
// today is 2026-11-20. Casa was created this month, so its split starts in November (the limit of
// the organizer's creation month); the earlier months count only Pessoal.

/**
 * Ana's month figures, by hand:
 * - starting wealth R$ 1.000,00 informed in September (the start month);
 * - her income R$ 3.000,00 a month from September, Caio's R$ 1.000,00 (Ana holds 75% of Casa);
 * - Pessoal: R$ 200,00 in September and R$ 300,00 in October;
 * - Casa, November: R$ 400,00 Dividida (her share R$ 300,00), R$ 50,00 "Só minha" of Ana and
 *   R$ 100,00 "Só minha" of Caio (nothing for her).
 * September closes at 100.000 + 300.000 − 20.000 = 380.000; October at 380.000 + 300.000 − 30.000
 * = 650.000; November at 650.000 + 300.000 − 35.000 = 915.000.
 */
async function anaWithMonths(options: { caioConsents?: boolean } = {}): Promise<BalanceWorld> {
  const w = await createBalanceWorld();
  await w.wealthAt(ANA, "2026-09", 100_000);
  w.addSource(ANA, { startMonth: "2026-09", amountCents: 300_000 });
  w.addSource(CAIO, { startMonth: "2026-09", amountCents: 100_000 });
  await w.consent(ANA);
  if (options.caioConsents ?? true) await w.consent(CAIO);
  await w.expense(ANA, w.pessoal, { amountCents: 20_000, occurredOn: "2026-09-05" });
  await w.expense(ANA, w.pessoal, { amountCents: 30_000, occurredOn: "2026-10-05" });
  await w.expense(ANA, w.casa, {
    amountCents: 40_000,
    occurredOn: "2026-11-05",
    ownership: { ownership: "split" },
  });
  await w.expense(ANA, w.casa, {
    amountCents: 5_000,
    occurredOn: "2026-11-06",
    ownership: { ownership: "author" },
  });
  await w.expense(CAIO, w.casa, {
    amountCents: 10_000,
    occurredOn: "2026-11-07",
    ownership: { ownership: "author" },
  });
  return w;
}

describe("starting wealth (F3; BR1.1, BR1.2)", () => {
  it("reads her own wealth, and null when she never informed it", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(ANA).getStartingWealth()).toEqual({
      ok: true,
      value: { amountCents: 100_000, startMonth: "2026-09" },
    });
    expect(await w.balancePort(BETO).getStartingWealth()).toEqual({ ok: true, value: null });
  });

  it("fixes the start month on the first write and changes only the value after it", async () => {
    const w = await createBalanceWorld();
    const port = w.balancePort(BETO);
    expect(await port.setStartingWealth(0)).toEqual({
      ok: true,
      value: { amountCents: 0, startMonth: "2026-11", created: true },
    });
    w.setNow("2027-02-03T12:00:00.000Z");
    expect(await w.balancePort(BETO).setStartingWealth(9_999_999_999)).toEqual({
      ok: true,
      value: { amountCents: 9_999_999_999, startMonth: "2026-11", created: false },
    });
  });

  it("refuses a negative, a fractional or a too large value without writing (BR1.1)", async () => {
    const w = await createBalanceWorld();
    const port = w.balancePort(BETO);
    for (const value of [-1, 10.5, 10_000_000_000, Number.NaN]) {
      expect(await port.setStartingWealth(value)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION" },
      });
    }
    expect(w.store.startingWealth).toEqual([]);
  });

  it("a change of the wealth changes the balance read next through the same port (BR1.4)", async () => {
    const w = await anaWithMonths();
    const port = w.balancePort(ANA);
    expect(await port.getMonthBalance("2026-11")).toMatchObject({
      value: { closingCents: 915_000 },
    });
    await port.setStartingWealth(150_000);
    expect(await port.getMonthBalance("2026-11")).toMatchObject({
      value: { closingCents: 965_000 },
    });
  });
});

describe("getMonthBalance (F5; BR4.1 to BR4.6)", () => {
  it("chains the months from the start month, with income and her own share of the expenses", async () => {
    const w = await anaWithMonths();
    const port = w.balancePort(ANA);
    expect(await port.getMonthBalance("2026-09")).toEqual({
      ok: true,
      value: {
        month: "2026-09",
        openingCents: 100_000,
        incomeCents: 300_000,
        myExpensesCents: 20_000,
        investedCents: 0,
        redeemedCents: 0,
        closingCents: 380_000,
        partial: [],
      },
    });
    expect(await port.getMonthBalance("2026-10")).toMatchObject({
      value: { openingCents: 380_000, myExpensesCents: 30_000, closingCents: 650_000 },
    });
    expect(await port.getMonthBalance("2026-11")).toMatchObject({
      value: { openingCents: 650_000, myExpensesCents: 35_000, closingCents: 915_000, partial: [] },
    });
  });

  it("answers NOT_FOUND without a starting wealth (BR4.6)", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(BETO).getMonthBalance("2026-11")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", reason: "startingWealth.not_found" },
    });
  });

  it("refuses a month before the start, a future month and a malformed one (BR1.3)", async () => {
    const w = await anaWithMonths();
    const port = w.balancePort(ANA);
    expect(await port.getMonthBalance("2026-08")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.beforeStart" }] },
    });
    for (const month of ["2026-12", "2026-13", "nov/2026"]) {
      expect(await port.getMonthBalance(month)).toMatchObject({
        error: { code: "VALIDATION", fields: [{ reason: "month.invalid" }] },
      });
    }
  });

  it("is partial while the split of Casa waits for Caio's consent (BR4.3)", async () => {
    const w = await anaWithMonths({ caioConsents: false });
    const balance = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(balance).toMatchObject({
      ok: true,
      value: { partial: [{ organizerId: w.casa, month: "2026-11", reason: "split-waiting" }] },
    });
  });

  it("starts the three range reads before any of them ends, and reads them once per month (NFR1.35, NFR1.36)", async () => {
    const w = await anaWithMonths();
    const deps = w.balanceDeps(ANA);
    const events: string[] = [];
    const calls = { income: 0, ledger: 0, split: 0 };
    const traced = <T>(name: keyof typeof calls, read: () => Promise<T>) => {
      calls[name] += 1;
      events.push(`start ${name}`);
      return new Promise<void>((resolve) => setTimeout(resolve, 0)).then(read).then((value) => {
        events.push(`end ${name}`);
        return value;
      });
    };
    const wrapped: PersonalBalanceDeps = {
      ...deps,
      income: {
        ...deps.income,
        getMonthlyIncomeTotals: (from, to) =>
          traced("income", () => deps.income.getMonthlyIncomeTotals(from, to)),
      },
      ledger: {
        ...deps.ledger,
        getMyShareInputs: (from, to) =>
          traced("ledger", () => deps.ledger.getMyShareInputs(from, to)),
      },
      split: {
        ...deps.split,
        getMyShares: (from, to) => traced("split", () => deps.split.getMyShares(from, to)),
      },
    };
    const port = createPersonalBalancePort(wrapped);
    await Promise.all([
      port.getMonthBalance("2026-11"),
      port.getMyMonthBreakdown("2026-11"),
      port.getMyMonthExpenses("2026-11"),
      port.getTotalWealth("2026-11"),
    ]);
    expect(events.slice(0, 3).every((e) => e.startsWith("start"))).toBe(true);
    expect(calls).toEqual({ income: 1, ledger: 1, split: 1 });
  });

  it("raises BalanceOverflow with the month when a sum leaves the safe integer (NFR3.24)", async () => {
    const w = await anaWithMonths();
    const deps = w.balanceDeps(ANA);
    const port = createPersonalBalancePort({
      ...deps,
      income: {
        ...deps.income,
        getMonthlyIncomeTotals: async (from, to) => {
          const real = await deps.income.getMonthlyIncomeTotals(from, to);
          if (!real.ok) return real;
          return {
            ok: true,
            value: real.value.map((m) => ({ ...m, totalIncomeCents: Number.MAX_SAFE_INTEGER })),
          };
        },
      },
    });
    const failure = port.getMonthBalance("2026-11");
    await expect(failure).rejects.toBeInstanceOf(BalanceOverflow);
    await expect(failure).rejects.toMatchObject({ name: "BalanceOverflow", month: "2026-11" });
  });
});

describe("getMyMonthBreakdown (F6; BR5.2, BR5.3)", () => {
  it("answers her share by organizer, every active organizer included, and the same sum by category", async () => {
    const w = await anaWithMonths();
    const breakdown = await w.balancePort(ANA).getMyMonthBreakdown("2026-11");
    if (!breakdown.ok) throw new Error(JSON.stringify(breakdown.error));
    expect(breakdown.value.byOrganizer).toEqual([
      { organizerId: w.casa, myShareCents: 35_000, left: false },
      { organizerId: w.pessoal, myShareCents: 0, left: false },
    ]);
    const byCategory = breakdown.value.byCategory.reduce((sum, row) => sum + row.myShareCents, 0);
    expect(byCategory).toBe(35_000);
  });

  it("works for a person without a starting wealth: her share does not need the balance", async () => {
    const w = await anaWithMonths();
    const breakdown = await w.balancePort(CAIO).getMyMonthBreakdown("2026-11");
    // Caio: 25% of the R$ 400,00 Dividida plus his own R$ 100,00.
    expect(breakdown).toMatchObject({
      ok: true,
      value: {
        byOrganizer: expect.arrayContaining([
          { organizerId: w.casa, myShareCents: 20_000, left: false },
        ]),
      },
    });
  });

  it("refuses a malformed or future month, and passes an error of a read as it is", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(ANA).getMyMonthBreakdown("2026-12")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.invalid" }] },
    });
    const deps = w.balanceDeps(ANA);
    const port = createPersonalBalancePort({
      ...deps,
      ledger: {
        ...deps.ledger,
        getMyShareInputs: async () => ({
          ok: false,
          error: { code: "NOT_FOUND", reason: "organizer.not_found" },
        }),
      },
    });
    expect(await port.getMyMonthBreakdown("2026-11")).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "organizer.not_found" },
    });
  });
});

describe("getMyMonthExpenses (F7; BR5.4)", () => {
  it("marks each expense of the month and adds up to her share", async () => {
    const w = await anaWithMonths();
    const lines = await w.balancePort(ANA).getMyMonthExpenses("2026-11");
    if (!lines.ok) throw new Error(JSON.stringify(lines.error));
    const view = lines.value
      .map((l) => [l.amountCents, l.myValueCents, l.mark] as const)
      .sort((a, b) => (b[0] ?? 0) - (a[0] ?? 0));
    expect(view).toEqual([
      [40_000, 30_000, "split"],
      [10_000, 0, "someone-else"],
      [5_000, 5_000, "mine"],
    ]);
    expect(lines.value.reduce((sum, l) => sum + l.myValueCents, 0)).toBe(35_000);
  });

  it("answers nothing of another person: Beto sees none of Casa", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(BETO).getMyMonthExpenses("2026-11")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("refuses a malformed month and passes an error of the month's list as it is", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(ANA).getMyMonthExpenses("2026-1")).toMatchObject({
      error: { code: "VALIDATION" },
    });
    const deps = w.balanceDeps(ANA);
    const port = createPersonalBalancePort({
      ...deps,
      ledger: {
        ...deps.ledger,
        listMyMonthExpenses: async () => ({
          ok: false,
          error: { code: "VALIDATION", reason: "month.invalid", fields: [] },
        }),
      },
    });
    expect(await port.getMyMonthExpenses("2026-11")).toMatchObject({
      ok: false,
      error: { reason: "month.invalid" },
    });
  });
});

describe("getMyOrganizerShare and getTotalWealth (F9; BR7.1)", () => {
  it("answers her share of one organizer and the closing balance", async () => {
    const w = await anaWithMonths();
    const port = w.balancePort(ANA);
    expect(await port.getMyOrganizerShare(w.casa, "2026-11")).toEqual({
      ok: true,
      value: { myShareCents: 35_000, partial: false },
    });
    expect(await port.getMyOrganizerShare(w.pessoal, "2026-10")).toEqual({
      ok: true,
      value: { myShareCents: 30_000, partial: false },
    });
    expect(await port.getTotalWealth("2026-11")).toEqual({
      ok: true,
      value: { totalCents: 915_000 },
    });
  });

  it("says partial while the split waits", async () => {
    const w = await anaWithMonths({ caioConsents: false });
    expect(await w.balancePort(ANA).getMyOrganizerShare(w.casa, "2026-11")).toMatchObject({
      ok: true,
      value: { partial: true },
    });
  });

  it("answers NOT_FOUND outside the organizer, and without a starting wealth for the total", async () => {
    const w = await anaWithMonths();
    expect(await w.balancePort(BETO).getMyOrganizerShare(w.casa, "2026-11")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await w.balancePort(BETO).getTotalWealth("2026-11")).toMatchObject({
      error: { code: "NOT_FOUND", reason: "startingWealth.not_found" },
    });
    // Intent 261206, U6 (BR2.3, Q4): the total exists only in the current month.
    expect(await w.balancePort(ANA).getTotalWealth("2026-08")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.notCurrent" }] },
    });
  });
});

describe("the savings boxes in the balance and the total wealth (intent 261206, U6; BR2.1, BR2.3)", () => {
  /** Ana's boxes and movements, through her Savings port over the same store. */
  async function withBoxes(w: BalanceWorld) {
    const savings = w.savingsPort(ANA);
    const reserva = await savings.createBox("Reserva", 300_000);
    if (!reserva.ok) throw new Error("box refused");
    const boxId = reserva.value.boxId;
    const move = async (kind: "invest" | "redeem", amountCents: number, occurredOn: string) => {
      const input = { amountCents, occurredOn, idempotencyKey: crypto.randomUUID() };
      const result =
        kind === "invest" ? await savings.invest(boxId, input) : await savings.redeem(boxId, input);
      if (!result.ok) throw new Error(`movement refused: ${result.error.reason}`);
    };
    return { savings, boxId, move };
  }

  it("an investment leaves the balance of its month and a redemption comes back (AC5.1.1, AC5.1.2)", async () => {
    const w = await anaWithMonths();
    const { move } = await withBoxes(w);
    await move("invest", 100_000, "2026-11-10");
    await move("redeem", 40_000, "2026-11-12");
    const balance = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(balance).toMatchObject({
      ok: true,
      value: {
        openingCents: 650_000,
        investedCents: 100_000,
        redeemedCents: 40_000,
        // 915.000 − 100.000 + 40.000
        closingCents: 855_000,
      },
    });
  });

  it("a movement in a past month changes that month and every month after it (BR2.2)", async () => {
    const w = await anaWithMonths();
    const port = w.balancePort(ANA);
    expect(await port.getMonthBalance("2026-11")).toMatchObject({
      value: { closingCents: 915_000 },
    });
    const { move } = await withBoxes(w);
    await move("invest", 60_000, "2026-09-20");
    const fresh = w.balancePort(ANA);
    expect(await fresh.getMonthBalance("2026-09")).toMatchObject({
      value: { investedCents: 60_000, closingCents: 320_000 },
    });
    expect(await fresh.getMonthBalance("2026-11")).toMatchObject({
      value: { openingCents: 590_000, investedCents: 0, closingCents: 855_000 },
    });
  });

  it("the total wealth is the closing balance of the current month plus every box (BR2.3, AC5.1.4)", async () => {
    const w = await anaWithMonths();
    const { savings, boxId, move } = await withBoxes(w);
    await move("invest", 100_000, "2026-11-10");
    // 815.000 + 400.000: the investment moves money, the total does not change by it.
    expect(await w.balancePort(ANA).getTotalWealth("2026-11")).toEqual({
      ok: true,
      value: { totalCents: 1_215_000 },
    });
    // A yield changes only the box and the total (BR1.7).
    expect(await savings.updateValue(boxId, 412_000)).toEqual({ ok: true, value: undefined });
    expect(await w.balancePort(ANA).getTotalWealth("2026-11")).toEqual({
      ok: true,
      value: { totalCents: 1_227_000 },
    });
    expect(await w.balancePort(ANA).getMonthBalance("2026-11")).toMatchObject({
      value: { closingCents: 815_000 },
    });
  });

  it("R13: December closes at R$ 12.680,00 and, with R$ 8.000,00 in boxes, the total is R$ 20.680,00; November is refused", async () => {
    const w = await createBalanceWorld("2026-12-15T15:00:00.000Z");
    await w.wealthAt(ANA, "2026-12", 1_000_000);
    w.addSource(ANA, { startMonth: "2026-12", amountCents: 600_000 });
    await w.expense(ANA, w.pessoal, { amountCents: 282_000, occurredOn: "2026-12-05" });
    const savings = w.savingsPort(ANA);
    const box = await savings.createBox("Reserva", 750_000);
    if (!box.ok) throw new Error("box refused");
    expect(
      await savings.invest(box.value.boxId, {
        amountCents: 50_000,
        occurredOn: "2026-12-10",
        idempotencyKey: crypto.randomUUID(),
      }),
    ).toEqual({ ok: true, value: undefined });
    const port = w.balancePort(ANA);
    expect(await port.getMonthBalance("2026-12")).toMatchObject({
      value: { investedCents: 50_000, closingCents: 1_268_000 },
    });
    expect(await port.getTotalWealth("2026-12")).toEqual({
      ok: true,
      value: { totalCents: 2_068_000 },
    });
    expect(await port.getTotalWealth("2026-11")).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "month.notCurrent",
        fields: [{ field: "month", reason: "month.notCurrent" }],
      },
    });
  });

  it("reads the movements once, with the other reads (NFR1.35, NFR1.58)", async () => {
    const w = await anaWithMonths();
    await withBoxes(w);
    const deps = w.balanceDeps(ANA);
    let calls = 0;
    const port = createPersonalBalancePort({
      ...deps,
      savings: {
        getBoxesTotal: () => deps.savings!.getBoxesTotal(),
        getMonthlyMovements: (from, to) => {
          calls += 1;
          return deps.savings!.getMonthlyMovements(from, to);
        },
      },
    });
    await Promise.all([port.getMonthBalance("2026-11"), port.getTotalWealth("2026-11")]);
    expect(calls).toBe(1);
  });
});
