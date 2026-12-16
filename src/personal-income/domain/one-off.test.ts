import { describe, expect, it } from "vitest";
import { ONE_OFF_REASONS, oneOffNotFound, oneOffTotal, validateOneOff } from "./one-off";

// Intent 261206, U2 (BR2.1–BR2.3, BR2.5, BR2.6, AC1.3.5): the one-off income.

const TODAY = "2026-12-07";
const valid = {
  receivedOn: "2026-12-01",
  amountCents: 30_000,
  description: "Bônus",
  idempotencyKey: "0b6f8c62-4a51-4c47-9d0e-2b1a3c4d5e6f",
};

const refusal = (field: string, reason: string) => ({
  ok: false,
  error: { code: "VALIDATION", reason, fields: [{ field, reason }] },
});

describe("date (BR2.1)", () => {
  it.each(["2000-01-01", TODAY, "2024-02-29"])("accepts %s", (receivedOn) => {
    expect(validateOneOff({ ...valid, receivedOn }, TODAY)).toMatchObject({ ok: true });
  });

  it.each(["1999-12-31", "2026-12-08", "2026-02-30", "2026-13-01", "07/12/2026", 20261207, null])(
    "refuses %j",
    (receivedOn) => {
      expect(validateOneOff({ ...valid, receivedOn }, TODAY)).toEqual(
        refusal("receivedOn", ONE_OFF_REASONS.date),
      );
    },
  );
});

describe("amount (BR2.2)", () => {
  it.each([1, 999_999_999])("accepts %i", (amountCents) => {
    expect(validateOneOff({ ...valid, amountCents }, TODAY)).toMatchObject({ ok: true });
  });

  it.each([0, -1, 1_000_000_000, 10.5, "100"])("refuses %j", (amountCents) => {
    expect(validateOneOff({ ...valid, amountCents }, TODAY)).toEqual(
      refusal("amountCents", ONE_OFF_REASONS.amount),
    );
  });
});

describe("description (BR2.3)", () => {
  it("trims and accepts 1 to 140 characters, accents counted once", () => {
    expect(validateOneOff({ ...valid, description: "  Venda  " }, TODAY)).toMatchObject({
      ok: true,
      value: { description: "Venda" },
    });
    expect(validateOneOff({ ...valid, description: "ç".repeat(140) }, TODAY)).toMatchObject({
      ok: true,
    });
  });

  it.each(["", "   ", "x".repeat(141), undefined])("refuses %j", (description) => {
    expect(validateOneOff({ ...valid, description }, TODAY)).toEqual(
      refusal("description", ONE_OFF_REASONS.description),
    );
  });
});

describe("idempotency key (BR2.4)", () => {
  it.each(["", "k".repeat(65), undefined])("refuses %j", (idempotencyKey) => {
    expect(validateOneOff({ ...valid, idempotencyKey }, TODAY)).toEqual(
      refusal("idempotencyKey", ONE_OFF_REASONS.key),
    );
  });

  it("answers the valid one-off income as it will be written", () => {
    expect(validateOneOff(valid, TODAY)).toEqual({ ok: true, value: valid });
  });
});

describe("total and not found (BR2.5, BR2.6)", () => {
  it("sums in integer cents", () => {
    expect(oneOffTotal([{ amountCents: 1 }, { amountCents: 999_999_999 }])).toBe(1_000_000_000);
    expect(oneOffTotal([])).toBe(0);
  });

  it("NOT_FOUND for a one-off income that is not hers", () => {
    expect(oneOffNotFound()).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: ONE_OFF_REASONS.notFound },
    });
  });
});
