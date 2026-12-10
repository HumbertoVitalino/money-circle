import { describe, expect, it } from "vitest";
import { computeMonthBalances, type MonthFigures } from "./month-balance";

// Intent 261206, U4 (BR4.1 to BR4.3, BR1.4; NFR3.29): the balance from the start month, the
// opening of each month from the closing of the one before, and the partial that propagates.

function figures(entries: [string, Partial<MonthFigures>][]) {
  return new Map(
    entries.map(([month, f]) => [
      month,
      { incomeCents: 0, myExpensesCents: 0, partial: [], ...f } as MonthFigures,
    ]),
  );
}

describe("computeMonthBalances", () => {
  it("opening + income − my expenses gives the closing, month after month (BR4.1, BR4.2)", () => {
    const result = computeMonthBalances({
      startingWealthCents: 100_000,
      startMonth: "2026-01",
      month: "2026-03",
      figures: figures([
        ["2026-01", { incomeCents: 500_000, myExpensesCents: 300_000 }],
        ["2026-03", { incomeCents: 10_000, myExpensesCents: 20_000 }],
      ]),
    });
    expect(result.ok && result.value.map((b) => [b.month, b.openingCents, b.closingCents])).toEqual(
      [
        ["2026-01", 100_000, 300_000],
        ["2026-02", 300_000, 300_000],
        ["2026-03", 300_000, 290_000],
      ],
    );
    expect(result.ok && result.value[0]).toMatchObject({ investedCents: 0, redeemedCents: 0 });
  });

  it("changing the starting wealth moves every month by the same difference (BR1.4)", () => {
    const base = { startMonth: "2026-01", month: "2026-02", figures: figures([]) };
    const before = computeMonthBalances({ ...base, startingWealthCents: 1_000 });
    const after = computeMonthBalances({ ...base, startingWealthCents: 1_500 });
    expect(before.ok && after.ok).toBe(true);
    if (before.ok && after.ok) {
      expect(after.value.map((b, i) => b.closingCents - before.value[i]!.closingCents)).toEqual([
        500, 500,
      ]);
    }
  });

  it("allows a negative balance (BR4.4)", () => {
    const result = computeMonthBalances({
      startingWealthCents: 0,
      startMonth: "2026-01",
      month: "2026-01",
      figures: figures([["2026-01", { myExpensesCents: 35_000 }]]),
    });
    expect(result.ok && result.value[0]!.closingCents).toBe(-35_000);
  });

  it("the partial of December reaches January and February, one item per origin (NFR3.29)", () => {
    const result = computeMonthBalances({
      startingWealthCents: 0,
      startMonth: "2025-11",
      month: "2026-02",
      figures: figures([
        [
          "2025-12",
          { partial: [{ organizerId: "casa", month: "2025-12", reason: "split-waiting" }] },
        ],
        [
          "2026-01",
          { partial: [{ organizerId: "x", month: "2026-01", reason: "left-unsettled" }] },
        ],
      ]),
    });
    if (!result.ok) throw new Error("overflow");
    const [nov, dec, jan, feb] = result.value;
    expect(nov!.partial).toEqual([]);
    expect(dec!.partial).toEqual([
      { organizerId: "casa", month: "2025-12", reason: "split-waiting" },
    ]);
    expect(jan!.partial).toEqual([
      { organizerId: "x", month: "2026-01", reason: "left-unsettled" },
      { organizerId: "casa", month: "2025-12", reason: "earlier-month-partial" },
    ]);
    expect(feb!.partial).toEqual([
      { organizerId: "casa", month: "2025-12", reason: "earlier-month-partial" },
      { organizerId: "x", month: "2026-01", reason: "earlier-month-partial" },
    ]);
  });

  it("a sum outside the safe integer range is OVERFLOW, never rounded", () => {
    expect(
      computeMonthBalances({
        startingWealthCents: Number.MAX_SAFE_INTEGER,
        startMonth: "2026-01",
        month: "2026-01",
        figures: figures([["2026-01", { incomeCents: 1 }]]),
      }),
    ).toEqual({ ok: false, error: "OVERFLOW" });
  });
});

