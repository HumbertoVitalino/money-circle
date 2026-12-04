// Ledger application: "Dividida / Individual" changed alone on the edit screen (U6, F3, BR20.7,
// FR8.4), logged as transaction.split_mode. Any active member may change it, as the edit of U4
// allows. A single transaction or an occurrence changes alone; an installment changes the whole
// purchase and every installment, as its other edits do (BR17.6). Only an expense of a shared
// organizer has a mark.
import type { TransactionViewV1 } from "@/ledger/contracts/ledger-port.v1";
import { resolveSplitMode } from "@/ledger/domain/transaction-rules";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";
import { type EditDeps, findVisible, transactionNotFound } from "./edit-transaction";
import { required, toTransactionView } from "./record-transaction";

export interface ChangeSplitModeInput {
  organizerId: string;
  transactionId: string;
  splitMode: unknown;
}

export async function changeSplitMode(
  input: ChangeSplitModeInput,
  deps: Pick<EditDeps, "organizers" | "transactions" | "purchases">,
): Promise<Result<TransactionViewV1>> {
  const found = await findVisible(deps, input.organizerId, input.transactionId);
  if (!found.ok) return found;
  const record = found.value;
  if (input.splitMode === undefined || input.splitMode === null) {
    return validation("splitMode", "splitMode.invalid");
  }
  const mode = resolveSplitMode({
    kind: record.kind,
    organizerKind: record.organizerKind,
    requested: input.splitMode,
  });
  if (!mode.ok) return mode;
  if (mode.value === null) return validation("splitMode", "splitMode.notAllowed");

  if (record.installmentPurchaseId) {
    const purchases = required(deps.purchases, "the purchase repository");
    if (!(await purchases.setSplitMode(record.installmentPurchaseId, mode.value))) {
      return transactionNotFound();
    }
    const updated = await deps.transactions.findById(record.transactionId);
    return updated ? ok(toTransactionView(updated)) : transactionNotFound();
  }
  const updated = await deps.transactions.setSplitMode(record.transactionId, mode.value);
  return updated ? ok(toTransactionView(updated)) : transactionNotFound();
}
