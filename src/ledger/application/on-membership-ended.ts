// Ledger application, intent 261206 U3: reaction to MembershipEnded (contract 5 and 10, "Ledger
// (U3)"; BR6.1, BR6.2). Runs in the publisher's transaction, after IncomeSplit froze the closed
// months. The caller may be the ex-member herself, so it does not go through the ports, which
// require an active member: the restricted function app.refuse_pending_on_exit accepts only a
// membership ended in this very transaction and refuses every pending expense, series and
// purchase named for it; the confirmed ones stay hers (BR6.2). A failure rolls the whole exit
// back (NFR3.18); repeating it does nothing.
import type { TransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import type { MembershipEndedV1 } from "@/platform/events/events.v1";

export async function onMembershipEnded(
  event: MembershipEndedV1,
  deps: {
    transactions: Pick<TransactionRepository, "refusePendingOnExit">;
    onRefused?: (count: number) => void;
  },
): Promise<void> {
  const refused = await deps.transactions.refusePendingOnExit(event.membershipId);
  deps.onRefused?.(refused);
}