// Intent 261206, U6 (BR2.1, FR7.1; NFR3.43): the investments of the month go out of the balance
// and the redemptions come in; nothing else moves them (a box value update, BR1.7, never reaches
// here). The examples of the stories, exactly.
describe("computeMonthBalances with the savings boxes (U6)", () => {
  const movements = (entries: [string, number, number][]) =>
    new Map(
      entries.map(([month, investedCents, redeemedCents]) => [
        month,
        { investedCents, redeemedCents },
      ]),
    );

  it("FR7.1: R$ 10.000,00 + R$ 6.000,00 − R$ 2.820,00 − R$ 500,00 closes December at R$ 12.680,00, January's opening", () => {
    const result = computeMonthBalances({
      startingWealthCents: 1_000_000,
      startMonth: "2026-12",
      month: "2027-01",
      figures: figures([["2026-12", { incomeCents: 600_000, myExpensesCents: 282_000 }]]),
      movements: movements([["2026-12", 50_000, 0]]),
    });
    expect(result.ok && result.value[0]).toMatchObject({
      month: "2026-12",
      openingCents: 1_000_000,
      investedCents: 50_000,
      redeemedCents: 0,
      closingCents: 1_268_000,
    });
    expect(result.ok && result.value[1]).toMatchObject({
      month: "2027-01",
      openingCents: 1_268_000,
      investedCents: 0,
    });
  });

  it("AC5.1.1: from R$ 3.000,00, investing R$ 1.000,00 leaves R$ 2.000,00", () => {
    const result = computeMonthBalances({
      startingWealthCents: 300_000,
      startMonth: "2026-12",
      month: "2026-12",
      figures: figures([]),
      movements: movements([["2026-12", 100_000, 0]]),
    });
    expect(result.ok && result.value[0]!.closingCents).toBe(200_000);
  });

  it("AC5.1.2: redeeming R$ 400,00 raises the month by R$ 400,00", () => {
    const base = { startingWealthCents: 200_000, startMonth: "2026-12", month: "2026-12" };
    const without = computeMonthBalances({ ...base, figures: figures([]) });
    const withRedeem = computeMonthBalances({
      ...base,
      figures: figures([]),
      movements: movements([["2026-12", 0, 40_000]]),
    });
    expect(without.ok && withRedeem.ok).toBe(true);
    if (without.ok && withRedeem.ok) {
      expect(withRedeem.value[0]!.closingCents - without.value[0]!.closingCents).toBe(40_000);
      expect(withRedeem.value[0]!.redeemedCents).toBe(40_000);
    }
  });

  it("AC5.1.4: without movements (a value update of R$ 600,00 to R$ 650,00), the balance does not change", () => {
    const result = computeMonthBalances({
      startingWealthCents: 300_000,
      startMonth: "2026-12",
      month: "2026-12",
      figures: figures([]),
      movements: movements([]),
    });
    expect(result.ok && result.value[0]).toMatchObject({
      investedCents: 0,
      redeemedCents: 0,
      closingCents: 300_000,
    });
  });

  it("an investment above the balance leaves the month negative (FR7.4), and it carries on", () => {
    const result = computeMonthBalances({
      startingWealthCents: 10_000,
      startMonth: "2026-11",
      month: "2026-12",
      figures: figures([]),
      movements: movements([["2026-11", 25_000, 0]]),
    });
    expect(result.ok && result.value.map((b) => b.closingCents)).toEqual([-15_000, -15_000]);
  });

  it("an investment that leaves the safe integer range is OVERFLOW", () => {
    expect(
      computeMonthBalances({
        startingWealthCents: Number.MIN_SAFE_INTEGER + 1,
        startMonth: "2026-12",
        month: "2026-12",
        figures: figures([]),
        movements: movements([["2026-12", 10, 0]]),
      }),
    ).toEqual({ ok: false, error: "OVERFLOW" });
  });
});
