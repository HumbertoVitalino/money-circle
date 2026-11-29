"use server";

// Server Actions of the home and quick record. Thin wrappers over app-handlers.ts with the
// request facts and the validated identity of the session cookies.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import type { TransactionItem, TransactionPage } from "@/app/_server/use-cases";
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
  return { meta, identity: await getIdentity(jar) };
}

export async function recordTransactionAction(input: {
  organizerId: string;
  amountCents: number;
  categoryId: string;
  idempotencyKey: string;
}): Promise<ActionResult<TransactionItem>> {
  return handleRecordTransaction(input, await deps());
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
