import { describe, expect, it } from "vitest";
import {
  decodeCursor,
  encodeCursor,
  isSameRecord,
  MONTH_PAGE_SIZE,
  validateAmount,
} from "./transaction-rules";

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

  it.each([
    { amountCents: 5001 },
    { categoryId: "d" },
    { organizerId: "p" },
    { kind: "income" as const },
  ])("is a different record when %j changes", (change) => {
    expect(isSameRecord(base, { ...base, ...change })).toBe(false);
  });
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
