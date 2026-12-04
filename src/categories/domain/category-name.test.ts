import { describe, expect, it } from "vitest";
import { normalizeCategoryName, validateCategoryName } from "./category-name";

// BR6.1: 1 to 40 visible characters, trimmed, with inner spaces turned into one.
describe("category name", () => {
  it("is trimmed and has each run of inner spaces turned into one", () => {
    expect(validateCategoryName("  Pet \t  da   casa \n")).toEqual({
      ok: true,
      value: "Pet da casa",
    });
  });

  it("is stored in Unicode NFC, so a decomposed accent is one character", () => {
    const decomposed = "Saúde";
    expect(normalizeCategoryName(decomposed)).toBe("Saúde");
    expect([...normalizeCategoryName(decomposed)]).toHaveLength(5);
  });

  it("accepts 40 characters and refuses 41, counted by code point like the database", () => {
    const forty = "🐶".repeat(40);
    expect(validateCategoryName(forty)).toEqual({ ok: true, value: forty });
    expect(validateCategoryName("a".repeat(41))).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "category.nameTooLong",
        fields: [{ field: "name", reason: "category.nameTooLong" }],
      },
    });
  });

  it.each(["", "   ", "​​", "\u0000"])("refuses %j, which shows nothing", (name) => {
    expect(validateCategoryName(name)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "category.nameRequired" },
    });
  });
});
