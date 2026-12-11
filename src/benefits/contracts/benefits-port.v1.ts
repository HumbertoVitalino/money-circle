// benefits/contracts/benefits-port.v1.ts — owner: Benefits (contract 9, intent 261206, U7)
// The person's meal and food benefits (VR, VA), their recharges and what was paid with them. Every
// operation runs bound to the caller's session: the person is always auth.uid(), never a parameter
// (BR4.1). Errors follow the Result of contract 7:
// - NOT_FOUND for a benefit or recharge that is not hers (never revealed);
// - CONFLICT for a second active benefit of the same kind (`benefit.kindTaken`, BR1.1, also on
//   restore, BR1.6) and for a recharge on an archived benefit (`benefit.archived`, BR1.3);
// - VALIDATION for an invalid kind, name, amount or date (`date.future`, BR1.3), a month that is not
//   "YYYY-MM", and an idempotency key reused with another content (`idempotency.mismatch`).
// Changes decided by the U7 functional design ("Mudanças nos contratos", all additive):
// renameBenefit and restoreBenefit (Q5), listRecharges and deleteRecharge (Q4); listBenefits also
// answers the archived benefits, with `archived: true`, and the balance of each (BR1.2). Code
// generation pages listRecharges (NFR1.72): 50 per page, by date and id, descending.
import type { CategoryId } from "@/categories/contracts/categories-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type BenefitId = string; // UUID
export type BenefitRechargeId = string; // UUID

/** BR1.1: one active benefit of each kind per person. One value domain: TS, DB check and UI. */
export type BenefitKindV1 = "vr" | "va";

export interface BenefitV1 {
  benefitId: BenefitId;
  kind: BenefitKindV1;
  name: string; // 1..40, trimmed
  archived: boolean;
  /**
   * BR1.2: recharges up to today minus the expenses paid with it up to today, in every organizer,
   * also the ones she left. May be negative (BR1.4). Integer cents.
   */
  balanceCents: number;
}

/** BR1.3, BR1.5: one recharge typed by hand. */
export interface BenefitRechargeV1 {
  rechargeId: BenefitRechargeId;
  amountCents: number; // integer cents, 1..9_999_999_999
  rechargedOn: string; // "YYYY-MM-DD", up to today
}

/** NFR1.72: the keyset of the next page of a benefit's recharges; opaque to the screens. */
export type BenefitRechargeCursorV1 = string;

export interface BenefitRechargePageV1 {
  items: BenefitRechargeV1[];
  /** Null on the last page. */
  nextCursor: BenefitRechargeCursorV1 | null;
}

export interface BenefitRechargeInputV1 {
  amountCents: number;
  rechargedOn: string; // "YYYY-MM-DD", up to today in São Paulo
  /** F2: created when the dialog opens; a repeat answers the first result. */
  idempotencyKey: string;
}

/**
 * BR1.7: the use of a benefit in a month, by organizer and category. Both are null on the one row
 * of the organizers she left ("Organizador que você deixou").
 */
export interface BenefitUsageRowV1 {
  organizerId: OrganizerId | null;
  categoryId: CategoryId | null;
  totalCents: number;
  count: number;
}

export interface BenefitsPortV1 {
  /** Her benefits, the archived ones with `archived: true` ("Arquivados"), with the balance. */
  listBenefits(): Promise<Result<BenefitV1[]>>;
  /** BR1.1: the name is trimmed; CONFLICT `benefit.kindTaken` with an active one of the kind. */
  createBenefit(kind: BenefitKindV1, name: string): Promise<Result<BenefitV1>>;
  /** BR1.1 (Q1): also on an archived benefit. */
  renameBenefit(benefitId: BenefitId, name: string): Promise<Result<void>>;
  /** BR1.6: with any balance; the recurring series paid with it lose the mark in the same command. */
  archiveBenefit(benefitId: BenefitId): Promise<Result<void>>;
  /** BR1.6: CONFLICT `benefit.kindTaken` with another active one of the kind. */
  restoreBenefit(benefitId: BenefitId): Promise<Result<void>>;
  /** BR1.3, F2: idempotent by the key; another content with the same key is VALIDATION. */
  recharge(
    benefitId: BenefitId,
    input: BenefitRechargeInputV1,
  ): Promise<Result<{ rechargeId: BenefitRechargeId }>>;
  /** BR1.5, NFR1.72: newest first, 50 per page. */
  listRecharges(
    benefitId: BenefitId,
    cursor?: BenefitRechargeCursorV1,
  ): Promise<Result<BenefitRechargePageV1>>;
  /** BR1.5: the balance follows; there is no edit (Q4). */
  deleteRecharge(rechargeId: BenefitRechargeId): Promise<Result<void>>;
  /** BR1.7: the month's use of one of her benefits; an empty list for a benefit not hers. */
  getUsage(benefitId: BenefitId, month: MonthRef): Promise<Result<BenefitUsageRowV1[]>>;
  /** BR2.1, NFR1.68: the Ledger checks a "Pago com" before writing; one read by primary key. */
  isMyActiveBenefit(benefitId: BenefitId): Promise<Result<boolean>>;
}
