import { describe, expect, it } from "vitest";
import { personInitial } from "./person-initial";

// Intent 261214 (FR6.1): the letter of the Perfil shortcut on the panel.
describe("personInitial", () => {
  const of = (displayName: string | null, verifiedEmail = "bia@exemplo.com") =>
    personInitial({ displayName, verifiedEmail });

  it.each([
    ["Ana", "A"],
    ["  érica lima", "É"],
    ["(Beto)", "B"],
    ["7 de ouros", "7"],
  ])("takes the first letter or digit of the name %j", (name, initial) => {
    expect(of(name)).toBe(initial);
  });

  it.each([null, "", "   "])("without a name (%j), takes it from the email", (name) => {
    expect(of(name)).toBe("B");
  });

  it("has none when there is no letter at all: the link shows the icon", () => {
    expect(of("✨")).toBeNull();
  });
});
