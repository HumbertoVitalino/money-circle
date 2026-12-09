import { describe, expect, it } from "vitest";
import {
  checkUndo,
  countingMonthOf,
  decodeCursor,
  defaultDateInMonth,
  encodeCursor,
  isSameRecord,
  MONTH_PAGE_SIZE,
  normalizeDescription,
  shiftCivilDate,
  validateAmount,
  validateKind,
  validateOccurredOn,
  validateOptionalCard,
} from "./transaction-rules";

describe("intent 261206 U5: the card on a purchase without installments", () => {
  it("BR3.1: no card, or a uuid", () => {
    expect(validateOptionalCard(undefined)).toEqual({ ok: true, value: null });
    expect(validateOptionalCard("")).toEqual({ ok: true, value: null });
    expect(validateOptionalCard("1F2E3D4C-0000-4000-8000-000000000001")).toEqual({
      ok: true,
      value: "1f2e3d4c-0000-4000-8000-000000000001",
    });
    expect(validateOptionalCard("nubank")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "card.invalid" },
    });
    expect(validateOptionalCard(7)).toMatchObject({ ok: false });
  });

  it("BR3.4: the counting month is the invoice month, else the month of the date", () => {
    expect(countingMonthOf("2026-12-28", "2027-01")).toBe("2027-01");
    expect(countingMonthOf("2026-12-28", null)).toBe("2026-12");
  });

  it("BR4.6: a repeated key compares the card only when the request names it", () => {
    const base = { organizerId: "o", kind: "expense" as const, amountCents: 1, categoryId: "c" };
    expect(isSameRecord({ ...base, cardId: "k" }, base)).toBe(true);
    expect(isSameRecord({ ...base, cardId: "k" }, { ...base, cardId: "k" })).toBe(true);
    expect(isSameRecord({ ...base, cardId: "k" }, { ...base, cardId: null })).toBe(false);
    expect(isSameRecord({ ...base, cardId: null }, { ...base, cardId: null })).toBe(true);
  });
});

describe("BR14.1 kind", () => {
  it("accepts only Saída; an income is refused with VALIDATION (BR4.1, AC1.5.2)", () => {
    expect(validateKind("expense")).toEqual({ ok: true, value: "expense" });
    expect(validateKind("income")).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "kind.expenseOnly",
        fields: [{ field: "kind", reason: "kind.expenseOnly" }],
      },
    });
    expect(validateKind("transfer")).toMatchObject({ error: { reason: "kind.invalid" } });
    expect(validateKind(undefined)).toMatchObject({ error: { code: "VALIDATION" } });
  });
});

describe("BR14.2 date", () => {
  const today = "2026-11-20";

  it("goes up to 12 months after today, on the last day of shorter months", () => {
    expect(validateOccurredOn("2027-11-20", today)).toEqual({ ok: true, value: "2027-11-20" });
    expect(validateOccurredOn("2027-11-21", today)).toMatchObject({
      error: { code: "VALIDATION", reason: "date.tooFar" },
    });
    expect(shiftCivilDate("2027-02-28", -12)).toBe("2026-02-28");
    expect(shiftCivilDate("2026-01-31", 1)).toBe("2026-02-28");
  });

  it("lets a recurring transaction start at most 12 months before today", () => {
    expect(validateOccurredOn("2025-11-20", today, { recurring: true })).toMatchObject({
      ok: true,
    });
    expect(validateOccurredOn("2025-11-19", today, { recurring: true })).toMatchObject({
      error: { reason: "date.recurringTooOld" },
    });
    // A single transaction may be older.
    expect(validateOccurredOn("2020-01-01", today)).toMatchObject({ ok: true });
  });

  it("refuses a malformed date", () => {
    expect(validateOccurredOn("2026-02-30x", today)).toMatchObject({
      error: { reason: "date.invalid" },
    });
    expect(validateOccurredOn(undefined, today)).toMatchObject({ ok: false });
  });
});

describe("the default date of a future month (intent 261209, FR3.5)", () => {
  it("is the same day in the month shown, or its last day when the month is shorter", () => {
    expect(defaultDateInMonth("2026-12", "2026-11-20")).toBe("2026-12-20");
    expect(defaultDateInMonth("2027-02", "2026-11-30")).toBe("2027-02-28");
  });

  it("is null for the current month and for a past one (the form starts with today)", () => {
    expect(defaultDateInMonth("2026-11", "2026-11-20")).toBeNull();
    expect(defaultDateInMonth("2026-01", "2026-11-20")).toBeNull();
  });

  it("never goes past the 12 months of BR14.2", () => {
    expect(defaultDateInMonth("2027-11", "2026-11-20")).toBe("2027-11-20");
    expect(defaultDateInMonth("2028-03", "2026-11-20")).toBe("2027-11-20");
    expect(validateOccurredOn(defaultDateInMonth("2028-03", "2026-11-20"), "2026-11-20")).toEqual({
      ok: true,
      value: "2027-11-20",
    });
  });
});

