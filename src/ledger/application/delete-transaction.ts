// Ledger application: "Excluir" on the edit screen (T6, F3), after the confirmation. Any active
// member deletes (FR6.4): a single transaction (BR14.6); an occurrence "só este mês" or "este e
// os próximos", which ends the series from that month (BR15.7, BR15.5); or a whole installment
// purchase with every installment of every month (BR17.7). One person transaction (NFR9.18).
import { type OccurrenceScope, planOccurrenceDelete } from "@/ledger/domain/recurring-rules";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, notFound, ok } from "@/shared-kernel/result";
import { type LedgerDeps, required } from "./record-transaction";

export interface DeleteTransactionInput {
  organizerId: string;
  transactionId: string;
  /** Only for an occurrence: "só este mês" (default) or "este e os próximos". */
  scope?: OccurrenceScope;
}

export type DeletedWhat = "transaction" | "occurrence" | "series" | "purchase";

const transactionNotFound = () => notFound<never>("transaction.not_found");

export async function deleteTransaction(
  input: DeleteTransactionInput,
  deps: Pick<LedgerDeps, "organizers" | "transactions" | "series" | "purchases">,
): Promise<Result<{ deleted: DeletedWhat; count: number }>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const record = isUuid(input.transactionId)
    ? await deps.transactions.findById(input.transactionId)
    : null;
  if (!record || record.organizerId !== input.organizerId) return transactionNotFound();

  if (record.installmentPurchaseId) {
    const purchases = required(deps.purchases, "the purchase repository");
    const count = record.installmentCount ?? 0;
    return (await purchases.delete(record.installmentPurchaseId))
      ? ok({ deleted: "purchase", count })
      : transactionNotFound();
  }

  if (record.recurringSeriesId && record.occurrenceMonth) {
    const seriesRepository = required(deps.series, "the series repository");
    const series = await seriesRepository.findById(record.recurringSeriesId);
    if (!series) return transactionNotFound();
    const plan = planOccurrenceDelete(series, record.occurrenceMonth, input.scope ?? "only");
    if (plan.action === "delete-all") {
      await seriesRepository.deleteWithOccurrences(series.seriesId);
      return ok({ deleted: "series", count: 1 });
    }
    if (plan.action === "end") {
      await seriesRepository.end(series.seriesId, plan.month);
      const count = await seriesRepository.deleteOccurrencesFrom(series.seriesId, plan.month);
      return ok({ deleted: "series", count });
    }
  }

  return (await deps.transactions.delete(record.transactionId))
    ? ok({ deleted: record.recurringSeriesId ? "occurrence" : "transaction", count: 1 })
    : transactionNotFound();
}
