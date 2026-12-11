// Ledger application, intent 261206 U3: what the author decides about a refused expense (BR4.1,
// BR4.4, BR5.3, BR5.4). "Fica só minha" writes ownership author and "Dividir" ownership split,
// as change-ownership does, which clears the named membership and the confirmation and takes
// the expense out of the refused list; both are logged as transaction.ownership. "Apagar" is the
// delete of today, with its own log codes. In a series, "só este mês" decides the occurrence and
// "este e os próximos" the series from that month on; an installment decides the whole purchase.
// Only the author sees these actions (BR4.3); the other members use the edit and the delete.
import type { ExpenseViewV2 } from "@/ledger/contracts/ledger-port.v2";
import type { OccurrenceScope } from "@/ledger/domain/recurring-rules";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, notFound, validation } from "@/shared-kernel/result";
import { applyOwnership, type ChangeOwnershipDeps } from "./change-ownership";
import { findVisible } from "./edit-transaction";
import { CONFLICT_ANSWERED, EXPENSE_NOT_FOUND, withRefusals } from "./ledger-refused";

/** BR4.1: the two decisions that keep the expense. "Apagar" goes through deleteTransaction. */
export const REFUSED_DECISIONS = ["author", "split"] as const;
export type RefusedDecision = (typeof REFUSED_DECISIONS)[number];

export interface DecideRefusedInput {
  organizerId: string;
  transactionId: string;
  decision: unknown;
  /** Only for an occurrence: "só este mês" (default) or "este e os próximos" (BR5.3). */
  scope?: OccurrenceScope;
}

export function decideRefused(
  input: DecideRefusedInput,
  deps: ChangeOwnershipDeps,
): Promise<Result<ExpenseViewV2>> {
  return withRefusals(async () => {
    if (!(REFUSED_DECISIONS as readonly unknown[]).includes(input.decision)) {
      return validation("decision", "refused.decisionInvalid");
    }
    const membership = await deps.organizers.requireActiveMembership(input.organizerId);
    if (!membership.ok) return membership;
    const found = await findVisible(deps, input.organizerId, input.transactionId);
    if (!found.ok) return found;
    const record = found.value;
    // BR4.3: only the author decides; to anyone else the action does not exist.
    if (record.authorMembershipId !== membership.value.membershipId) {
      return notFound(EXPENSE_NOT_FOUND);
    }
    // Answered again, edited or decided since the screen opened (NFR3.15).
    if (record.ownership !== "member" || record.confirmationStatus !== "refused") {
      return fail("CONFLICT", CONFLICT_ANSWERED);
    }
    const choice = { ownership: input.decision as RefusedDecision, ownerMembershipId: null };
    return applyOwnership(record, choice, input.scope ?? "only", deps);
  });
}
