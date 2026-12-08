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
