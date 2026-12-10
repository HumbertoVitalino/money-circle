// Savings application: reaction to AccountDeleted (contract 10 and 15 of intent 261206, U6;
// BR3.3, NFR2.42, NFR3.47, ADR-018). It runs right after PersonalBalance (U4), in the account
// deletion's transaction: through app.delete_my_savings_on_account_deletion it deletes the
// person's movements and then her boxes, only the rows of auth.uid() and only while
// `app.account_deleting` is on (42501 otherwise). It marks no balance: the summary and the starting
// wealth are already gone. Same transaction: any failure undoes the whole account deletion.
import type { SavingsRepository } from "@/savings/infrastructure/savings-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export class SavingsOfAnotherPersonError extends Error {
  override readonly name = "SavingsOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeletedSavings(
  event: AccountDeletedV1,
  deps: { savings: Pick<SavingsRepository, "callerPersonId" | "onAccountDeleted"> },
): Promise<void> {
  if ((await deps.savings.callerPersonId()) !== event.personId) {
    throw new SavingsOfAnotherPersonError();
  }
  await deps.savings.onAccountDeleted();
}
