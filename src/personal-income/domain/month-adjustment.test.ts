import { describe, expect, it } from "vitest";
import {
  ADJUSTMENT_REASONS,
  effectiveCents,
  failedLine,
  type IncomeSource,
  type IncomeSourceAmount,
  INCOME_SOURCE_REASONS,
  MAX_MONTH_CHANGES,
  monthIncome,
  monthTotals,
  planMonthSave,
  validateAdjustment,
  validateAdjustmentAmount,
  validateMonthChanges,
} from "./income-source";

// Intent 261206, U2 (BR1.1–BR1.9, BR2.6, AC1.3.1–AC1.3.3, AC1.3.5): the month adjustments of the
// sources and the totals of the month.

const CURRENT = "2026-12";

const source = (overrides: Partial<IncomeSource> = {}): IncomeSource => ({
  sourceId: "s1",
  name: "Salário",
  startMonth: "2026-09",
  endMonth: null,
  ...overrides,
});

const lineError = (code: string, reason: string, index: number) => ({
  ok: false,
  error: { code, reason, fields: [{ field: `lines.${index}`, reason }] },
});

describe("amount of an adjustment (BR1.1, AC1.3.3)", () => {
  it.each([0, 1, 999_999_999])("accepts %i", (cents) => {
    expect(validateAdjustmentAmount(cents)).toEqual({ ok: true, value: cents });
  });

  it.each([-1, 1_000_000_000, 1.5, Number.NaN, "100", null, undefined])("refuses %j", (raw) => {
    expect(validateAdjustmentAmount(raw)).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: ADJUSTMENT_REASONS.amount,
        fields: [{ field: "amountCents", reason: ADJUSTMENT_REASONS.amount }],
      },
    });
  });
});

describe("month of an adjustment (BR1.2)", () => {
  const ended = source({ startMonth: "2026-03", endMonth: "2026-10" });

  it("accepts from the start to the end, up to the current month", () => {
    for (const month of ["2026-03", "2026-07", "2026-10"]) {
      expect(validateAdjustment(ended, month, 0, CURRENT)).toEqual({
        ok: true,
        value: { month, amountCents: 0 },
      });
    }
    expect(validateAdjustment(source(), CURRENT, 5, CURRENT)).toMatchObject({ ok: true });
  });

  it.each([
    ["before the start", "2026-02"],
    ["after the end", "2026-11"],
    ["a future month", "2027-01"],
    ["a malformed month", "2026-13"],
  ])("refuses %s", (_, month) => {
    const target = month === "2027-01" ? source() : ended;
    expect(validateAdjustment(target, month, 100, CURRENT)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: ADJUSTMENT_REASONS.month },
    });
  });

  it("checks the amount before the month", () => {
    expect(validateAdjustment(source(), "2027-01", -1, CURRENT)).toMatchObject({
      ok: false,
      error: { reason: ADJUSTMENT_REASONS.amount },
    });
  });
});

describe("value of the month (BR1.5)", () => {
  it("is the adjustment when there is one, zero included, else the default", () => {
    expect(effectiveCents(500_000, null)).toBe(500_000);
    expect(effectiveCents(500_000, 420_000)).toBe(420_000);
    expect(effectiveCents(500_000, 0)).toBe(0);
  });

  it("the income of the month uses the adjustment; one of a source not in force does not count", () => {
    const sources = [
      source(),
      source({ sourceId: "s2", name: "Antigo", startMonth: "2026-01", endMonth: "2026-10" }),
    ];
    const amounts: IncomeSourceAmount[] = [
      { sourceId: "s1", fromMonth: "2026-09", amountCents: 500_000 },
      { sourceId: "s2", fromMonth: "2026-01", amountCents: 90_000 },
    ];
    const adjustments = [
      { sourceId: "s1", month: "2026-12", amountCents: 0 },
      { sourceId: "s2", month: "2026-12", amountCents: 70_000 },
      { sourceId: "s1", month: "2026-11", amountCents: 450_000 },
    ];
    expect(monthIncome(sources, amounts, "2026-12", adjustments)).toEqual({
      lines: [
        {
          sourceId: "s1",
          name: "Salário",
          defaultCents: 500_000,
          adjustedCents: 0,
          effectiveCents: 0,
        },
      ],
      totalCents: 0,
    });
    expect(monthIncome(sources, amounts, "2026-11", adjustments).totalCents).toBe(450_000);
    // January has no adjustment: the default.
    expect(monthIncome(sources, amounts, "2026-10", adjustments).totalCents).toBe(590_000);
  });
});

describe("totals of the month (BR2.6, AC1.3.5)", () => {
  it("one-off incomes enter the total, never the split income", () => {
    expect(
      monthTotals(
        [{ effectiveCents: 500_000 }, { effectiveCents: 0 }],
        [{ amountCents: 30_000 }, { amountCents: 1 }],
      ),
    ).toEqual({ splitIncomeCents: 500_000, totalIncomeCents: 530_001 });
    expect(monthTotals([], [])).toEqual({ splitIncomeCents: 0, totalIncomeCents: 0 });
  });
});

