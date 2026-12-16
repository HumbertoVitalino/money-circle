// Benefits application: reaction to AccountDeleted (contract 10 and 15 of intent 261206, U7;
// BR4.3, NFR2.49, NFR3.55, ADR-018). It runs right after Savings (U6), in the account deletion's
// transaction: through app.delete_my_benefits_on_account_deletion it deletes the person's
// recharges and then her benefits, only the rows of auth.uid() and only while
// `app.account_deleting` is on (42501 otherwise). The expenses and series paid with them stay, with
// the mark emptied by the database (`on delete set null`). Same transaction: any failure undoes the
// whole account deletion.
import type { BenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import type { AccountDeletedV1 } from "@/platform/events/events.v1";

export class BenefitsOfAnotherPersonError extends Error {
  override readonly name = "BenefitsOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeletedBenefits(
  event: AccountDeletedV1,
  deps: { benefits: Pick<BenefitRepository, "callerPersonId" | "onAccountDeleted"> },
): Promise<void> {
  if ((await deps.benefits.callerPersonId()) !== event.personId) {
    throw new BenefitsOfAnotherPersonError();
  }
  await deps.benefits.onAccountDeleted();
}
