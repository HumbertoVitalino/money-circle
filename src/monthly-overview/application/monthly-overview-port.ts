// MonthlyOverview application: MonthlyOverviewPortV1 (contract 6), bound to the caller. The
// switcher of U3 asks for the balance of the current month of each of its organizers (F4, BR19.7).
// The ids come from the browser: only the ones listMyOrganizers answers are read, so another
// person's organizer is silently left out before any read (NFR3.23); the totals of all of them
// come from one grouped query of the Ledger (NFR10.13).
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
import type { MonthlyOverviewPortV1 } from "@/monthly-overview/contracts/monthly-overview-port.v1";
import type { OrganizersPortV1 } from "@/organizers/contracts/organizers-port.v1";
import { isMonthRef } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { balanceOf } from "./month-overview";

export interface MonthlyOverviewPortDeps {
  organizers: Pick<OrganizersPortV1, "listMyOrganizers">;
  ledger: Pick<LedgerPortV2, "getMonthTotalsByOrganizer">;
}

export function createMonthlyOverviewPort(deps: MonthlyOverviewPortDeps): MonthlyOverviewPortV1 {
  return {
    async getMonthBalances(organizerIds, month) {
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      const mine = await deps.organizers.listMyOrganizers();
      if (!mine.ok) return mine;
      const allowed = new Set(mine.value.map((o) => o.organizerId));
      const ids = [...new Set(organizerIds)].filter((id) => allowed.has(id));
      if (ids.length === 0) return ok([]);
      const totals = await deps.ledger.getMonthTotalsByOrganizer(ids, month);
      if (!totals.ok) return totals;
      return ok(
        totals.value.map((t) => ({ organizerId: t.organizerId, balanceCents: balanceOf(t) })),
      );
    },
  };
}
