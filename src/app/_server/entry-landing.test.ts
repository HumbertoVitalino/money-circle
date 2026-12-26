import { describe, expect, it } from "vitest";
import { entryLanding } from "./entry-landing";

// Intent 261220 (FR4.2, NFR2): the legal texts first, then the open invitation, then the panel.
describe("entryLanding", () => {
  it.each([
    [{ acceptancePending: false, hasInvite: false }, "/painel"],
    [{ acceptancePending: false, hasInvite: true }, "/convite"],
    [{ acceptancePending: true, hasInvite: false }, "/antes-de-comecar"],
    [{ acceptancePending: true, hasInvite: true }, "/antes-de-comecar"],
  ] as const)("%o goes to %s", (facts, landing) => {
    expect(entryLanding(facts)).toBe(landing);
  });
});
