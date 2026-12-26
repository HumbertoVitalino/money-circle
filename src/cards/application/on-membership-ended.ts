// Cards application, intent 261206 U5: reaction to MembershipEnded (contract 10, "Cards (U5)";
// BR2.6; NFR2.35, NFR3.39). After IncomeSplit and the Ledger, in the transaction of the exit:
// app.cards_on_membership_ended reads the person from the mark of contract 16 (never from the
// event) and ends the active share, or cancels the waiting invitation, of every card whose owner
// and guest no longer share an active shared organizer. A failure undoes the whole exit.
import type { CardRepository } from "@/cards/infrastructure/card-repository";
import type { MembershipEndedV1 } from "@/platform/events/events.v1";

export async function onMembershipEnded(
  event: MembershipEndedV1,
  deps: { cards: Pick<CardRepository, "onMembershipEnded"> },
): Promise<number> {
  return deps.cards.onMembershipEnded(event.membershipId);
}
