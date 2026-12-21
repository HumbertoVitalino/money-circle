// Onboarding domain (intent 261220; FR1.3, FR1.5 to FR1.7, FR5.1): the order of the guided steps on
// the screen. The facts say what is missing (first-steps.ts); this says where to start, what comes
// after each step, the number shown on it and how an answer changes the facts until the server is
// read again. Pure functions, so going back to the app in the middle and going on inside it follow
// the same rules.
import {
  type FirstStepsFacts,
  type GuidedStep,
  nextGuidedStep,
  pathOf,
  referenceOrganizer,
  type SharedOrganizerFacts,
  stepsOf,
  type UsageMode,
} from "./first-steps";

/** The value of `?passo=` of each step the card leads to. */
export const STEP_PARAMS = {
  organizer: "organizador",
  invite: "convite",
  income: "renda",
} as const satisfies Partial<Record<GuidedStep, string>>;

function askedStep(param: unknown): Exclude<GuidedStep, "usage"> | null {
  const entry = Object.entries(STEP_PARAMS).find(([, value]) => value === param);
  return (entry?.[0] as Exclude<GuidedStep, "usage"> | undefined) ?? null;
}

function isMissing(facts: FirstStepsFacts, id: GuidedStep): boolean {
  return stepsOf(facts).some((step) => step.id === id && step.state === "todo");
}

/**
 * The first screen: the step of the address while it is still missing, or the first one missing
 * (FR1.6). Creating an organizer is also open to whoever chose "Só para mim" (FR5.6). Null when
 * there is nothing to do.
 */
export function startingStep(facts: FirstStepsFacts, param: unknown): GuidedStep | null {
  const asked = askedStep(param);
  if (asked === "organizer" && facts.organizers.length === 0) return asked;
  if (asked && isMissing(facts, asked) && (asked !== "invite" || referenceOrganizer(facts))) {
    return asked;
  }
  return nextGuidedStep(facts);
}

const ORDER = ["organizer", "invite", "income"] as const;

/**
 * The step after `current`, done or skipped (FR1.5): the next one still missing that was not
 * skipped. Without an organizer there is nothing to invite to. Null leads to the summary (FR1.7).
 */
export function stepAfter(
  facts: FirstStepsFacts,
  current: GuidedStep,
  skipped: ReadonlySet<GuidedStep>,
): GuidedStep | null {
  return (
    ORDER.find(
      (id) =>
        id !== current &&
        !skipped.has(id) &&
        isMissing(facts, id) &&
        (id !== "invite" || referenceOrganizer(facts) !== null),
    ) ?? null
  );
}

/** FR1.3: which step she is in; the question comes before the number of steps is known. */
export function positionOf(facts: FirstStepsFacts, step: GuidedStep): string {
  if (step === "usage") return "Primeiro passo";
  if (step === "organizer") return "Passo 2 de 4";
  if (step === "invite") return "Passo 3 de 4";
  const path = pathOf(facts);
  if (path === "invited") return "Último passo";
  return path === "shared" ? "Passo 4 de 4" : "Passo 2 de 2";
}

export function withUsage(facts: FirstStepsFacts, usageMode: UsageMode): FirstStepsFacts {
  return { ...facts, usageMode };
}

/** FR5.6: creating an organizer also turns "Só para mim" into "Com outra pessoa". */
export function withOrganizer(
  facts: FirstStepsFacts,
  created: { organizerId: string; name: string },
): FirstStepsFacts {
  const organizer: SharedOrganizerFacts = {
    organizerId: created.organizerId,
    name: created.name,
    mine: true,
    otherMembers: [],
    invitation: null,
    awaitsMyIncome: false,
  };
  return { ...facts, usageMode: "shared", organizers: [...facts.organizers, organizer] };
}

export function withInvitation(
  facts: FirstStepsFacts,
  organizerId: string,
  invitation: { email: string; expiresAt: string },
): FirstStepsFacts {
  return {
    ...facts,
    organizers: facts.organizers.map((o) =>
      o.organizerId === organizerId ? { ...o, invitation } : o,
    ),
  };
}

export function withIncome(facts: FirstStepsFacts): FirstStepsFacts {
  return { ...facts, hasIncome: true };
}
