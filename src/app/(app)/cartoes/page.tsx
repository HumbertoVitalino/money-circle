import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadCardsFor } from "@/app/_server/card-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  answerCardInviteAction,
  archiveCardAction,
  cancelCardInviteAction,
  createCardAction,
  endCardShareAction,
  inviteToCardAction,
  loadEligibleGuestsAction,
  restoreCardAction,
  updateCardAction,
} from "./actions";
import { CardsScreen } from "./CardsScreen";

export const metadata: Metadata = { title: "Cartões · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * R10 (intent 261206, U5: F1 to F6): her cards, the cards shared with her and the invitations,
 * in one transaction (NFR1.48). The address carries no identifier (NFR7.10). A failure to read
 * goes to error.tsx, with "Tentar de novo".
 */
export default async function CardsPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const data = await orSessionEnded(loadCardsFor(identity));
  if (!data.ok) throw new Error("cards.read");

  return (
    <CardsScreen
      cards={data.value.cards}
      invites={data.value.invites}
      createAction={createCardAction}
      updateAction={updateCardAction}
      archiveAction={archiveCardAction}
      restoreAction={restoreCardAction}
      answerAction={answerCardInviteAction}
      loadGuestsAction={loadEligibleGuestsAction}
      inviteAction={inviteToCardAction}
      cancelAction={cancelCardInviteAction}
      endAction={endCardShareAction}
    />
  );
}
