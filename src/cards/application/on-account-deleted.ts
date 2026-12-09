// Cards application, intent 261206 U5: reaction to AccountDeleted (contract 10, "Cards (U5)";
// NFR2.35, NFR3.40; BR8.2). Runs right after Organizers (U3), which marked the transaction as an
// account deletion (ADR-018), in place of the Account reaction that deleted the cards. Through
// app.cards_on_account_deleted: ends the shares where the person is the guest, empties her from
// the transfers, then deletes her cards with their shares, payments and transfers; the purchases
// keep their invoice month (BR3.6). A failure undoes the whole deletion.
import type { CardRepository } from "@/cards/infrastructure/card-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export class CardsOfAnotherPersonError extends Error {
  override readonly name = "CardsOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeleted(
  event: AccountDeletedV1,
  deps: { cards: Pick<CardRepository, "callerPersonId" | "onAccountDeleted"> },
): Promise<number> {
  if ((await deps.cards.callerPersonId()) !== event.personId) {
    throw new CardsOfAnotherPersonError();
  }
  return deps.cards.onAccountDeleted();
}
