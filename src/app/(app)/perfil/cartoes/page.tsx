import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadCardsFor } from "@/app/_server/ledger-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  archiveCardAction,
  createCardAction,
  restoreCardAction,
  updateCardAction,
} from "./actions";
import { CardsScreen } from "./CardsScreen";

export const metadata: Metadata = { title: "Cartões · Orçabeto" };
export const dynamic = "force-dynamic";

/** T9: the person's own cards. The address carries no identifier (NFR7.10). */
export default async function CardsPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const cards = await orSessionEnded(loadCardsFor(identity));

  return (
    <CardsScreen
      cards={cards.ok ? cards.value : []}
      createAction={createCardAction}
      updateAction={updateCardAction}
      archiveAction={archiveCardAction}
      restoreAction={restoreCardAction}
    />
  );
}
