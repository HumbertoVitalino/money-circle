// Onboarding application (intent 261220; FR1.1, FR1.6, FR5.1 to FR5.5): gathers the facts of the
// first steps through the ports of Account, Organizers, PersonalIncome, IncomeSplit and Ledger, all
// bound to the caller and to one transaction. It reads only, and never an income: just whether
// there is a source. The rules over the facts are in domain/first-steps.ts.
import type { AccountPortV1 } from "@/account/contracts/account-port.v1";
import type { IncomeSplitPortV1 } from "@/income-split/contracts/income-split-port.v1";
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
import {
  type FirstStepsFacts,
  guidedStepsOpen,
  type SharedOrganizerFacts,
} from "@/onboarding/domain/first-steps";
import type {
  OrganizersPortV1,
  OrganizerSummaryV1,
} from "@/organizers/contracts/organizers-port.v1";
import type { PersonalIncomePortV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";

export interface FirstStepsDeps {
  account: Pick<AccountPortV1, "getWelcomeState" | "getFirstStepsState">;
  organizers: Pick<
    OrganizersPortV1,
    "listMyOrganizers" | "requireActiveMembership" | "listActiveMembers" | "listPendingInvitations"
  >;
  income: Pick<PersonalIncomePortV1, "listMySources">;
  incomeSplit: Pick<IncomeSplitPortV1, "listWaitingSplits">;
  ledger: Pick<LedgerPortV2, "getTransactionMonthRange">;
  now?: () => Date;
}

/** One shared organizer; the invitations are read only while she is alone there. */
async function organizerFacts(
  organizer: OrganizerSummaryV1,
  waiting: ReadonlySet<string>,
  deps: FirstStepsDeps,
): Promise<Result<SharedOrganizerFacts>> {
  const { organizerId, name } = organizer;
  const caller = await deps.organizers.requireActiveMembership(organizerId);
  if (!caller.ok) return caller;
  const facts = {
    organizerId,
    name,
    mine: caller.value.role === "owner",
    awaitsMyIncome: waiting.has(organizerId),
  };
  if (organizer.activeMemberCount > 1) {
    const members = await deps.organizers.listActiveMembers(organizerId);
    if (!members.ok) return members;
    return ok({
      ...facts,
      otherMembers: members.value
        .filter((m) => m.membershipId !== caller.value.membershipId)
        .map((m) => m.displayName),
      invitation: null,
    });
  }
  const pending = await deps.organizers.listPendingInvitations(organizerId);
  if (!pending.ok) return pending;
  const newest = pending.value.at(-1);
  return ok({
    ...facts,
    otherMembers: [],
    invitation: newest ? { email: newest.email, expiresAt: newest.expiresAt } : null,
  });
}

/** Her organizers whose Divisão of the current month waits for her own income or consent. */
async function waitingForMe(
  shared: readonly OrganizerSummaryV1[],
  deps: FirstStepsDeps,
): Promise<Result<ReadonlySet<string>>> {
  if (!shared.some((o) => o.activeMemberCount > 1)) return ok(new Set());
  const month = monthOf((deps.now ?? (() => new Date()))());
  const waiting = await deps.incomeSplit.listWaitingSplits(month, month);
  if (!waiting.ok) return waiting;
  return ok(new Set(waiting.value.map((split) => split.organizerId)));
}

/** FR5.1, FR5.2: every fact the steps depend on. */
export async function loadFirstSteps(deps: FirstStepsDeps): Promise<Result<FirstStepsFacts>> {
  const welcome = await deps.account.getWelcomeState();
  if (!welcome.ok) return welcome;
  const stored = await deps.account.getFirstStepsState();
  if (!stored.ok) return stored;
  const sources = await deps.income.listMySources();
  if (!sources.ok) return sources;
  const mine = await deps.organizers.listMyOrganizers();
  if (!mine.ok) return mine;
  const range = await deps.ledger.getTransactionMonthRange(mine.value.map((o) => o.organizerId));
  if (!range.ok) return range;

  const shared = mine.value.filter((o) => o.kind === "shared");
  const waiting = await waitingForMe(shared, deps);
  if (!waiting.ok) return waiting;
  const organizers: SharedOrganizerFacts[] = [];
  for (const organizer of shared) {
    const facts = await organizerFacts(organizer, waiting.value, deps);
    if (!facts.ok) return facts;
    organizers.push(facts.value);
  }
  return ok({
    usageMode: stored.value.usageMode,
    leftGuidedSteps: welcome.value.deferredAt !== null,
    dismissed: stored.value.dismissedAt !== null,
    hasIncome: sources.value.length > 0,
    hasExpense: range.value !== null,
    organizers,
  });
}

/**
 * FR1.1, FR1.6: whether the panel sends her to the guided steps. The panel asks on every visit, so
 * the common answers are cheap: who already left them costs one read, and an older account with an
 * income or a shared organizer never reads the rest.
 */
export async function loadGuidedStepsOpen(deps: FirstStepsDeps): Promise<Result<boolean>> {
  const welcome = await deps.account.getWelcomeState();
  if (!welcome.ok) return welcome;
  if (welcome.value.deferredAt !== null) return ok(false);
  const stored = await deps.account.getFirstStepsState();
  if (!stored.ok) return stored;
  if (stored.value.usageMode === null) {
    const sources = await deps.income.listMySources();
    if (!sources.ok) return sources;
    if (sources.value.length > 0) return ok(false);
  }
  const facts = await loadFirstSteps(deps);
  return facts.ok ? ok(guidedStepsOpen(facts.value)) : facts;
}
