// IncomeSplit application (intent 261206, U1): the consent to use the profile income in an
// organizer (F6, BR3.1), who sees its value (F8, BR3.2) and stopping to use it (F9, BR3.3). Each
// one runs in one person transaction and answers only what the caller already knows: never
// another member's income (BR2.5). The income itself is recorded in the profile (PersonalIncome).
import { type IncomeVisibility, validateVisibility } from "@/income-split/domain/income";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok } from "@/shared-kernel/result";
import { type IncomeSplitDeps, requireSplit } from "./deps";

/**
 * F6, BR3.1: the caller's consent in the organizer, with "só a proporção" and the server's time.
 * Giving it again changes nothing (`created` is false).
 */
export async function giveConsent(
  input: { organizerId: string },
  deps: IncomeSplitDeps,
): Promise<Result<{ created: boolean }>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope;
  const created = await deps.settings.giveConsent({
    membershipId: scope.value.membership.membershipId,
    organizerId: input.organizerId,
  });
  return ok({ created });
}

/** F8, BR3.2: "Só a proporção" or "O valor", after the consent was given. */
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
 * F9, BR3.3, BR2.7: "Parar de usar minha renda nesta Divisão". The database freezes the closed
 * ready months with the reason consent-withdrawn, then deletes the caller's consent and
 * preference in the organizer; the open months show "falta o consentimento" again. Answers how
 * many months were frozen.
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
