// Composition of the first steps for the screens (server only; intent 261220: FR1.1, FR1.2, FR4.3,
// FR5.1 to FR5.6). Each call opens the person's transaction (path 1) and builds the ports over that
// `tx`, the same ones the panel uses; none takes a person. "Fazer depois" and the end of the guided
// steps are deferWelcomeFor (personal-balance-use-cases.ts), and opening the Divisão of an organizer
// is switchOrganizerFor: both already existed.
import type { UsageModeV1 } from "@/account/contracts/account-port.v1";
import {
  type FirstStepsDeps,
  loadFirstSteps,
  loadGuidedStepsOpen,
} from "@/onboarding/application/load-first-steps";
import {
  type FirstStepsFacts,
  type FirstStepsView,
  showsFirstStepsCard,
  viewOf,
} from "@/onboarding/domain/first-steps";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import type { PersonSession } from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { notFound, ok } from "@/shared-kernel/result";
import { createOrganizerFor } from "./organizer-use-cases";
import type { BalanceServices } from "./personal-balance-deps";
import { type BalanceOptions, readBlock, runBalance } from "./personal-balance-use-cases";
import type { Services } from "./use-cases";

export const ONBOARDING_ROUTES = {
  chooseUsage: "first_steps.choose",
  dismiss: "first_steps.dismiss",
} as const;

function depsOf(
  balance: BalanceServices,
  services: Services,
  options: BalanceOptions,
): FirstStepsDeps {
  const now = options.now;
  return {
    account: services.account,
    organizers: services.organizers,
    ledger: services.ledger,
    income: balance.income,
    incomeSplit: balance.incomeSplit,
    ...(now ? { now: () => now } : {}),
  };
}

/** FR1.1, FR1.6: whether the panel sends her to the guided steps, read after the acceptance. */
export async function guidedStepsOpenFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<boolean> {
  const open = await runBalance(session, options, (balance, services) =>
    loadGuidedStepsOpen(depsOf(balance, services, options)),
  );
  // Unreadable facts never hold her out of the panel, which shows its own states.
  return open.ok && open.value;
}

/** /boas-vindas (FR1.2 to FR1.7): the facts the guided steps start from. */
export function loadFirstStepsFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<FirstStepsFacts>> {
  return runBalance(session, options, (balance, services) =>
    loadFirstSteps(depsOf(balance, services, options)),
  );
}

/** The card "Primeiros passos" of the panel; null when there is nothing to show (FR5.4, FR5.5). */
export function loadFirstStepsBlock(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<FirstStepsView | null>> {
  return readBlock("first-steps", options, (correlationId) =>
    runBalance(session, { ...options, correlationId }, async (balance, services) => {
      // A dismissed card costs one read (FR5.4).
      const stored = await services.account.getFirstStepsState();
      if (!stored.ok) return stored;
      if (stored.value.dismissedAt !== null) return ok(null);
      const facts = await loadFirstSteps(depsOf(balance, services, options));
      if (!facts.ok) return facts;
      return ok(showsFirstStepsCard(facts.value) ? viewOf(facts.value) : null);
    }),
  );
}

/** FR1.2, FR5.6: the answer to "Como você vai usar?"; it may change. */
export function chooseUsageFor(
  session: PersonSession,
  input: { mode: UsageModeV1 },
  options: BalanceOptions = {},
): Promise<Result<void>> {
  return runBalance(session, options, (_balance, services) =>
    services.account.setUsageMode(input.mode),
  );
}

/**
 * FR1.6, FR2.1: the organizer of the guided steps. Whoever already created one (an answer lost on
 * the way, another tab) gets that one back, so the steps never create it twice; the other ways to
 * create go on allowing as many as she wants.
 */
export async function createFirstOrganizerFor(
  session: PersonSession,
  input: { name: string },
): Promise<Result<OrganizerCreated>> {
  const facts = await loadFirstStepsFor(session);
  if (!facts.ok) return facts;
  const mine = facts.value.organizers.find((organizer) => organizer.mine);
  return mine
    ? ok({ organizerId: mine.organizerId, name: mine.name })
    : createOrganizerFor(session, input);
}

/** FR5.4: "Dispensar"; the first moment is kept. */
export function dismissFirstStepsFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<void>> {
  return runBalance(session, options, (_balance, services) => services.account.dismissFirstSteps());
}

export interface JoinedOrganizer {
  organizerId: string;
  name: string;
  /** The other active members, by joining date. */
  otherMembers: string[];
  /** FR4.3: whoever already has an income goes to the Divisão instead of informing it. */
  hasIncome: boolean;
}

/**
 * /boas-vindas/organizador/[id] (FR4.3): the confirmation for who just entered. NOT_FOUND for
 * whoever is not an active member, and for the Pessoal, which nobody enters.
 */
export function loadJoinedOrganizerFor(
  session: PersonSession,
  organizerId: string,
  options: BalanceOptions = {},
): Promise<Result<JoinedOrganizer>> {
  return runBalance(session, options, async (balance, services) => {
    const caller = await services.organizers.requireActiveMembership(organizerId);
    if (!caller.ok) return caller;
    if (caller.value.organizerKind !== "shared") return notFound();
    const mine = await services.organizers.listMyOrganizers();
    if (!mine.ok) return mine;
    const members = await services.organizers.listActiveMembers(organizerId);
    if (!members.ok) return members;
    const sources = await balance.income.listMySources();
    if (!sources.ok) return sources;
    return ok({
      organizerId,
      name: mine.value.find((o) => o.organizerId === organizerId)?.name ?? "",
      otherMembers: members.value
        .filter((m) => m.membershipId !== caller.value.membershipId)
        .map((m) => m.displayName),
      hasIncome: sources.value.length > 0,
    });
  });
}
