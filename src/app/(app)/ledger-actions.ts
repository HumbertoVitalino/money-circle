"use server";

// Server Actions of the quick record, the edit screen and the recurring screen (U4). Thin
// wrappers over ledger-handlers.ts with the request facts and the validated identity of the
// session cookies. Identifiers travel in the body of the action; the only one in an address is
// the opaque id of the edit screen (NFR7.10). Work 261209-usability-quick-wins (FR3): the context
// of the (+) of the panel.
import { revalidatePath } from "next/cache";
import type { PanelRecordContext, RecordOptions } from "@/app/_server/ledger-use-cases";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type { TransactionItem } from "@/app/_server/use-cases";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import type { OwnershipChoice } from "@/ledger/domain/ownership";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import {
  handleChangeOwnership,
  handleConfirmExpense,
  handleDecideRefused,
  handleDeletePurchase,
  handleDeleteTransaction,
  handleEditPurchase,
  handleEditTransaction,
  handleEndSeries,
  handleRecordOptions,
  handleRefuseExpense,
  handleUndoTransaction,
  panelRecordContext,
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
    // Intent 261206, U5 (F10): a purchase on a card changes its invoice and the list of cards.
    revalidatePath("/cartoes", "layout");
    // Intent 261206, U4 (NFR9.1): the panel and the Pendências (confirm, refuse, "de quem é").
    revalidateBalance();
    // Intent 261206, U7 (NFR9.4): an expense paid with a benefit changes its balance and use.
    revalidatePath("/vr-va");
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
  ownership?: OwnershipChoice;
  /** Intent 261206, U5 (F9): absent keeps the card, null takes it off. */
  cardId?: string | null;
  /** Intent 261206, U7 (F5): absent keeps the "Pago com", null is "Conta ou cartão". */
  paidWithBenefitId?: string | null;
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleEditTransaction(input, await deps()));
}

/** Intent 261206, U3: "De quem é" changed alone on the edit screen. */
export async function changeOwnershipAction(input: {
  organizerId: string;
  transactionId: string;
  ownership: OwnershipChoice;
  scope?: "only" | "forward";
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleChangeOwnership(input, await deps()));
}

/** Intent 261206, U3: "Confirmar", with the revision the screen read (NFR3.16). */
export async function confirmExpenseAction(input: {
  organizerId: string;
  transactionId: string;
  revision: number;
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleConfirmExpense(input, await deps()));
}

/** Intent 261206, U3: "Recusar", with the revision the screen read (NFR3.16). */
export async function refuseExpenseAction(input: {
  organizerId: string;
  transactionId: string;
  revision: number;
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleRefuseExpense(input, await deps()));
}

/** Intent 261206, U3 (BR4.1): "Fica só minha" or "Dividir" of a refused expense. */
export async function decideRefusedAction(input: {
  organizerId: string;
  transactionId: string;
  decision: "author" | "split";
  scope?: "only" | "forward";
}): Promise<ActionResult<TransactionItem>> {
  return changed(await handleDecideRefused(input, await deps()));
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
  ownership?: OwnershipChoice;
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

/** Work 261209-usability-quick-wins (FR3.1, FR3.2): what the (+) of the panel opens with. */
export async function panelRecordContextAction(): Promise<ActionResult<PanelRecordContext>> {
  return panelRecordContext(await deps());
}
