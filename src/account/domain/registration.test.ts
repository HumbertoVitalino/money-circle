import { describe, expect, it } from "vitest";
import {
  displayNameForActivation,
  normalizeEmail,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validateRegistration,
} from "./registration";

describe("BR1.1 email", () => {
  it.each(["ana@exemplo.com", " Ana@Exemplo.com.br ", "a.b+c@sub.dominio.org"])(
    "accepts %j",
    (email) => {
      expect(validateEmail(email)).toBeNull();
    },
  );

  it.each([
    "",
    "ana",
    "ana@",
    "@exemplo.com",
    "ana@exemplo",
    "ana@exemplo.",
    "ana silva@exemplo.com",
  ])("refuses %j", (email) => {
    expect(validateEmail(email)).toEqual({ field: "email", reason: "email.invalid" });
  });

  it("normalises case and spaces", () => {
    expect(normalizeEmail("  Ana@Exemplo.COM ")).toBe("ana@exemplo.com");
  });
});

describe("BR1.2 password", () => {
  it.each(["senha123", "12345abc", "Ação2026"])("accepts %j", (password) => {
    expect(validatePassword(password)).toBeNull();
  });

  it.each(["abc123", "abcdefgh", "12345678", ""])("refuses %j", (password) => {
    expect(validatePassword(password)).toEqual({ field: "password", reason: "password.weak" });
  });
});

describe("BR1.3 display name", () => {
  it("trims and accepts 1 to 60 characters", () => {
    expect(validateDisplayName("  Ana  ")).toBeNull();
    expect(validateDisplayName("a".repeat(60))).toBeNull();
  });

  it("refuses an empty name and names over 60 characters", () => {
    expect(validateDisplayName("   ")).toEqual({
      field: "displayName",
      reason: "displayName.required",
    });
    expect(validateDisplayName("a".repeat(61))).toEqual({
      field: "displayName",
      reason: "displayName.tooLong",
    });
  });
});

describe("sign-up form", () => {
  it("lists every problem in field order", () => {
    expect(validateRegistration({ email: "x", password: "curta", displayName: "" })).toEqual([
      { field: "email", reason: "email.invalid" },
      { field: "password", reason: "password.weak" },
      { field: "displayName", reason: "displayName.required" },
    ]);
    expect(
      validateRegistration({ email: "ana@exemplo.com", password: "senha123", displayName: "Ana" }),
    ).toEqual([]);
  });

  it("falls back to the email local part when the stored name is unusable", () => {
    expect(displayNameForActivation(" Ana ", "ana@exemplo.com")).toBe("Ana");
    expect(displayNameForActivation(null, "beto.silva@exemplo.com")).toBe("beto.silva");
    expect(displayNameForActivation("x".repeat(80), `${"y".repeat(70)}@exemplo.com`)).toHaveLength(
      60,
    );
    expect(displayNameForActivation("", "@exemplo.com")).toBe("Você");
  });
});
