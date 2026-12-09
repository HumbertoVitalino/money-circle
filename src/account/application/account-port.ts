// Account application: AccountPortV1 (contract 4), bound to the caller. Only the caller's own data.
// U1 offers getCurrentPerson. Intent 261206, U4 adds getWelcomeState and deferWelcome (BR2.1,
// BR2.3); U5 moved the cards (listMyCards, getCardClosingDay) to CardsPortV1.
import type { AccountPortV1 } from "@/account/contracts/account-port.v1";
import type { UserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { notFound, ok } from "@/shared-kernel/result";

export type AccountPortU1 = Pick<AccountPortV1, "getCurrentPerson">;

export function createAccountPort(deps: {
  personId: string;
  profiles: UserProfileRepository;
}): AccountPortV1 {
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
