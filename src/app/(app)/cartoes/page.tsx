import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadCardsFor } from "@/app/_server/card-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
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
 *
 * While R10 loads, its own Suspense shows the title and 3 rows as muted blocks (NFR1.53). It is
 * not a route-level loading.tsx: that one would also wrap the invoice below /cartoes, whose first
 * part of the response would then be a skeleton instead of its month selector (NFR1.52).
 */
export default async function CardsPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  return (
    <Suspense fallback={<CardsLoading />}>
      <CardsBody identity={identity} />
    </Suspense>
  );
}

function CardsLoading() {
  return (
    <div className="pt-6" data-testid="cards-loading">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}

async function CardsBody({ identity }: { identity: Identity }) {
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
