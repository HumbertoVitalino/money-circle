// IncomeSplit application: report or change the income of a month (F1), choose who sees its
// value (BR20.5) and stop using the income (F6). Each one runs in one person transaction and
// answers only what the caller already knows: never another member's income (BR20.12).
import {
  checkConsent,
  DEFAULT_VISIBILITY,
  type IncomeVisibility,
  validateIncomeAmount,
  validateIncomeMonth,
  validateVisibility,
} from "@/income-split/domain/income";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
import { fail, ok } from "@/shared-kernel/result";
import { type IncomeSplitDeps, requireSplit } from "./deps";

export interface SaveIncomeInput {
  organizerId: string;
  month: unknown;
  amountCents: unknown;
  /** BR20.5: kept for every month of the organizer; "proportion" on the first income. */
  visibility?: unknown;
  /** BR20.6: the box "Concordo em usar minha renda…", required on the first income. */
  acceptConsent?: boolean;
}

/**
 * F1, BR20.3, BR20.6, BR20.11, NFR7.15, NFR9.27: saves the caller's own income of a month up to
 * the current one. A frozen month no longer changes; the first income records the consent; a
 * second send of the same month changes the same row (upsert).
 */
export async function saveIncome(
  input: SaveIncomeInput,
  deps: IncomeSplitDeps,
): Promise<Result<{ month: string; amountCents: number; visibility: IncomeVisibility }>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope;
  const amount = validateIncomeAmount(input.amountCents);
  if (!amount.ok) return amount;
  const month = validateIncomeMonth(input.month, monthOf((deps.now ?? (() => new Date()))()));
  if (!month.ok) return month;
  const requested = input.visibility === undefined ? null : validateVisibility(input.visibility);
  if (requested && !requested.ok) return requested;

  if (await deps.split.findFrozen(input.organizerId, month.value)) {
    return fail("VALIDATION", "income.frozen", [{ field: "month", reason: "income.frozen" }]);
  }
  const membershipId = scope.value.membership.membershipId;
  const settings = await deps.settings.findOwn(membershipId);
  const consent = checkConsent({
    hasConsent: settings !== null,
    acceptsNow: input.acceptConsent === true,
  });
  if (!consent.ok) return consent;

  const visibility = requested?.value ?? settings?.visibility ?? DEFAULT_VISIBILITY;
  if (consent.value.recordConsent) {
    await deps.settings.create({ membershipId, organizerId: input.organizerId, visibility });
  } else if (settings && settings.visibility !== visibility) {
    await deps.settings.updateVisibility(membershipId, visibility);
  }
  const saved = await deps.incomes.save({
    organizerId: input.organizerId,
    membershipId,
    month: month.value,
    amountCents: amount.value,
  });
  return ok({ month: saved.month, amountCents: saved.amountCents, visibility });
}

/** BR20.5: "Só a proporção" or "O valor", after the consent was given. */
export async function chooseVisibility(
  input: { organizerId: string; visibility: unknown },
  deps: IncomeSplitDeps,
): Promise<Result<{ visibility: IncomeVisibility }>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope;
  const visibility = validateVisibility(input.visibility);
  if (!visibility.ok) return visibility;
  const membershipId = scope.value.membership.membershipId;
  const changed = await deps.settings.updateVisibility(membershipId, visibility.value);
  if (!changed) {
    return fail("VALIDATION", "income.consentRequired", [
      { field: "consent", reason: "income.consentRequired" },
    ]);
  }
  return ok({ visibility: visibility.value });
}

/**
 * F6, BR20.6, NFR7.15: "Parar de usar minha renda". The database freezes the closed months, then
 * deletes the caller's incomes and preference in the organizer; she is "missing" again in the
 * open months. Answers how many months were frozen.
 */
export async function withdrawConsent(
  input: { organizerId: string },
  deps: IncomeSplitDeps,
): Promise<Result<{ frozenMonths: number }>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope;
  const frozenMonths = await deps.split.withdrawConsent(input.organizerId);
  deps.onFrozen?.(frozenMonths);
  return ok({ frozenMonths });
}
