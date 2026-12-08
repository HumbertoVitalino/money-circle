// PersonalBalance application: reaction to AccountDeleted (contract 10 and 15 of intent 261206,
// U4; BR8.4, NFR3.33, ADR-018). It runs after Organizers (which ended every membership, deleted
// the exit rows and marked the transaction with `app.account_deleting`) and after PersonalIncome.
// It deletes the person's stored monthly summary (ADR-012) through
// app.delete_my_balance_summary_on_account_deletion and then her starting wealth through
// app.delete_my_starting_wealth_on_account_deletion; both refuse with 42501 outside an account
// deletion and touch only the rows of auth.uid(). Same transaction: any failure undoes the whole
// account deletion. Repeating it finds nothing to delete. The "Fazer depois" mark leaves with the
// profile (BR8.4).
import type { BalanceSummaryRepository } from "@/personal-balance/infrastructure/balance-summary-repository";
import type { StartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export interface OnAccountDeletedPersonalBalanceDeps {
  summary: Pick<BalanceSummaryRepository, "deleteOnAccountDeletion">;
  wealth: Pick<StartingWealthRepository, "deleteOnAccountDeletion">;
}

export async function onAccountDeletedPersonalBalance(
  _event: AccountDeletedV1,
  deps: OnAccountDeletedPersonalBalanceDeps,
): Promise<void> {
  // The functions themselves check the caller: only the person of the transaction, only while
  // app.account_deleting holds her id (Organizers checked the event's person before it). The
  // summary first: it is derived from the starting wealth.
  await deps.summary.deleteOnAccountDeletion();
  await deps.wealth.deleteOnAccountDeletion();
}
