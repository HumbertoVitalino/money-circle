"use server";

// Server Actions of the cards screen (T9) and of the card sheet of the quick record (BR17.5).
// Thin wrappers over card-handlers.ts with the request facts and the validated identity of the
// session cookies. Identifiers travel in the body of the action, never in the address (NFR7.10).
import { revalidatePath } from "next/cache";
import type { CardItem } from "@/account/application/manage-cards";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../../app-handlers";
import {
  handleArchiveCard,
  handleCreateCard,
  handleRestoreCard,
  handleUpdateCard,
} from "./card-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** The quick record of the home offers the active cards: it must not show old ones. */
function changed(result: ActionResult<CardItem>): ActionResult<CardItem> {
  if (result.ok) {
    revalidatePath("/inicio");
    revalidatePath("/perfil/cartoes");
    // Intent 261206, U4 (NFR9.1): a closing day can move installments to another month.
    revalidateBalance();
  }
  return result;
}

export async function createCardAction(input: {
  name: string;
  closingDay: number;
}): Promise<ActionResult<CardItem>> {
  return changed(await handleCreateCard(input, await deps()));
}

export async function updateCardAction(input: {
  cardId: string;
  name: string;
  closingDay: number;
}): Promise<ActionResult<CardItem>> {
  return changed(await handleUpdateCard(input, await deps()));
}

export async function archiveCardAction(input: {
  cardId: string;
}): Promise<ActionResult<CardItem>> {
  return changed(await handleArchiveCard(input, await deps()));
}

export async function restoreCardAction(input: {
  cardId: string;
}): Promise<ActionResult<CardItem>> {
  return changed(await handleRestoreCard(input, await deps()));
}
