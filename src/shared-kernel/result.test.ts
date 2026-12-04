import { describe, expect, it } from "vitest";
import { fail, isUuid, notFound, ok, validation } from "./result";

describe("Result helpers (contract 7)", () => {
  it("builds success and failure values", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
    expect(fail("CONFLICT", "category.duplicate")).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "category.duplicate" },
    });
  });

  it("answers NOT_FOUND for non-members, never FORBIDDEN", () => {
    expect(notFound()).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "organizer.not_found" },
    });
  });

  it("carries field problems for VALIDATION", () => {
    expect(validation("amountCents", "amount.zero")).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "amount.zero",
        fields: [{ field: "amountCents", reason: "amount.zero" }],
      },
    });
  });

  it("recognises opaque UUIDs only", () => {
    expect(isUuid("6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f")).toBe(true);
    expect(isUuid("6f1f5a0e")).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
