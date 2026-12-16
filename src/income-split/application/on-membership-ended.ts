// IncomeSplit application: reaction to MembershipEnded (contract 5, "IncomeSplit (U6)"; F5,
// BR20.9, BR20.13). Runs in the publisher's transaction, right after Organizers (U3) ended the
// membership (leaving, removal or account deletion). The caller may be the ex-member herself, so
// the freeze does not go through the ports, which require an active member: the restricted
// function app.freeze_split_on_exit accepts only a membership ended in this very transaction,
// freezes the closed months and only then deletes the membership's incomes and preference. A
// failure rolls the exit back; repeating it does nothing (NFR9.26).
import type { SplitRepository } from "@/income-split/infrastructure/split-repository";
import type { MembershipEndedV1 } from "@/platform/events/events.v1";

export async function onMembershipEnded(
  event: MembershipEndedV1,
  deps: { split: Pick<SplitRepository, "freezeOnExit">; onFrozen?: (count: number) => void },
): Promise<void> {
  const frozen = await deps.split.freezeOnExit(event.membershipId, event.reason);
  deps.onFrozen?.(frozen);
}