describe("BR14.3 description", () => {
  it("trims, joins the lines and turns empty into absent", () => {
    expect(normalizeDescription("  Mercado  ")).toEqual({ ok: true, value: "Mercado" });
    expect(normalizeDescription("Linha 1\nLinha 2")).toEqual({
      ok: true,
      value: "Linha 1 Linha 2",
    });
    expect(normalizeDescription("   ")).toEqual({ ok: true, value: null });
    expect(normalizeDescription(undefined)).toEqual({ ok: true, value: null });
  });

  it("accepts 140 characters and refuses 141", () => {
    expect(normalizeDescription("á".repeat(140))).toMatchObject({ ok: true });
    expect(normalizeDescription("x".repeat(141))).toMatchObject({
      error: { reason: "description.tooLong" },
    });
    expect(normalizeDescription(42)).toMatchObject({ error: { reason: "description.invalid" } });
  });
});

describe("BR14.4 undo window", () => {
  const record = { authorMembershipId: "m1", createdAt: "2026-11-20T15:00:00.000Z" };

  it("lets the author undo up to 10 s after the record", () => {
    expect(checkUndo(record, "m1", new Date("2026-11-20T15:00:10.000Z"))).toEqual({
      ok: true,
      value: undefined,
    });
  });

  it("refuses after 10 s, and refuses someone else", () => {
    expect(checkUndo(record, "m1", new Date("2026-11-20T15:00:10.001Z"))).toMatchObject({
      error: { code: "VALIDATION", reason: "undo.expired" },
    });
    expect(checkUndo(record, "m2", new Date("2026-11-20T15:00:01.000Z"))).toMatchObject({
      error: { code: "FORBIDDEN", reason: "undo.notAuthor" },
    });
  });
});

describe("BR14.7 resend comparison with the new fields", () => {
  const base = { organizerId: "o", kind: "expense" as const, amountCents: 5000, categoryId: "c" };
  const stored = { ...base, occurredOn: "2026-11-20", description: "Mercado" };

  it("compares the date and the description only when the request names them", () => {
    expect(isSameRecord(stored, base)).toBe(true);
    expect(
      isSameRecord(stored, { ...base, occurredOn: "2026-11-20", description: "Mercado" }),
    ).toBe(true);
    expect(isSameRecord(stored, { ...base, occurredOn: "2026-11-21" })).toBe(false);
    expect(isSameRecord(stored, { ...base, description: null })).toBe(false);
  });
});

describe("BR4.1 amount", () => {
  it("accepts R$ 0,01 to R$ 9.999.999,99", () => {
    expect(validateAmount(1)).toMatchObject({ ok: true });
    expect(validateAmount(999_999_999)).toMatchObject({ ok: true });
  });

  it.each([
    [0, "amount.zero"],
    [-100, "amount.zero"],
    [1_000_000_000, "amount.max"],
    [12.5, "amount.invalid"],
  ])("refuses %s with %s", (cents, reason) => {
    expect(validateAmount(cents)).toEqual({
      ok: false,
      error: { code: "VALIDATION", reason, fields: [{ field: "amountCents", reason }] },
    });
  });
});

describe("BR4.6 idempotency comparison", () => {
  const base = { organizerId: "o", kind: "expense" as const, amountCents: 5000, categoryId: "c" };

  it("is the same record with the same kind, amount, category and organizer", () => {
    expect(isSameRecord(base, { ...base })).toBe(true);
  });

  it.each([{ amountCents: 5001 }, { categoryId: "d" }, { organizerId: "p" }])(
    "is a different record when %j changes",
    (change) => {
      expect(isSameRecord(base, { ...base, ...change })).toBe(false);
    },
  );
});

describe("month list cursor", () => {
  const cursor = {
    occurredOn: "2026-11-28",
    createdAt: "2026-11-28 15:00:00.123456+00",
    transactionId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  };

  it("round-trips and is opaque", () => {
    const encoded = encodeCursor(cursor);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(encoded)).toEqual(cursor);
  });

  it.each([
    "",
    "not base64 !",
    encodeCursor({ ...cursor, transactionId: "x" }),
    btoa("[2,1,2,3]"),
    btoa("{}"),
  ])("refuses a tampered cursor %#", (value) => {
    expect(decodeCursor(value)).toBeNull();
  });

  it("pages by 50", () => {
    expect(MONTH_PAGE_SIZE).toBe(50);
  });
});
