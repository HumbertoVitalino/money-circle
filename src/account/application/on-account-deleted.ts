// Account application: reaction to AccountDeleted (contract 5, listed as "Ledger (U4)"; F7,
// BR18.2). The cards belong to Account (ADR-006), so the code lives here, under the subscriber
// name of the catalog (plan adjustment 3). Runs after Organizers (U3), which marks the
// transaction as an account deletion and already deleted the personal data through
// OrganizerDeleted. Deletes the person's cards; the purchases of shared organizers that used them
// stay, without a card and with their installments as they are. Repeating it finds nothing.
import type { CardRepository } from "@/account/infrastructure/card-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export class CardsOfAnotherPersonError extends Error {
  override readonly name = "CardsOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeleted(
  event: AccountDeletedV1,
  deps: { cards: CardRepository },
): Promise<void> {
  if ((await deps.cards.callerPersonId()) !== event.personId) {
    throw new CardsOfAnotherPersonError();
  }
  await deps.cards.deleteMineOnAccountDeletion();
}
