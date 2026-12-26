// Benefits domain, intent 261206 U7: the rules of a benefit (BR1.1, BR1.2, BR1.4, BR1.6). Pure
// functions over integer cents, answering the Result of contract 7. The database keeps the same
// rules (the kind and name checks, the unique index of the active kind, app.archive_benefit and
// app.restore_benefit) for a call that does not pass here (NFR2.44, NFR2.48).
import type { BenefitKindV1, BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { subCents } from "@/shared-kernel/money";
import { fail, ok, validation } from "@/shared-kernel/result";

/** BR1.1: one value domain for TS, the database check and the screen. */
export const BENEFIT_KINDS: readonly BenefitKindV1[] = ["vr", "va"];
/** BR1.1. */
export const MAX_BENEFIT_NAME_LENGTH = 40;

/** The stable reasons of Benefits (the keys of the pt-BR texts, rules.md). */
export const BENEFIT_REASONS = {
  notFound: "benefit.not_found",
  rechargeNotFound: "recharge.not_found",
  kindTaken: "benefit.kindTaken",
  archived: "benefit.archived",
  kindInvalid: "kind.invalid",
  nameInvalid: "name.invalid",
  amountInvalid: "amount.invalid",
  dateInvalid: "date.invalid",
  dateFuture: "date.future",
  monthInvalid: "month.invalid",
  keyInvalid: "idempotency.invalid",
  idempotencyMismatch: "idempotency.mismatch",
  cursorInvalid: "cursor.invalid",
  invalid: "benefit.invalid",
} as const;

/** The short label of a kind on the screens and marks ("VR", "VA"). */
export function kindLabel(kind: BenefitKindV1): "VR" | "VA" {
  return kind === "vr" ? "VR" : "VA";
}

/** BR1.1: "vr" or "va". */
export function validateKind(raw: unknown): Result<BenefitKindV1> {
  return raw === "vr" || raw === "va" ? ok(raw) : validation("kind", BENEFIT_REASONS.kindInvalid);
}

/** BR1.1: trimmed, 1 to 40 characters. */
export function validateBenefitName(raw: unknown): Result<string> {
  if (typeof raw !== "string") return validation("name", BENEFIT_REASONS.nameInvalid);
  const name = raw.trim();
  if (name.length < 1 || [...name].length > MAX_BENEFIT_NAME_LENGTH) {
    return validation("name", BENEFIT_REASONS.nameInvalid);
  }
  return ok(name);
}

/** BR1.1, BR1.6: one active benefit of each kind; CONFLICT `benefit.kindTaken` otherwise. */
export function checkKindFree(
  kind: BenefitKindV1,
  benefits: Pick<BenefitV1, "benefitId" | "kind" | "archived">[],
  except: string | null = null,
): Result<void> {
  const taken = benefits.some((b) => b.kind === kind && !b.archived && b.benefitId !== except);
  return taken ? fail("CONFLICT", BENEFIT_REASONS.kindTaken) : ok(undefined);
}

/**
 * BR1.2, BR1.4: the recharges up to today minus the expenses paid with it up to today; may be
 * negative. Integer cents; a sum outside the safe range is a defect.
 */
export function balanceOf(rechargedCents: number, spentCents: number): number {
  const balance = subCents(rechargedCents, spentCents);
  if (!balance.ok) throw new RangeError("benefit balance outside the safe integer range");
  return balance.cents;
}

/** BR1.4: the screen shows a negative balance with "(negativo)". */
export function isNegative(benefit: Pick<BenefitV1, "balanceCents">): boolean {
  return benefit.balanceCents < 0;
}

/** BR1.6, R14: the active benefits first (VR, then VA), then the archived ones. */
export function sortBenefits<T extends Pick<BenefitV1, "kind" | "archived">>(benefits: T[]): T[] {
  return [...benefits].sort(
    (a, b) => Number(a.archived) - Number(b.archived) || b.kind.localeCompare(a.kind),
  );
}

/** BR2.1: the benefits a "Pago com" may offer: her active ones. */
export function usableBenefits<T extends Pick<BenefitV1, "archived">>(benefits: T[]): T[] {
  return benefits.filter((b) => !b.archived);
}
