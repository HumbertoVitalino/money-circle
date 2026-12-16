// monthly-overview/contracts/monthly-overview-port.v2.ts — owner: MonthlyOverview (contract 4,
// intent 261206). Offered by U4: the top and the switcher of an organizer show only its expenses
// (BR7.1 to BR7.3), never "entradas menos gastos". It replaces MonthlyOverviewPortV1, which stays
// in the code without use until its own pull request removes it (contract change rule). "Minha
// parte" comes from PersonalBalancePortV1.getMyOrganizerShare, never from here (ADR-012).
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface MonthExpenseTotalV2 {
  organizerId: OrganizerId;
  /** The month's expenses, pending and refused excluded (FR9.2). */
  expenseCents: number;
  /** U4 (BR7.4): the pending and refused expenses, left out of expenseCents. */
  outsideTotalCents: number;
}

export interface MonthlyOverviewPortV2 {
  /** Only organizers where the caller is an active member; others are silently left out. */
  getMonthExpenseTotals(
    organizerIds: OrganizerId[],
    month: MonthRef,
  ): Promise<Result<MonthExpenseTotalV2[]>>;
}
