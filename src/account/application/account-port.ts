// Account application: AccountPortV1 (contract 4), bound to the caller. Only the caller's own data.
// U1 offers getCurrentPerson; U4 offers listMyCards and getCardClosingDay (BR16.2, NFR3.18).
// Intent 261206, U4 adds getWelcomeState and deferWelcome (BR2.1, BR2.3).
import type { AccountPortV1 } from "@/account/contracts/account-port.v1";
import type { CardRepository } from "@/account/infrastructure/card-repository";
import type { UserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { isUuid, notFound, ok } from "@/shared-kernel/result";

export type AccountPortU1 = Pick<AccountPortV1, "getCurrentPerson">;

export function createAccountPort(deps: {
  personId: string;
  profiles: UserProfileRepository;
  cards?: CardRepository;
}): AccountPortV1 {
  const cardNotFound = () => notFound<never>("card.not_found");

  return {
    async getCurrentPerson() {
      const profile = await deps.profiles.findByPersonId(deps.personId);
      if (!profile) return notFound("person.not_found");
      return ok({
        personId: profile.personId,
        displayName: profile.displayName,
        verifiedEmail: profile.email,
      });
    },

    /** U4, BR16.3: only the active cards are offered to new installment purchases. */
    async listMyCards() {
      const cards = deps.cards ? await deps.cards.listMine(deps.personId) : [];
      return ok(
        cards
          .filter((c) => c.archivedAt === null)
          .map((c) => ({ cardId: c.cardId, name: c.name, closingDay: c.closingDay })),
      );
    },

    /**
     * U4, BR17.2: the closing day of one of the caller's own active cards. NOT_FOUND for a card
     * of someone else (BR16.2) and for an archived one, which new purchases no longer use; an
     * existing purchase keeps the closing day it used.
     */
    async getCardClosingDay(cardId) {
      if (!deps.cards || !isUuid(cardId)) return cardNotFound();
      const card = await deps.cards.findById(cardId);
      if (!card || card.archivedAt !== null) return cardNotFound();
      return ok({ closingDay: card.closingDay });
    },

    /** Intent 261206, U4 (BR2.1): the "Fazer depois" mark of the caller's own profile. */
    async getWelcomeState() {
      const profile = await deps.profiles.findByPersonId(deps.personId);
      if (!profile) return notFound("person.not_found");
      const deferredAt = profile.welcomeDeferredAt ?? null;
      return ok({ deferredAt: deferredAt ? deferredAt.toISOString() : null });
    },

    /**
     * Intent 261206, U4 (BR2.3): app.defer_my_welcome keeps the first instant; touching it again
     * changes nothing. A failure of the database is not translated: the action shows
     * [Tentar de novo] and the person stays on the welcome.
     */
    async deferWelcome() {
      await deps.profiles.deferMyWelcome();
      return ok(undefined);
    },
  };
}
