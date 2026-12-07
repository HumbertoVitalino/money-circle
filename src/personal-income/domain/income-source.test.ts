import { describe, expect, it } from "vitest";
import {
  amountInForce,
  checkChangeable,
  checkSourceLimit,
  endMonthFor,
  type IncomeSource,
  type IncomeSourceAmount,
  isInForce,
  isOpen,
  MAX_OPEN_SOURCES,
  monthIncome,
  sourceNotFound,
  validateSourceAmount,
  validateSourceName,
  validateStartMonth,
} from "./income-source";

// Intent 261206, U1 (BR1.1–BR1.9, AC1.1.1–AC1.1.5): the sources of the person's income.

const source = (overrides: Partial<IncomeSource> = {}): IncomeSource => ({
  sourceId: "s1",
  name: "Salário",
  startMonth: "2026-09",
  endMonth: null,
  ...overrides,
});

describe("name (BR1.1)", () => {
  it("trims and accepts 1 to 60 characters, accents counted once", () => {
    expect(validateSourceName("  Salário  ")).toEqual({ ok: true, value: "Salário" });
    expect(validateSourceName("a")).toEqual({ ok: true, value: "a" });
    expect(validateSourceName("ç".repeat(60))).toMatchObject({ ok: true });
  });

  it.each([[""], ["   "], ["x".repeat(61)], [undefined], [42]])("refuses %j", (raw) => {
    expect(validateSourceName(raw)).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "incomeSource.name",
        fields: [{ field: "name", reason: "incomeSource.name" }],
      },
    });
  });
});

describe("amount (BR1.2, AC1.1.4)", () => {
  it.each([[1], [999_999_999]])("accepts %i cents", (cents) => {
    expect(validateSourceAmount(cents)).toEqual({ ok: true, value: cents });
  });

  it.each([[0], [-1], [1_000_000_000], [10.5], ["500000"], [Number.NaN], [null]])(
    "refuses %j",
    (raw) => {
      expect(validateSourceAmount(raw)).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION",
          fields: [{ field: "amountCents", reason: "incomeSource.amount" }],
        },
      });
    },
  );
});

describe("start month (BR1.3)", () => {
  it("is the current month by default and goes from 2000-01 to the current month", () => {
    expect(validateStartMonth(undefined, "2026-12")).toEqual({ ok: true, value: "2026-12" });
    expect(validateStartMonth("", "2026-12")).toEqual({ ok: true, value: "2026-12" });
    expect(validateStartMonth("2000-01", "2026-12")).toEqual({ ok: true, value: "2000-01" });
    expect(validateStartMonth("2026-12", "2026-12")).toEqual({ ok: true, value: "2026-12" });
  });

  it.each([["1999-12"], ["2027-01"], ["2026-13"], ["dez/2026"], [202612]])("refuses %j", (raw) => {
    expect(validateStartMonth(raw, "2026-12")).toMatchObject({
      error: { code: "VALIDATION", reason: "incomeSource.startMonth" },
    });
  });
});

describe("amount in force (BR1.5, BR1.6)", () => {
  const amounts: IncomeSourceAmount[] = [
    { sourceId: "s1", fromMonth: "2026-09", amountCents: 500_000 },
    { sourceId: "s1", fromMonth: "2026-11", amountCents: 550_000 },
    { sourceId: "s1", fromMonth: "2027-02", amountCents: 600_000 },
    { sourceId: "other", fromMonth: "2026-01", amountCents: 1 },
  ];

  it("is the row with the largest month not after it, through several changes", () => {
    expect(amountInForce(source(), amounts, "2026-08")).toBeNull();
    expect(amountInForce(source(), amounts, "2026-09")).toBe(500_000);
    expect(amountInForce(source(), amounts, "2026-10")).toBe(500_000);
    expect(amountInForce(source(), amounts, "2026-11")).toBe(550_000);
    expect(amountInForce(source(), amounts, "2027-01")).toBe(550_000);
    expect(amountInForce(source(), amounts, "2027-03")).toBe(600_000);
  });

  it("does not count after the end, even with a row after it", () => {
    const ended = source({ endMonth: "2027-01" });
    expect(amountInForce(ended, amounts, "2027-01")).toBe(550_000);
    expect(amountInForce(ended, amounts, "2027-02")).toBeNull();
    expect(isInForce(ended, "2027-02")).toBe(false);
  });
});

