"use server";

// Server Actions of the Cards screens (intent 261206, U5: R10 /cartoes, R11 the share dialog,
// R12 the invoice, and the invitations in Pendências). Thin wrappers over card-handlers.ts with
// the request facts and the validated identity of the session cookies. Identifiers travel in the
// body of the action; the only ones in an address are the opaque card id and the month of the
// invoice (NFR7.10).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type {
  CardV1,
  EligibleGuestV1,
  InvoiceRecordOutcomeV1,
} from "@/cards/contracts/cards-port.v1";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../app-handlers";
import {
  handleAnswerCardInvite,
  handleArchiveCard,
  handleCancelCardInvite,
  handleCreateCard,
  handleDeleteInvoicePayment,
  handleDeleteInvoiceTransfer,
  handleEndCardShare,
  handleInviteToCard,
  handleLoadEligibleGuests,
  handleRecordInvoicePayment,
  handleRecordInvoiceTransfer,
  handleRestoreCard,
  handleUpdateCard,
} from "./card-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/**
 * The quick record offers the cards in use, the dashboard block and /cartoes list them, and the
 * invoice shows them. A closing day or an archived card changes what is offered; a share that
 * starts or ends changes the guest's lists and Pendências (NFR9.1).
 */
function changed<T>(result: ActionResult<T>, balance = false): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/cartoes", "layout");
    revalidatePath("/inicio");
    revalidatePath("/painel");
    revalidatePath("/pendencias");
    if (balance) revalidateBalance();
  }
  return result;
}

export async function createCardAction(input: {
  name: string;
  closingDay: number;
}): Promise<ActionResult<CardV1>> {
  return changed(await handleCreateCard(input, await deps()));
}

/** A new closing day moves the invoice month of later purchases only (BR1.3). */
export async function updateCardAction(input: {
  cardId: string;
  name: string;
  closingDay: number;
}): Promise<ActionResult<CardV1>> {
  return changed(await handleUpdateCard(input, await deps()), true);
}

export async function archiveCardAction(input: { cardId: string }): Promise<ActionResult<void>> {
  return changed(await handleArchiveCard(input, await deps()));
}

export async function restoreCardAction(input: { cardId: string }): Promise<ActionResult<void>> {
  return changed(await handleRestoreCard(input, await deps()));
}

/** R11: read only, when the owner opens the share dialog. */
export async function loadEligibleGuestsAction(input: {
  cardId: string;
}): Promise<ActionResult<EligibleGuestV1[]>> {
  return handleLoadEligibleGuests(input, await deps());
}

export async function inviteToCardAction(input: {
  cardId: string;
  guestPersonId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleInviteToCard(input, await deps()));
}

export async function answerCardInviteAction(input: {
  cardId: string;
  answer: "accept" | "refuse";
}): Promise<ActionResult<void>> {
  return changed(await handleAnswerCardInvite(input, await deps()));
}

export async function cancelCardInviteAction(input: {
  cardId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleCancelCardInvite(input, await deps()));
}

export async function endCardShareAction(input: {
  cardId: string;
}): Promise<ActionResult<{ endReason: "owner-stopped" | "guest-left" }>> {
  return changed(await handleEndCardShare(input, await deps()));
}

/** BR7.1: a payment or a transfer never changes the balance; only the invoice is read again. */
export async function recordInvoicePaymentAction(input: {
  cardId: string;
  month: string;
  amount: string;
  paidOn: string;
  idempotencyKey: string;
}): Promise<ActionResult<InvoiceRecordOutcomeV1>> {
  return changed(await handleRecordInvoicePayment(input, await deps()));
}

export async function deleteInvoicePaymentAction(input: {
  cardId: string;
  paymentId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleDeleteInvoicePayment(input, await deps()));
}

export async function recordInvoiceTransferAction(input: {
  cardId: string;
  month: string;
  amount: string;
  transferredOn: string;
  idempotencyKey: string;
}): Promise<ActionResult<InvoiceRecordOutcomeV1>> {
  return changed(await handleRecordInvoiceTransfer(input, await deps()));
}

export async function deleteInvoiceTransferAction(input: {
  cardId: string;
  transferId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleDeleteInvoiceTransfer(input, await deps()));
}
