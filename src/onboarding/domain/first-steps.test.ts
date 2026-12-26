import { describe, expect, it } from "vitest";
import {
  type FirstStepsFacts,
  guidedStepsOpen,
  nextGuidedStep,
  pathOf,
  referenceOrganizer,
  type SharedOrganizerFacts,
  showsFirstStepsCard,
  stepsOf,
  viewOf,
} from "./first-steps";

// Intent 261220: FR1.1, FR1.2, FR1.6 and FR5.1 to FR5.6 as a table of cases.

const CASA: SharedOrganizerFacts = {
  organizerId: "casa",
  name: "Casa",
  mine: true,
  otherMembers: [],
  invitation: null,
  awaitsMyIncome: false,
};
const INVITED = { email: "beto@exemplo.com", expiresAt: "2026-12-27T15:00:00.000Z" };
const TOGETHER: SharedOrganizerFacts = { ...CASA, otherMembers: ["Beto"], awaitsMyIncome: true };
/** An organizer of someone else, where she arrived by invitation. */
const OF_BETO: SharedOrganizerFacts = { ...TOGETHER, mine: false };

function facts(over: Partial<FirstStepsFacts> = {}): FirstStepsFacts {
  return {
    usageMode: null,
    leftGuidedSteps: false,
    dismissed: false,
    hasIncome: false,
    hasExpense: false,
    organizers: [],
    ...over,
  };
}

const summary = (f: FirstStepsFacts) => stepsOf(f).map((s) => `${s.id}:${s.state}`);

describe("pathOf (FR1.2, FR4.4, FR5.6)", () => {
  it.each([
    ["chose another person", facts({ usageMode: "shared" }), "shared"],
    ["chose only her", facts({ usageMode: "solo" }), "solo"],
    ["older account without choice nor organizer", facts({ hasIncome: true }), "solo"],
    [
      "chose only her, then created one",
      facts({ usageMode: "solo", organizers: [CASA] }),
      "shared",
    ],
    ["older account that created one", facts({ organizers: [CASA] }), "shared"],
    ["only in someone else's", facts({ usageMode: "shared", organizers: [OF_BETO] }), "invited"],
    ["in both", facts({ organizers: [OF_BETO, CASA] }), "shared"],
  ])("%s", (_name, given, path) => {
    expect(pathOf(given)).toBe(path);
  });
});

describe("stepsOf (FR5.2, FR5.3)", () => {
  it.each([
    [
      "nothing done yet",
      facts({ usageMode: "shared" }),
      ["organizer:todo", "invite:todo", "income:todo"],
    ],
    [
      "the invitation waits for the other person",
      facts({ organizers: [{ ...CASA, invitation: INVITED }], hasIncome: true }),
      ["organizer:done", "invite:waiting", "income:done"],
    ],
    [
      "the invitation expired: inviting is to do again",
      facts({ organizers: [CASA], hasIncome: true }),
      ["organizer:done", "invite:todo", "income:done"],
    ],
    [
      "the second person entered: releasing the income appears",
      facts({ organizers: [TOGETHER], hasIncome: true }),
      ["organizer:done", "invite:done", "income:done", "consent:todo"],
    ],
    [
      "arrived by invitation",
      facts({ organizers: [{ ...OF_BETO, awaitsMyIncome: false }], hasIncome: true }),
      ["income:done", "consent:done"],
    ],
    [
      "only her",
      facts({ usageMode: "solo", hasIncome: true }),
      ["income:done", "first-expense:todo"],
    ],
  ])("%s", (_name, given, steps) => {
    expect(summary(given)).toEqual(steps);
  });
});

describe("referenceOrganizer", () => {
  it("is the furthest one, and the first on a tie", () => {
    const viagem = { ...CASA, organizerId: "viagem", name: "Viagem" };
    const open = { ...viagem, invitation: INVITED };
    const ready = { ...TOGETHER, organizerId: "ready", awaitsMyIncome: false };
    const of = (...organizers: SharedOrganizerFacts[]) =>
      referenceOrganizer(facts({ organizers }))?.organizerId;
    expect(of()).toBeUndefined();
    expect(of(CASA, viagem)).toBe("casa");
    expect(of(CASA, open)).toBe("viagem");
    expect(of(open, TOGETHER)).toBe("casa");
    expect(of(TOGETHER, ready)).toBe("ready");
  });
});

describe("guidedStepsOpen and nextGuidedStep (FR1.1, FR1.6, FR5.5)", () => {
  it.each([
    ["a new person is asked how she will use it", facts(), true, "usage"],
    // FR1.1: a starting wealth does not count; only income, organizer and "Fazer depois" do.
    ["she comes back after choosing", facts({ usageMode: "shared" }), true, "organizer"],
    [
      "she comes back after creating",
      facts({ usageMode: "shared", organizers: [CASA] }),
      true,
      "invite",
    ],
    [
      "she comes back after inviting",
      facts({ usageMode: "shared", organizers: [{ ...CASA, invitation: INVITED }] }),
      true,
      "income",
    ],
    ["only her, without income", facts({ usageMode: "solo" }), true, "income"],
    ["nothing left to ask", facts({ usageMode: "solo", hasIncome: true }), false, null],
    ["she left", facts({ leftGuidedSteps: true }), false, "usage"],
    ["older account with income", facts({ hasIncome: true }), false, "usage"],
    ["older account with an organizer", facts({ organizers: [CASA] }), false, "invite"],
    ["arrived by invitation", facts({ organizers: [OF_BETO] }), false, "income"],
  ])("%s", (_name, given, open, next) => {
    expect(guidedStepsOpen(given)).toBe(open);
    expect(nextGuidedStep(given)).toBe(next);
  });
});

describe("showsFirstStepsCard (FR5.4, FR5.5)", () => {
  const done = facts({
    organizers: [{ ...TOGETHER, awaitsMyIncome: false }],
    hasIncome: true,
    leftGuidedSteps: true,
  });

  it.each([
    ["everything done", done, false],
    ["something missing", { ...done, hasIncome: false }, true],
    [
      "waiting for the other person",
      facts({ organizers: [{ ...CASA, invitation: INVITED }], hasIncome: true }),
      true,
    ],
    ["dismissed, with something missing", { ...done, hasIncome: false, dismissed: true }, false],
    [
      "older account with income and an expense",
      facts({ hasIncome: true, hasExpense: true }),
      false,
    ],
    ["older account without income", facts({ hasExpense: true, leftGuidedSteps: true }), true],
  ])("%s", (_name, given, shown) => {
    expect(showsFirstStepsCard(given)).toBe(shown);
  });

  it("shows the furthest organizer, who is in it and the open invitation", () => {
    expect(viewOf(done)).toEqual({
      path: "shared",
      steps: stepsOf(done),
      organizer: { organizerId: "casa", name: "Casa" },
      otherMembers: ["Beto"],
      invitation: null,
    });
    expect(viewOf(facts({ organizers: [{ ...CASA, invitation: INVITED }] }))).toMatchObject({
      otherMembers: [],
      invitation: INVITED,
    });
  });
});
