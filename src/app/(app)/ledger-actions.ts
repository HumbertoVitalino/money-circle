"use server";

// Server Actions of the quick record, the edit screen and the recurring screen (U4). Thin
// wrappers over ledger-handlers.ts with the request facts and the validated identity of the
// session cookies. Identifiers travel in the body of the action; the only one in an address is
// the opaque id of the edit screen (NFR7.10).
import { revalidatePath } from "next/cache";
import type { RecordOptions } from "@/app/_server/ledger-use-cases";
import { requestMeta } from "@/app/_server/request";
import type { TransactionItem } from "@/app/_server/use-cases";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import {
  handleChangeSplitMode,
  handleDeletePurchase,
  handleDeleteTransaction,
  handleEditPurchase,
  handleEditTransaction,
  handleEndSeries,
  handleRecordOptions,
  handleUndoTransaction,
} from "./ledger-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** The list, the totals of later Units and the recurring screen must not show the old rows. */
function changed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/inicio");
    revalidatePath("/perfil/recorrentes");
    // U6: a changed amount or mark changes the split total of the month.
    revalidatePath("/divisao");
  }
  return result;
}

export async function undoTransactionAction(input: {
  organizerId: string;
  transactionId: string;
}): Promise<ActionResult<{ undone: boolean }>> {
  return changed(await handleUndoTransaction(input, await deps()));
}

export async function editTransactionAction(input: {
  organizerId: string;
  transactionId: string;
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  description: string | null;
  scope?: "only" | "forward";
  splitMode?: "split" | "individual";
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleEditTransaction(input, await deps()));
}

/** U6 (BR20.7): "Dividida / Individual" changed alone on the edit screen. */
export async function changeSplitModeAction(input: {
  organizerId: string;
  transactionId: string;
  splitMode: "split" | "individual";
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleChangeSplitMode(input, await deps()));
}

export async function editPurchaseAction(input: {
  organizerId: string;
  purchaseId: string;
  totalAmountCents: number;
  installmentCount: number;
  purchasedOn: string;
  categoryId: string;
  description: string | null;
  cardId?: string | null;
  splitMode?: "split" | "individual";
}): Promise<ActionResult<PurchaseSummary>> {
  return changed(await handleEditPurchase(input, await deps()));
}

export async function deleteTransactionAction(input: {
  organizerId: string;
  transactionId: string;
  scope?: "only" | "forward";
}): Promise<ActionResult<{ deleted: DeletedWhat; count: number }>> {
  return changed(await handleDeleteTransaction(input, await deps()));
}

export async function deletePurchaseAction(input: {
  organizerId: string;
  transactionId: string;
}): Promise<ActionResult<{ deleted: DeletedWhat; count: number }>> {
  return changed(await handleDeletePurchase(input, await deps()));
}

export async function endSeriesAction(input: {
  organizerId: string;
  seriesId: string;
  fromMonth: string;
}): Promise<ActionResult<{ seriesId: string; deleted: boolean }>> {
  return changed(await handleEndSeries(input, await deps()));
}

export async function recordOptionsAction(input: {
  organizerId: string;
}): Promise<ActionResult<RecordOptions>> {
  return handleRecordOptions(input, await deps());
}
