import { describe, expect, it } from "vitest";
import { validateCardName, validateClosingDay } from "./card";

describe("BR16.1 card name", () => {
  it("trims the name and accepts 1 to 40 characters", () => {
    expect(validateCardName("  Nubank  ")).toEqual({ ok: true, value: "Nubank" });
    expect(validateCardName("x".repeat(40))).toMatchObject({ ok: true });
  });

  it.each([
    ["", "card.nameRequired"],
    ["   ", "card.nameRequired"],
    ["x".repeat(41), "card.nameTooLong"],
    [7, "card.nameRequired"],
  ])("refuses %j with %s", (name, reason) => {
    expect(validateCardName(name)).toMatchObject({ error: { code: "VALIDATION", reason } });
  });
});

describe("BR16.1 closing day", () => {
  it("accepts the days 1 to 31", () => {
    expect(validateClosingDay(1)).toEqual({ ok: true, value: 1 });
    expect(validateClosingDay(31)).toEqual({ ok: true, value: 31 });
  });

  it.each([0, 32, 5.5, "5", null])("refuses %j (Informe um dia entre 1 e 31)", (day) => {
    expect(validateClosingDay(day)).toMatchObject({ error: { reason: "card.closingDay" } });
  });
});
