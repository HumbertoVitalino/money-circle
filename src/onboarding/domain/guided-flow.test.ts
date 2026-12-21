import { describe, expect, it } from "vitest";
import type { FirstStepsFacts, GuidedStep } from "./first-steps";
import {
  positionOf,
  startingStep,
  stepAfter,
  withIncome,
  withInvitation,
  withOrganizer,
  withUsage,
} from "./guided-flow";

// Intent 261220 (FR1.3, FR1.5 to FR1.7, FR5.6): the order of the guided steps on the screen.
const NEW: FirstStepsFacts = {
  usageMode: null,
  leftGuidedSteps: false,
  dismissed: false,
  hasIncome: false,
  hasExpense: false,
  organizers: [],
};
const CASA = { organizerId: "casa", name: "Casa" };
const INVITATION = { email: "beto@exemplo.com", expiresAt: "2026-12-27T15:00:00.000Z" };
const none = new Set<GuidedStep>();

describe("the two paths, step by step", () => {
  it("goes from the question to the organizer, the invitation, the income and the summary", () => {
    expect(startingStep(NEW, undefined)).toBe("usage");
    let facts = withUsage(NEW, "shared");
    expect(stepAfter(facts, "usage", none)).toBe("organizer");
    facts = withOrganizer(facts, CASA);
    expect(stepAfter(facts, "organizer", none)).toBe("invite");
    facts = withInvitation(facts, "casa", INVITATION);
    expect(stepAfter(facts, "invite", none)).toBe("income");
    facts = withIncome(facts);
    expect(stepAfter(facts, "income", none)).toBeNull();
    expect(startingStep(facts, undefined)).toBeNull();
  });

  it("only asks the income of who is alone, and counts each path (FR1.3)", () => {
    const solo = withUsage(NEW, "solo");
    expect(stepAfter(solo, "usage", none)).toBe("income");
    expect(positionOf(NEW, "usage")).toBe("Primeiro passo");
    expect(positionOf(solo, "income")).toBe("Passo 2 de 2");
    const shared = withOrganizer(NEW, CASA);
    expect((["organizer", "invite", "income"] as const).map((s) => positionOf(shared, s))).toEqual([
      "Passo 2 de 4",
      "Passo 3 de 4",
      "Passo 4 de 4",
    ]);
    const invited = {
      ...NEW,
      organizers: [
        { ...CASA, mine: false, otherMembers: ["Ana"], invitation: null, awaitsMyIncome: true },
      ],
    };
    expect(startingStep(invited, undefined)).toBe("income");
    expect(positionOf(invited, "income")).toBe("Último passo");
  });
});

describe("skipping and coming back (FR1.5, FR1.6)", () => {
  it("never offers to invite without an organizer", () => {
    const facts = withUsage(NEW, "shared");
    expect(stepAfter(facts, "organizer", new Set<GuidedStep>(["organizer"]))).toBe("income");
    expect(startingStep(facts, "convite")).toBe("organizer");
  });

  it("goes on past what was skipped, and comes back to it in another visit", () => {
    const facts = withOrganizer(withUsage(NEW, "shared"), CASA);
    expect(stepAfter(facts, "income", new Set<GuidedStep>(["invite", "income"]))).toBeNull();
    expect(startingStep(facts, undefined)).toBe("invite");
  });
});

describe("the step of the address (FR5.1, FR5.6)", () => {
  it("opens it while it is missing, and the first missing one otherwise", () => {
    const facts = withOrganizer(withUsage(NEW, "shared"), CASA);
    expect(startingStep(facts, "renda")).toBe("income");
    expect(startingStep(withIncome(facts), "renda")).toBe("invite");
    expect(startingStep(facts, "organizador")).toBe("invite");
    expect(startingStep(facts, "qualquer")).toBe("invite");
  });

  it("lets who chose Só para mim create an organizer, and changes the choice", () => {
    const solo = withIncome(withUsage(NEW, "solo"));
    expect(startingStep(solo, undefined)).toBeNull();
    expect(startingStep(solo, "organizador")).toBe("organizer");
    const changed = withOrganizer(solo, CASA);
    expect(changed.usageMode).toBe("shared");
    expect(stepAfter(changed, "organizer", none)).toBe("invite");
  });
});
