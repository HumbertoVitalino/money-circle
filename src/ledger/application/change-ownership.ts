// Ledger application, intent 261206 U3: "De quem é" changed alone on the edit screen (BR1.1 to
// BR1.6, BR4.1, BR5.3), logged as transaction.ownership. It replaces the "Dividida / Individual"
// of U6 (change-split-mode.ts). Any active member may change it, as the edit allows. A single
// transaction or an occurrence ("só este mês") changes alone, or with "este e os próximos" the
// series and its occurrences from that month on; an installment changes the whole purchase and
// every installment, which keep their ids. The database decides the confirmation of each row
// (BR3.6); a named membership it refuses comes back as VALIDATION (NFR7.14).
import type { ExpenseViewV2 } from "@/ledger/contracts/ledger-port.v2";
import { type OwnershipChoice, resolveOwnership } from "@/ledger/domain/ownership";
import type { OccurrenceScope } from "@/ledger/domain/recurring-rules";
import { paidWithFits } from "@/ledger/domain/transaction-rules";
import type { TransactionRecord } from "@/ledger/infrastructure/transaction-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";
import {
  type EditDeps,
  findVisible,
  PAID_WITH_CHANGE_FIRST,
  transactionNotFound,
} from "./edit-transaction";
import { type LedgerDeps, required, toExpenseView } from "./record-transaction";
import { withRefusals } from "./ledger-refused";

/** The stored choice of a row, to compare with what a write asks. */
export function storedChoice(record: {
  ownership: TransactionRecord["ownership"];
  ownerMembershipId: string | null;
}): OwnershipChoice | null {
  return record.ownership
    ? { ownership: record.ownership, ownerMembershipId: record.ownerMembershipId }
    : null;
}

/**
 * BR1.1 to BR1.3, BR1.6: the choice a write asks, checked against the organizer's active
 * members when it names one. Undefined or null asks nothing (the edit keeps the stored choice).
 */
export async function askedOwnership(
  deps: Pick<LedgerDeps, "organizers">,
  input: {
    organizerId: string;
    organizerKind: "personal" | "shared";
    authorMembershipId: string;
    stored: OwnershipChoice | null;
    requested: unknown;
  },
): Promise<Result<{ ownership?: OwnershipChoice }>> {
  if (input.requested === undefined || input.requested === null) return ok({});
  const named =
    typeof input.requested === "object" &&
    (input.requested as { ownership?: unknown }).ownership === "member";
  // Without the port, only the database checks the named membership (22023, NFR7.14).
  let activeMembershipIds: string[] | null = null;
  if (named && deps.organizers.listActiveMembers) {
    const members = await deps.organizers.listActiveMembers(input.organizerId);
    if (!members.ok) return members;
    activeMembershipIds = members.value.map((m) => m.membershipId);
  }
  const resolved = resolveOwnership({
    organizerKind: input.organizerKind,
    requested: input.requested,
    authorMembershipId: input.authorMembershipId,
    activeMembershipIds,
    stored: input.stored,
  });
  if (!resolved.ok) return resolved;
  return ok(resolved.value ? { ownership: resolved.value } : {});
}

export interface ChangeOwnershipInput {
  organizerId: string;
  transactionId: string;
  ownership: unknown;
  /** Only for an occurrence: "só este mês" (default) or "este e os próximos" (BR5.3). */
  scope?: OccurrenceScope;
}

export type ChangeOwnershipDeps = Pick<
  EditDeps,
  "organizers" | "transactions" | "series" | "purchases"
>;

export function changeOwnership(
  input: ChangeOwnershipInput,
  deps: ChangeOwnershipDeps,
): Promise<Result<ExpenseViewV2>> {
  return withRefusals(async () => {
    const found = await findVisible(deps, input.organizerId, input.transactionId);
    if (!found.ok) return found;
    const record = found.value;
    if (input.ownership === undefined || input.ownership === null) {
      return validation("ownership", "ownership.invalid");
    }
    const asked = await askedOwnership(deps, {
      organizerId: input.organizerId,
      organizerKind: record.organizerKind,
      authorMembershipId: record.authorMembershipId,
      stored: storedChoice(record),
      requested: input.ownership,
    });
    if (!asked.ok) return asked;
    const choice = asked.value.ownership;
    if (!choice) return validation("ownership", "ownership.notAllowed");
    // Intent 261206, U7 (BR2.4, NFR3.54): an expense paid with a benefit stays "Só minha" until
    // its "Pago com" changes.
    if (
      record.paidWithBenefit !== null &&
      !paidWithFits({ ownership: choice, cardId: record.cardId, installments: false })
    ) {
      return validation("paidWith", PAID_WITH_CHANGE_FIRST);
    }
    return applyOwnership(record, choice, input.scope ?? "only", deps);
  });
}

/**
 * Writes a choice already checked: the whole purchase for an installment (BR5.3), the series and
 * its occurrences from this month on for "este e os próximos", else the row alone.
 */
export async function applyOwnership(
  record: TransactionRecord,
  choice: OwnershipChoice,
  scope: OccurrenceScope,
  deps: ChangeOwnershipDeps,
): Promise<Result<ExpenseViewV2>> {
  if (record.installmentPurchaseId) {
    const purchases = required(deps.purchases, "the purchase repository");
    if (!(await purchases.setOwnership(record.installmentPurchaseId, choice))) {
      return transactionNotFound();
    }
  } else if (scope === "forward" && record.recurringSeriesId && record.occurrenceMonth) {
    const series = required(deps.series, "the series repository");
    if (!(await series.setOwnership(record.recurringSeriesId, choice))) {
      return transactionNotFound();
    }
    await series.setOccurrencesOwnershipFrom(
      record.recurringSeriesId,
      record.occurrenceMonth,
      choice,
    );
  } else if (!(await deps.transactions.setOwnership(record.transactionId, choice))) {
    return transactionNotFound();
  }
  const updated = await deps.transactions.findById(record.transactionId);
  return updated ? ok(toExpenseView(updated)) : transactionNotFound();
}
