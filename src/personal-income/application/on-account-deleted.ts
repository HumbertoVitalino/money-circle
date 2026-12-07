// PersonalIncome application: reaction to AccountDeleted (contract 10 of intent 261206, U1;
// BR5.4, ADR-018). It runs after Organizers, which already ended every membership of the person,
// each one freezing its split while her sources still existed, and marked the transaction with
// `app.account_deleting`. It then deletes the person's sources and their amounts through the
// restricted function of contract 15, app.delete_my_income_on_account_deletion, which refuses
// with 42501 outside an account deletion and touches only rows of auth.uid(). Same transaction:
// any failure undoes the whole account deletion (BR5.5). Repeating it finds nothing to delete.
import type { IncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export class IncomeOfAnotherPersonError extends Error {
  override readonly name = "IncomeOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeleted(
  event: AccountDeletedV1,
  deps: { sources: IncomeSourceRepository },
): Promise<void> {
  if ((await deps.sources.callerPersonId()) !== event.personId) {
    throw new IncomeOfAnotherPersonError();
  }
  await deps.sources.deleteAllMine();
}