describe("save of R4, before reading (BR1.4, BR1.8)", () => {
  it("accepts amounts and nulls, and no line at all", () => {
    expect(
      validateMonthChanges(CURRENT, [
        { sourceId: "s1", amountCents: 0 },
        { sourceId: "s2", amountCents: null },
      ]),
    ).toEqual({
      ok: true,
      value: {
        month: CURRENT,
        lines: [
          { sourceId: "s1", amountCents: 0 },
          { sourceId: "s2", amountCents: null },
        ],
      },
    });
    expect(validateMonthChanges(CURRENT, [])).toEqual({
      ok: true,
      value: { month: CURRENT, lines: [] },
    });
  });

  it("names the first invalid line", () => {
    const result = validateMonthChanges(CURRENT, [
      { sourceId: "s1", amountCents: 100 },
      { sourceId: "s2", amountCents: 1_000_000_000 },
      { sourceId: "s3", amountCents: -1 },
    ]);
    expect(result).toEqual(lineError("VALIDATION", ADJUSTMENT_REASONS.amount, 1));
    expect(result.ok ? null : failedLine(result.error)).toBe(1);
  });

  it("refuses a source repeated in the save, and a missing id", () => {
    expect(
      validateMonthChanges(CURRENT, [
        { sourceId: "s1", amountCents: 1 },
        { sourceId: "s1", amountCents: null },
      ]),
    ).toEqual(lineError("VALIDATION", ADJUSTMENT_REASONS.source, 1));
    expect(validateMonthChanges(CURRENT, [{ sourceId: 7, amountCents: 1 }])).toEqual(
      lineError("VALIDATION", ADJUSTMENT_REASONS.source, 0),
    );
  });

  it("refuses a malformed month (any well-formed month is fine to clear) and too many lines", () => {
    for (const month of ["2026-13", "26-12", null, "1999-12"]) {
      expect(validateMonthChanges(month, [])).toMatchObject({
        ok: false,
        error: { fields: [{ field: "month" }] },
      });
    }
    const many = Array.from({ length: MAX_MONTH_CHANGES + 1 }, (_, i) => ({
      sourceId: `s${i}`,
      amountCents: null,
    }));
    expect(validateMonthChanges(CURRENT, many)).toMatchObject({
      ok: false,
      error: { reason: ADJUSTMENT_REASONS.lines },
    });
  });
});

describe("save of R4, with her sources (BR1.2, BR1.8, BR1.9)", () => {
  const found = new Map([
    ["s1", { source: source(), defaultCents: 500_000 }],
    ["s2", { source: source({ sourceId: "s2", startMonth: "2026-12" }), defaultCents: 80_000 }],
  ]);

  it("adjusts, clears with null and turns an amount equal to the default into a clear", () => {
    expect(
      planMonthSave(
        CURRENT,
        [
          { sourceId: "s1", amountCents: 0 },
          { sourceId: "s2", amountCents: 80_000 },
        ],
        found,
        CURRENT,
      ),
    ).toEqual({
      ok: true,
      value: { upserts: [{ sourceId: "s1", amountCents: 0 }], clears: ["s2"] },
    });
  });

  it("a null line clears any month, even before the start (BR1.4)", () => {
    expect(
      planMonthSave("2026-01", [{ sourceId: "s2", amountCents: null }], found, CURRENT),
    ).toEqual({
      ok: true,
      value: { upserts: [], clears: ["s2"] },
    });
  });

  it("a source that is not hers is NOT_FOUND with its line", () => {
    expect(
      planMonthSave(
        CURRENT,
        [
          { sourceId: "s1", amountCents: 1 },
          { sourceId: "other", amountCents: 1 },
        ],
        found,
        CURRENT,
      ),
    ).toEqual(lineError("NOT_FOUND", INCOME_SOURCE_REASONS.notFound, 1));
  });

  it("an amount in a month the source does not count is VALIDATION with its line", () => {
    expect(planMonthSave("2026-11", [{ sourceId: "s2", amountCents: 1 }], found, CURRENT)).toEqual(
      lineError("VALIDATION", ADJUSTMENT_REASONS.month, 0),
    );
    expect(planMonthSave("2027-01", [{ sourceId: "s1", amountCents: 1 }], found, CURRENT)).toEqual(
      lineError("VALIDATION", ADJUSTMENT_REASONS.month, 0),
    );
  });

  it("a source without an amount in force in the month cannot be adjusted", () => {
    const noDefault = new Map([["s1", { source: source(), defaultCents: null }]]);
    expect(
      planMonthSave(CURRENT, [{ sourceId: "s1", amountCents: 5 }], noDefault, CURRENT),
    ).toEqual(lineError("VALIDATION", ADJUSTMENT_REASONS.month, 0));
  });

  it("failedLine reads the line of a failure, or null", () => {
    expect(failedLine({ fields: [{ field: "lines.12" }] })).toBe(12);
    expect(failedLine({ fields: [{ field: "month" }] })).toBeNull();
    expect(failedLine({})).toBeNull();
  });
});
