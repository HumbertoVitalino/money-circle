// Ledger application: "Desfazer" in the 5-second toast (F2, BR14.4, NFR9.19). Deletes what was
// just recorded: the single transaction, the whole series with its occurrences, or the purchase
// with all its installments; only its author, and only up to 10 s after it was written on the
// server. Undoing twice finds nothing and answers success.
import { checkUndo } from "@/ledger/domain/transaction-rules";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, ok } from "@/shared-kernel/result";
import { type LedgerDeps, required } from "./record-transaction";

export interface UndoInput {
  organizerId: string;
  /** The transaction the record answered (the single one, the first occurrence or an installment). */
  transactionId: string;
}

export async function undoTransaction(
  input: UndoInput,
  deps: Pick<LedgerDeps, "organizers" | "transactions" | "series" | "purchases" | "now">,
): Promise<Result<{ undone: boolean }>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const now = (deps.now ?? (() => new Date()))();
  const caller = membership.value.membershipId;

  const record = isUuid(input.transactionId)
    ? await deps.transactions.findById(input.transactionId)
    : null;
  if (!record || record.organizerId !== input.organizerId) return ok({ undone: false });

  if (record.recurringSeriesId) {
    const series = required(deps.series, "the series repository");
    const found = await series.findById(record.recurringSeriesId);
    if (!found) return ok({ undone: false });
    const allowed = checkUndo(found, caller, now);
    if (!allowed.ok) return allowed;
    return ok({ undone: await series.deleteWithOccurrences(found.seriesId) });
  }

  if (record.installmentPurchaseId) {
    const purchases = required(deps.purchases, "the purchase repository");
    const found = await purchases.findById(record.installmentPurchaseId);
    if (!found) return ok({ undone: false });
    const allowed = checkUndo(found, caller, now);
    if (!allowed.ok) return allowed;
    return ok({ undone: await purchases.delete(found.purchaseId) });
  }

  const allowed = checkUndo(record, caller, now);
  if (!allowed.ok) return allowed;
  return ok({ undone: await deps.transactions.delete(record.transactionId) });
}
