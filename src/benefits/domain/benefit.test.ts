import { describe, expect, it } from "vitest";
import {
  balanceOf,
  checkKindFree,
  isNegative,
  kindLabel,
  sortBenefits,
  usableBenefits,
  validateBenefitName,
  validateKind,
} from "./benefit";

// Intent 261206, U7: the rules of a benefit (BR1.1, BR1.2, BR1.4, BR1.6).
const b = (benefitId: string, kind: "vr" | "va", archived = false) => ({
  benefitId,
  kind,
  archived,
});

describe("benefit rules", () => {
  it("accepts only the kinds vr and va (BR1.1)", () => {
    expect(validateKind("vr")).toEqual({ ok: true, value: "vr" });
    expect(validateKind("va")).toEqual({ ok: true, value: "va" });
    expect(validateKind("VR")).toMatchObject({ error: { reason: "kind.invalid" } });
    expect(validateKind(undefined)).toMatchObject({ error: { code: "VALIDATION" } });
  });

  it("trims the name and keeps 1 to 40 characters (BR1.1)", () => {
    expect(validateBenefitName("  VR Ticket ")).toEqual({ ok: true, value: "VR Ticket" });
    expect(validateBenefitName("é".repeat(40)).ok).toBe(true);
    expect(validateBenefitName("x".repeat(41))).toMatchObject({
      error: { reason: "name.invalid" },
    });
    expect(validateBenefitName("   ")).toMatchObject({ error: { reason: "name.invalid" } });
    expect(validateBenefitName(3)).toMatchObject({
      error: { reason: "name.invalid", fields: [{ field: "name" }] },
    });
  });

  it("one active benefit of each kind; archived ones and the benefit itself do not count (BR1.6)", () => {
    expect(checkKindFree("vr", [b("1", "vr", true), b("2", "va")]).ok).toBe(true);
    expect(checkKindFree("vr", [b("1", "vr")])).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "benefit.kindTaken" },
    });
    expect(checkKindFree("vr", [b("1", "vr")], "1").ok).toBe(true);
  });

  it("the balance is recharges minus spent and may be negative (BR1.2, BR1.4)", () => {
    expect(balanceOf(80_000, 85_000)).toBe(-5_000);
    expect(isNegative({ balanceCents: -5_000 })).toBe(true);
    expect(isNegative({ balanceCents: 0 })).toBe(false);
    expect(() => balanceOf(Number.MAX_SAFE_INTEGER, -1)).toThrow(RangeError);
  });

  it("orders active first, VR before VA, and offers only active ones to the Pago com", () => {
    const list = [b("1", "va", true), b("2", "va"), b("3", "vr")];
    expect(sortBenefits(list).map((x) => x.benefitId)).toEqual(["3", "2", "1"]);
    expect(usableBenefits(list).map((x) => x.benefitId)).toEqual(["2", "3"]);
  });

  it("labels the kinds as the screens show them", () => {
    expect(kindLabel("vr")).toBe("VR");
    expect(kindLabel("va")).toBe("VA");
  });
});
