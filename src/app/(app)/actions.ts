"use server";

// Server Actions of the home and quick record. Thin wrappers over app-handlers.ts with the
// request facts and the validated identity of the session cookies.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type { TransactionItem, TransactionPage } from "@/app/_server/use-cases";
import type { OwnershipChoice } from "@/ledger/domain/ownership";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  type ActionResult,
  handleLoadMore,
  handleRecordTransaction,
  handleRetryActivation,
} from "./app-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

export async function recordTransactionAction(input: {
  organizerId: string;
  amountCents: number;
  categoryId: string;
  idempotencyKey: string;
  kind?: "expense" | "income";
  occurredOn?: string;
  description?: string | null;
  recurring?: boolean;
  installments?: { cardId: string; count: number } | null;
  /** Intent 261206, U5 (F7): the card of a purchase without installments; null is "Sem cartão". */
  cardId?: string | null;
  /** Intent 261206, U3 (BR1.1): only when it is not "Dividida". */
  ownership?: OwnershipChoice;
  /** Intent 261206, U7 (BR2.1): "Pago com"; absent or null is "Conta ou cartão". */
  paidWithBenefitId?: string | null;
}): Promise<ActionResult<TransactionItem>> {
  const result = await handleRecordTransaction(input, await deps());
  // U4: a row of another organizer, a series or a purchase changes other screens too; U6: the
  // split total of the month.
  if (result.ok) {
    revalidatePath("/perfil/recorrentes");
    revalidatePath("/divisao");
    // Intent 261206, U5 (F10): a purchase on a card changes its invoice and the list of cards.
    revalidatePath("/cartoes", "layout");
    // Intent 261206, U4 (NFR9.1): the panel and the Pendências.
    revalidateBalance();
    // Intent 261206, U7 (NFR9.4): an expense paid with a benefit changes its balance and use.
    if (input.paidWithBenefitId) revalidatePath("/vr-va");
  }
  return result;
}

export async function loadMoreTransactionsAction(input: {
  organizerId: string;
  month: string;
  cursor: string;
}): Promise<ActionResult<TransactionPage>> {
  return handleLoadMore(input, await deps());
}

export async function retryActivationAction(): Promise<ActionResult<{ activated: boolean }>> {
  const result = await handleRetryActivation(await deps());
  if (result.ok) revalidatePath("/inicio");
  return result;
}
