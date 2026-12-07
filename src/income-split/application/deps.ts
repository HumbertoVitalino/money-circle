// IncomeSplit application: what the use cases work with inside one person transaction, and the
// check every one of them starts with. The split exists only in a shared organizer with 2 or
// more active members (BR20.1, FR8.9); a non-member gets NOT_FOUND, never a hint that the
// organizer exists (FR6.8), and Pessoal or a shared organizer with 1 member get FORBIDDEN.
// Intent 261206, U1: the income is the person's profile income (PersonalIncome, ADR-016). The
// Divisão reads only the caller's own income through PersonalIncomePortV1; the other members'
// incomes are read only inside app.month_split.
import type { SharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import type { SplitRepository } from "@/income-split/infrastructure/split-repository";
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
import type {
  ActiveMembershipV1,
  ActiveMemberV1,
  OrganizersPortV1,
} from "@/organizers/contracts/organizers-port.v1";
import type { PersonalIncomePortV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok } from "@/shared-kernel/result";

export interface IncomeSplitDeps {
  organizers: Pick<
    OrganizersPortV1,
    "requireActiveMembership" | "listActiveMembers" | "getMembershipLabels"
  >;
  ledger: Pick<LedgerPortV2, "ensureMonth">;
  /** The caller's own profile income (F6: "Você ainda não tem renda no perfil para [mês]"). */
  income: Pick<PersonalIncomePortV1, "getMonthIncome">;
  settings: SharingSettingsRepository;
  split: SplitRepository;
  now?: () => Date;
  /** split.freeze: how many months a freeze wrote, only as a number (NFR13.13). */
  onFrozen?: (count: number) => void;
}

export interface SplitScope {
  membership: ActiveMembershipV1;
  members: ActiveMemberV1[];
}

/** BR20.1: the caller's membership and today's active members, when the split exists. */
export async function requireSplit(
  deps: Pick<IncomeSplitDeps, "organizers">,
  organizerId: string,
): Promise<Result<SplitScope>> {
  const membership = await deps.organizers.requireActiveMembership(organizerId);
  if (!membership.ok) return membership;
  if (membership.value.organizerKind !== "shared") return fail("FORBIDDEN", "split.unavailable");
  const members = await deps.organizers.listActiveMembers(organizerId);
  if (!members.ok) return members;
  if (members.value.length < 2) return fail("FORBIDDEN", "split.unavailable");
  return ok({ membership: membership.value, members: members.value });
}
