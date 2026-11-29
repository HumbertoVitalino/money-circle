// Account application: the U1 part of AccountPortV1 (contract 4). Only the caller's own data.
import type { AccountPortV1 } from "@/account/contracts/account-port.v1";
import type { UserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { notFound, ok } from "@/shared-kernel/result";

export type AccountPortU1 = Pick<AccountPortV1, "getCurrentPerson">;

export function createAccountPort(deps: {
  personId: string;
  profiles: UserProfileRepository;
}): AccountPortU1 {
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
  };
}
