// Account application: "Não quero criar a conta" in "Antes de começar" (BR21.24, security-design
// §7). Only for who has no profile yet: removes the person from the authentication provider
// (email, name and Google identity) inside her own transaction with the live session. The
// composition then clears the cookies and shows "Nada foi guardado." on the sign-in screen.
import type { AccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import type { UserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok } from "@/shared-kernel/result";

export const GIVE_UP_REASONS = {
  /** An activated person deletes the account instead (F8). */
  activated: "account.alreadyActivated",
} as const;

export interface GiveUpSignupDeps {
  personId: string;
  profiles: UserProfileRepository;
  deletion: AccountDeletionRepository;
}

export async function giveUpSignup(deps: GiveUpSignupDeps): Promise<Result<{ removed: boolean }>> {
  if (await deps.profiles.findByPersonId(deps.personId)) {
    return fail("FORBIDDEN", GIVE_UP_REASONS.activated);
  }
  return ok({ removed: await deps.deletion.deleteMineUnactivated() });
}
