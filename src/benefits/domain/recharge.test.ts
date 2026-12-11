import { describe, expect, it } from "vitest";
import {
  decodeRechargeCursor,
  encodeRechargeCursor,
  isCalendarDate,
  MAX_RECHARGE_CENTS,
  validateIdempotencyKey,
  validateRechargeAmount,
  validateRechargeDate,
} from "./recharge";

// Intent 261206, U7: the rules of a recharge (BR1.3) and the cursor of its history (NFR1.72).
const ID = "8c1f6d5e-1b1a-4c3e-9d2a-0f4b5a6c7d8e";

describe("recharge rules", () => {
  it("the amount is an integer from 1 cent to R$ 99.999.999,99", () => {
    expect(validateRechargeAmount(1)).toEqual({ ok: true, value: 1 });
    expect(validateRechargeAmount(MAX_RECHARGE_CENTS).ok).toBe(true);
    expect(validateRechargeAmount(0)).toMatchObject({ error: { reason: "amount.invalid" } });
    expect(validateRechargeAmount(MAX_RECHARGE_CENTS + 1).ok).toBe(false);
    expect(validateRechargeAmount(10.5).ok).toBe(false);
    expect(validateRechargeAmount("100").ok).toBe(false);
  });

  it("the date exists in the calendar and is not after today (BR1.3)", () => {
    expect(validateRechargeDate("2026-12-10", "2026-12-10")).toEqual({
      ok: true,
      value: "2026-12-10",
    });
    expect(validateRechargeDate("2026-12-11", "2026-12-10")).toMatchObject({
      error: { reason: "date.future", fields: [{ field: "date" }] },
    });
    expect(validateRechargeDate("2026-02-30", "2026-12-10")).toMatchObject({
      error: { reason: "date.invalid" },
    });
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2027-02-29")).toBe(false);
  });

  it("the key has 1 to 100 characters (F2)", () => {
    expect(validateIdempotencyKey("k").ok).toBe(true);
    expect(validateIdempotencyKey("").ok).toBe(false);
    expect(validateIdempotencyKey("x".repeat(101)).ok).toBe(false);
    expect(validateIdempotencyKey(1).ok).toBe(false);
  });

  it("the cursor goes and comes back; anything else is cursor.invalid", () => {
    const cursor = encodeRechargeCursor({
      rechargeId: ID,
      amountCents: 1,
      rechargedOn: "2026-12-01",
    });
    expect(decodeRechargeCursor(cursor)).toEqual({
      ok: true,
      value: { rechargedOn: "2026-12-01", rechargeId: ID },
    });
    expect(decodeRechargeCursor("2026-12-01_x")).toMatchObject({
      error: { reason: "cursor.invalid" },
    });
    expect(decodeRechargeCursor(`2026-02-30_${ID}`).ok).toBe(false);
    expect(decodeRechargeCursor(undefined).ok).toBe(false);
  });
});
