import { describe, expect, it } from "vitest";
import type { SavingsBoxV1, SavingsMovementV1 } from "@/savings/contracts/savings-port.v1";
import {
  checkMovementDate,
  decodeMovementCursor,
  deletionEffect,
  encodeMovementCursor,
  negativeAfterInvest,
  validateAmount,
  validateIdempotencyKey,
  valueAfterDeletion,
  valueAfterInvest,
  valueAfterRedeem,
} from "./movement";
import { MAX_SAVINGS_CENTS } from "./savings-box";

// Intent 261206, U6: the rules of an investment and a redemption (BR1.4 to BR1.6, BR1.9, BR1.10)
// with the examples of the stories (AC5.1.1 to AC5.1.3), and the cursor of the history (NFR1.64).
const box = (currentValueCents: number, archived = false): SavingsBoxV1 => ({
  boxId: "b1",
  name: "Reserva",
  currentValueCents,
  archived,
});
const movement = (kind: "invest" | "redeem", amountCents: number): SavingsMovementV1 => ({
  movementId: "8d0c1a6e-1f7b-4c1e-9a55-1c2b3d4e5f60",
  kind,
  amountCents,
  occurredOn: "2026-12-05",
});

describe("movements", () => {
  it("accepts an amount from 1 cent to the ceiling, integer only", () => {
    expect(validateAmount(1)).toEqual({ ok: true, value: 1 });
    expect(validateAmount(MAX_SAVINGS_CENTS)).toMatchObject({ ok: true });
    for (const raw of [0, -5, 1.5, MAX_SAVINGS_CENTS + 1, "100", undefined]) {
      expect(validateAmount(raw)).toMatchObject({
        error: { code: "VALIDATION", reason: "amount.invalid" },
      });
    }
    expect(validateIdempotencyKey("k".repeat(100))).toMatchObject({ ok: true });
    expect(validateIdempotencyKey("")).toMatchObject({ error: { reason: "idempotency.invalid" } });
  });

  it("a date goes from the first day of the start month to today (BR1.9)", () => {
    expect(checkMovementDate("2026-09-01", "2026-09", "2026-12-10")).toEqual({
      ok: true,
      value: "2026-09-01",
    });
    expect(checkMovementDate("2026-12-10", "2026-09", "2026-12-10")).toMatchObject({ ok: true });
    for (const date of ["2026-08-31", "2026-12-11"]) {
      expect(checkMovementDate(date, "2026-09", "2026-12-10")).toMatchObject({
        error: { code: "VALIDATION", reason: "date.outOfRange" },
      });
    }
    expect(checkMovementDate("2026-02-30", "2026-01", "2026-12-10")).toMatchObject({
      error: { reason: "date.invalid" },
    });
    // No starting wealth, no start month (NFR3.49).
    expect(checkMovementDate("2026-12-01", null, "2026-12-10")).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "wealth.missing" },
    });
  });

  it("AC5.1.1: investing R$ 1.000,00 takes the box to R$ 1.000,00; the ceiling is never passed", () => {
    expect(valueAfterInvest(box(0), 100_000)).toEqual({ ok: true, value: 100_000 });
    expect(valueAfterInvest(box(MAX_SAVINGS_CENTS - 10), 11)).toMatchObject({
      error: { code: "VALIDATION", reason: "value.aboveCeiling" },
    });
    expect(valueAfterInvest(box(0, true), 1)).toMatchObject({
      error: { code: "CONFLICT", reason: "box.archived" },
    });
  });

  it("AC5.1.2 and AC5.1.3: R$ 1.000,00 minus R$ 400,00 is R$ 600,00; R$ 700,00 from R$ 600,00 is refused", () => {
    expect(valueAfterRedeem(box(100_000), 40_000)).toEqual({ ok: true, value: 60_000 });
    expect(valueAfterRedeem(box(60_000), 70_000)).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "redeem.aboveValue",
        fields: [{ field: "amount", reason: "redeem.aboveValue" }],
      },
    });
    expect(valueAfterRedeem(box(60_000), 60_000)).toEqual({ ok: true, value: 0 });
  });

  it("deleting undoes the movement: an investment never below zero, a redemption never above the ceiling (BR1.10)", () => {
    expect(valueAfterDeletion(box(60_000), movement("invest", 50_000))).toEqual({
      ok: true,
      value: 10_000,
    });
    expect(valueAfterDeletion(box(40_000), movement("invest", 50_000))).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "movement.wouldGoNegative" },
    });
    expect(valueAfterDeletion(box(60_000), movement("redeem", 40_000))).toEqual({
      ok: true,
      value: 100_000,
    });
    expect(valueAfterDeletion(box(MAX_SAVINGS_CENTS), movement("redeem", 1))).toMatchObject({
      error: { reason: "value.aboveCeiling" },
    });
    expect(valueAfterDeletion(box(10, true), movement("invest", 1))).toMatchObject({
      error: { reason: "box.archived" },
    });
  });

  it("tells the effect of deleting, for the confirmation (F6)", () => {
    expect(deletionEffect(movement("invest", 50_000))).toEqual({
      month: "2026-12",
      box: "loses",
      balance: "rises",
      amountCents: 50_000,
    });
    expect(deletionEffect(movement("redeem", 1))).toMatchObject({ box: "gains", balance: "falls" });
  });

  it("warns how much the month goes negative after an investment, without blocking (BR1.5)", () => {
    expect(negativeAfterInvest(30_000, 50_000)).toBe(20_000);
    expect(negativeAfterInvest(30_000, 30_000)).toBeNull();
    expect(negativeAfterInvest(-1_000, 1)).toBe(1_001);
  });

  it("encodes and decodes the cursor of the history, and refuses a forged one (NFR1.64)", () => {
    const m = movement("invest", 1);
    const cursor = encodeMovementCursor(m);
    expect(decodeMovementCursor(cursor)).toEqual({
      ok: true,
      value: { occurredOn: "2026-12-05", movementId: m.movementId },
    });
    for (const forged of ["x", "2026-13-01_" + m.movementId, 42, "2026-12-05_; drop"]) {
      expect(decodeMovementCursor(forged)).toMatchObject({ error: { reason: "cursor.invalid" } });
    }
  });
});
