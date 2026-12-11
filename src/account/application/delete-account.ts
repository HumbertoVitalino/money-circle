// Account application: "Excluir conta" (F8; BR21.16–BR21.18, security-design §6). One operation,
// all or nothing, inside the person's transaction with the live session:
//   1. the server checks "EXCLUIR" again (BR21.16);
//   2. app.lock_my_account() locks the person's row; when it no longer exists, the account was
//      already deleted (double click, two devices): nothing more happens (BR21.18, NFR9.30);
//   3. AccountDeleted is published and its registered reactions run in this transaction, in the
//      catalog order: Organizers (U3), then the cards ("Ledger (U4)") (BR21.17);
//   4. app.delete_my_account() deletes the acceptances, the profile and the person in
//      auth.users, with her identities, sessions and refresh tokens.
// Any failure propagates, so the transaction rolls back and nothing is deleted.
import { DELETION_REASONS, isDeletionConfirmed } from "@/account/domain/account-deletion";
import type { AccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import { createEvent, type AccountDeletedV1 } from "@/platform/events/events.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

export interface DeleteAccountDeps {
  personId: string;
  deletion: AccountDeletionRepository;
  publish: (event: AccountDeletedV1) => Promise<void>;
  now?: () => Date;
}

/** `deleted` is false when the account was already deleted by another request. */
export async function deleteAccount(
  input: { confirmation: unknown },
  deps: DeleteAccountDeps,
): Promise<Result<{ deleted: boolean }>> {
  if (!isDeletionConfirmed(input.confirmation)) {
    return validation("confirmation", DELETION_REASONS.confirmation);
  }
  if (!(await deps.deletion.lockMine())) return ok({ deleted: false });
  await deps.publish(createEvent("AccountDeleted", { personId: deps.personId }, deps.now));
  await deps.deletion.deleteMine();
  return ok({ deleted: true });
}
