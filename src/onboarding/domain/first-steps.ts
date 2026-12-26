// Onboarding domain (intent 261220; FR1.1, FR1.2, FR1.6, FR5.1 to FR5.6): which first steps a person
// has, how far each one is, whether the guided steps open by themselves, which one comes next and
// whether the card "Primeiros passos" shows. Pure functions over facts of the other modules: only
// the usage choice, "left the guided steps" and the dismissal are stored, so nothing here can
// disagree with the data.

/** The answer to "Como você vai usar?" (FR1.2). */
export type UsageMode = "shared" | "solo";

/** `invited`: she is in a shared organizer someone else created, and created none. */
export type FirstStepsPath = "shared" | "invited" | "solo";

export type FirstStepId = "organizer" | "invite" | "income" | "consent" | "first-expense";

/** `waiting`: the invitation is open and valid; nothing more to do until the other person enters. */
export type FirstStepState = "todo" | "waiting" | "done";

/** The steps with a screen of their own in /boas-vindas. */
export type GuidedStep = "usage" | "organizer" | "invite" | "income";

/** A shared organizer of the person, in the order of the switcher. */
export interface SharedOrganizerFacts {
  organizerId: string;
  name: string;
  /** She is its owner: the one who created it, or who it was handed to. */
  mine: boolean;
  /** The names of the other active members, by joining date. */
  otherMembers: string[];
  /** The newest valid invitation, while she is alone there. */
  invitation: { email: string; expiresAt: string } | null;
  /** The Divisão of the current month waits for her own income (FR5.2). */
  awaitsMyIncome: boolean;
}

export interface FirstStepsFacts {
  usageMode: UsageMode | null;
  /** She left the guided steps, by "Fazer depois" or at their end (decision 2). */
  leftGuidedSteps: boolean;
  /** She dismissed the card (FR5.4). */
  dismissed: boolean;
  hasIncome: boolean;
  hasExpense: boolean;
  /** Her shared organizers, never the Pessoal. */
  organizers: SharedOrganizerFacts[];
}

export interface FirstStep {
  id: FirstStepId;
  state: FirstStepState;
}

/**
 * The data decides before the choice: who created a shared organizer is in the shared path even
 * after "Só para mim" (FR5.6), and an older account without a choice and without a shared
 * organizer follows `solo`.
 */
export function pathOf(facts: FirstStepsFacts): FirstStepsPath {
  if (facts.organizers.some((o) => o.mine)) return "shared";
  if (facts.organizers.length > 0) return "invited";
  return facts.usageMode === "shared" ? "shared" : "solo";
}

function progressOf(organizer: SharedOrganizerFacts): number {
  if (organizer.otherMembers.length > 0) return organizer.awaitsMyIncome ? 2 : 3;
  return organizer.invitation ? 1 : 0;
}

/** The furthest shared organizer, the first one on a tie; the steps are about this one. */
export function referenceOrganizer(facts: FirstStepsFacts): SharedOrganizerFacts | null {
  let best: SharedOrganizerFacts | null = null;
  for (const organizer of facts.organizers) {
    if (!best || progressOf(organizer) > progressOf(best)) best = organizer;
  }
  return best;
}

const doneIf = (done: boolean): FirstStepState => (done ? "done" : "todo");

/** FR5.2: the steps of her path, in order, each with its state. */
export function stepsOf(facts: FirstStepsFacts): FirstStep[] {
  const path = pathOf(facts);
  const income: FirstStep = { id: "income", state: doneIf(facts.hasIncome) };
  if (path === "solo") {
    return [income, { id: "first-expense", state: doneIf(facts.hasExpense) }];
  }
  const reference = referenceOrganizer(facts);
  const together = (reference?.otherMembers.length ?? 0) > 0;
  // Releasing the income to the Divisão only exists once the second person is in (FR5.2).
  const consent: FirstStep[] = together
    ? [{ id: "consent", state: doneIf(!reference?.awaitsMyIncome) }]
    : [];
  if (path === "invited") return [income, ...consent];
  const invite: FirstStepState = together ? "done" : reference?.invitation ? "waiting" : "todo";
  return [
    { id: "organizer", state: doneIf(reference !== null) },
    { id: "invite", state: invite },
    income,
    ...consent,
  ];
}

/** FR1.2, FR4.4: the question is only for whoever has not answered it and shares nothing yet. */
function asksUsage(facts: FirstStepsFacts): boolean {
  return facts.usageMode === null && facts.organizers.length === 0;
}

const GUIDED: readonly FirstStepId[] = ["organizer", "invite", "income"];

/** FR1.6: the first guided step still missing; null when the guided steps have nothing to ask. */
export function nextGuidedStep(facts: FirstStepsFacts): GuidedStep | null {
  if (asksUsage(facts)) return "usage";
  const next = stepsOf(facts).find((step) => step.state === "todo" && GUIDED.includes(step.id));
  return (next?.id as GuidedStep | undefined) ?? null;
}

/**
 * FR1.1, FR1.6, FR5.5 (decision 3): whether the panel sends her to the guided steps. She never left
 * them, and either began (answered the question) or has neither income nor shared organizer. With
 * nothing left to ask they never open, so the panel and the steps cannot send her back and forth.
 */
export function guidedStepsOpen(facts: FirstStepsFacts): boolean {
  if (facts.leftGuidedSteps) return false;
  const began = facts.usageMode !== null;
  const isNew = !facts.hasIncome && facts.organizers.length === 0;
  return (began || isNew) && nextGuidedStep(facts) !== null;
}

/** What the card and the guided steps show: never an income, only whether each step is done. */
export interface FirstStepsView {
  path: FirstStepsPath;
  steps: FirstStep[];
  /** The organizer the steps are about; null while she has no shared one. */
  organizer: { organizerId: string; name: string } | null;
  /** FR5.3: who is already in, besides her. */
  otherMembers: string[];
  /** FR5.3: the open invitation, while she is alone. */
  invitation: { email: string; expiresAt: string } | null;
}

export function viewOf(facts: FirstStepsFacts): FirstStepsView {
  const reference = referenceOrganizer(facts);
  return {
    path: pathOf(facts),
    steps: stepsOf(facts),
    organizer: reference ? { organizerId: reference.organizerId, name: reference.name } : null,
    otherMembers: reference?.otherMembers ?? [],
    invitation: reference?.invitation ?? null,
  };
}

/** FR5.4, FR5.5: until everything is done, unless she dismissed it. Waiting is not done. */
export function showsFirstStepsCard(facts: FirstStepsFacts): boolean {
  return !facts.dismissed && stepsOf(facts).some((step) => step.state !== "done");
}
