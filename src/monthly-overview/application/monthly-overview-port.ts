// MonthlyOverview application: MonthlyOverviewPortV1 (contract 6), bound to the caller. The
// switcher of U3 asks for the balance of the current month of each of its organizers (F4, BR19.7).
// The ids come from the browser: only the ones listMyOrganizers answers are read, so another
// person's organizer is silently left out before any read (NFR3.23); the totals of all of them
// come from one grouped query of the Ledger (NFR10.13).
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
// Intent 261206, U4 (contract 4): MonthlyOverviewPortV2 answers only the expenses of each
// organizer and what stayed out of them (BR7.1 to BR7.4); the V1 stays without use until its own
// pull request removes it.
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { MonthlyOverviewPortV1 } from "@/monthly-overview/contracts/monthly-overview-port.v1";
import type { MonthlyOverviewPortV2 } from "@/monthly-overview/contracts/monthly-overview-port.v2";
import type { OrganizersPortV1 } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { balanceOf } from "./month-overview";

export interface MonthlyOverviewPortDeps {
  organizers: Pick<OrganizersPortV1, "listMyOrganizers">;
  ledger: Pick<LedgerPortV2, "getMonthTotalsByOrganizer">;
}

/**
 * The totals of the caller's own organizers among `organizerIds` (NFR3.23): the others are left
 * out before any read; one grouped query of the Ledger for all of them (NFR10.13).
 */
async function totalsOfMine(
  deps: MonthlyOverviewPortDeps,
  organizerIds: string[],
  month: MonthRef,
): Promise<Result<{ organizerId: string; expenseCents: number; outsideTotalCents: number }[]>> {
  if (!isMonthRef(month)) return validation("month", "month.invalid");
  const mine = await deps.organizers.listMyOrganizers();
  if (!mine.ok) return mine;
  const allowed = new Set(mine.value.map((o) => o.organizerId));
  const ids = [...new Set(organizerIds)].filter((id) => allowed.has(id));
  if (ids.length === 0) return ok([]);
  return deps.ledger.getMonthTotalsByOrganizer(ids, month);
}

export function createMonthlyOverviewPort(deps: MonthlyOverviewPortDeps): MonthlyOverviewPortV1 {
  return {
    async getMonthBalances(organizerIds, month) {
      const totals = await totalsOfMine(deps, organizerIds, month);
      if (!totals.ok) return totals;
      return ok(
        totals.value.map((t) => ({ organizerId: t.organizerId, balanceCents: balanceOf(t) })),
      );
    },
  };
}

/** Contract 4 (U4): the month's expenses of each organizer, never a balance (BR7.3). */
export function createMonthlyOverviewPortV2(deps: MonthlyOverviewPortDeps): MonthlyOverviewPortV2 {
  return {
    async getMonthExpenseTotals(organizerIds, month) {
      const totals = await totalsOfMine(deps, organizerIds, month);
      if (!totals.ok) return totals;
      return ok(
        totals.value.map((t) => ({
          organizerId: t.organizerId,
          expenseCents: t.expenseCents,
          outsideTotalCents: t.outsideTotalCents,
        })),
      );
    },
  };
}