describe("income of the month (BR1.9)", () => {
  it("sums the sources in force and is zero without one", () => {
    const sources = [
      source(),
      source({ sourceId: "s2", name: "Aluguel", startMonth: "2026-12" }),
      source({ sourceId: "s3", name: "Antigo", startMonth: "2026-01", endMonth: "2026-10" }),
    ];
    const amounts: IncomeSourceAmount[] = [
      { sourceId: "s1", fromMonth: "2026-09", amountCents: 500_000 },
      { sourceId: "s2", fromMonth: "2026-12", amountCents: 120_000 },
      { sourceId: "s3", fromMonth: "2026-01", amountCents: 90_000 },
    ];
    expect(monthIncome(sources, amounts, "2026-12")).toEqual({
      lines: [
        {
          sourceId: "s1",
          name: "Salário",
          defaultCents: 500_000,
          adjustedCents: null,
          effectiveCents: 500_000,
        },
        {
          sourceId: "s2",
          name: "Aluguel",
          defaultCents: 120_000,
          adjustedCents: null,
          effectiveCents: 120_000,
        },
      ],
      totalCents: 620_000,
    });
    expect(monthIncome(sources, amounts, "2026-10").totalCents).toBe(590_000);
    expect(monthIncome(sources, amounts, "2025-12")).toEqual({ lines: [], totalCents: 0 });
  });
});

describe("limit of 20 open sources (BR1.4, AC1.1.5)", () => {
  it("accepts the 20th and refuses the 21st", () => {
    expect(checkSourceLimit(MAX_OPEN_SOURCES - 1)).toEqual({ ok: true, value: undefined });
    expect(checkSourceLimit(MAX_OPEN_SOURCES)).toMatchObject({
      error: { code: "VALIDATION", reason: "incomeSource.limit" },
    });
  });

  it("counts a source ending in the current month or later as open", () => {
    expect(isOpen(source(), "2026-12")).toBe(true);
    expect(isOpen(source({ endMonth: "2026-12" }), "2026-12")).toBe(true);
    expect(isOpen(source({ endMonth: "2026-11" }), "2026-12")).toBe(false);
  });
});

describe("end and change (BR1.6, BR1.7, AC1.1.3)", () => {
  it("ends at the month before the chosen one, after the start only", () => {
    expect(endMonthFor(source(), "2027-01")).toEqual({ ok: true, value: "2026-12" });
    expect(endMonthFor(source(), "2026-10")).toEqual({ ok: true, value: "2026-09" });
    expect(endMonthFor(source(), "2026-09")).toMatchObject({
      error: { reason: "incomeSource.endMonth" },
    });
    expect(endMonthFor(source(), "2026-13")).toMatchObject({
      error: { reason: "incomeSource.endMonth" },
    });
  });

  it("ending again only moves the end", () => {
    const ended = source({ endMonth: "2026-12" });
    expect(endMonthFor(ended, "2027-03")).toEqual({ ok: true, value: "2027-02" });
  });

  it("changes a source in force now or later, never one already ended", () => {
    expect(checkChangeable(source(), "2026-12")).toMatchObject({ ok: true });
    expect(checkChangeable(source({ endMonth: "2026-12" }), "2026-12")).toMatchObject({ ok: true });
    expect(checkChangeable(source({ endMonth: "2026-11" }), "2026-12")).toMatchObject({
      error: { code: "VALIDATION", reason: "incomeSource.ended" },
    });
  });

  it("answers NOT_FOUND for another person's source", () => {
    expect(sourceNotFound()).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "incomeSource.not_found" },
    });
  });
});
