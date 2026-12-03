// monthly-overview/contracts/monthly-overview-port.v1.ts — owner: MonthlyOverview (contract 6)
// Offered by U5; consumed by the OrganizerSwitcher of U3 through OrganizerSwitcherBalanceSlotV1
// (contract 8). `balanceCents` may be negative; the screens show it with "−", never by color only.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v1";

export interface MonthlyOverviewPortV1 {
  /** Only organizers where the caller is an active member; others are silently left out. */
  getMonthBalances(
    organizerIds: OrganizerId[],
    month: MonthRef,
  ): Promise<Result<{ organizerId: OrganizerId; balanceCents: number }[]>>;
}
