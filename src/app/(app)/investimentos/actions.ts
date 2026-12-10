"use server";

// Server Actions of the Investimentos screen (intent 261206, U6: R13 and the "Investimentos" block
// of the panel). Thin wrappers over savings-handlers.ts with the request facts and the validated
// identity of the session cookies. Identifiers travel in the body of the action, never in an
// address (NFR7.10).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { SavingsBoxV1, SavingsMovementPageV1 } from "@/savings/contracts/savings-port.v1";
import type { ActionResult } from "../app-handlers";
import {
  handleArchiveBox,
  handleCreateBox,
  handleDeleteMovement,
  handleInvest,
  handleLoadMovements,
  handleRedeem,
  handleRenameBox,
  handleRestoreBox,
  handleUpdateBoxValue,
} from "./savings-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/**
 * NFR9.3: the panel shows the block and the total wealth, and R13 the boxes; both are rendered
 * again after any change. An investment, a redemption or a deleted movement also changes the
 * balance of its month and the next ones (BR2.2): the database already invalidated the stored
 * summary in the same command, and the pages that show the balance are dropped too.
 */
function changed<T>(result: ActionResult<T>, balance = false): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/painel");
    revalidatePath("/investimentos");
    if (balance) revalidateBalance();
  }
  return result;
}

export async function createBoxAction(input: {
  name: string;
  initialValue?: string;
}): Promise<ActionResult<SavingsBoxV1>> {
  return changed(await handleCreateBox(input, await deps()));
}

export async function renameBoxAction(input: {
  boxId: string;
  name: string;
}): Promise<ActionResult<void>> {
  return changed(await handleRenameBox(input, await deps()));
}

/** BR1.7: only the box and the total wealth change, never a balance. */
export async function updateBoxValueAction(input: {
  boxId: string;
  value: string;
}): Promise<ActionResult<void>> {
  return changed(await handleUpdateBoxValue(input, await deps()));
}

export async function archiveBoxAction(input: { boxId: string }): Promise<ActionResult<void>> {
  return changed(await handleArchiveBox(input, await deps()));
}

export async function restoreBoxAction(input: { boxId: string }): Promise<ActionResult<void>> {
  return changed(await handleRestoreBox(input, await deps()));
}

export async function investAction(input: {
  boxId: string;
  amount: string;
  occurredOn: string;
  idempotencyKey: string;
}): Promise<ActionResult<void>> {
  return changed(await handleInvest(input, await deps()), true);
}

export async function redeemAction(input: {
  boxId: string;
  amount: string;
  occurredOn: string;
  idempotencyKey: string;
}): Promise<ActionResult<void>> {
  return changed(await handleRedeem(input, await deps()), true);
}

export async function deleteMovementAction(input: {
  boxId: string;
  movementId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleDeleteMovement(input, await deps()), true);
}

/** F6: read only, a page of the history. */
export async function loadMovementsAction(input: {
  boxId: string;
  cursor?: string | null;
}): Promise<ActionResult<SavingsMovementPageV1>> {
  return handleLoadMovements(input, await deps());
}
