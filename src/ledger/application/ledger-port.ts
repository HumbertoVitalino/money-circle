// Ledger application: the U1 and U2 parts of LedgerPortV1 (contract 3), bound to the caller.
// listMonthTransactions: most recent first, 50 per page, by opaque cursor (BR4.8, NFR1.4).
// getCategoryUsage: the caller's own uses of each category, over the whole history (BR7.2).
import type { LedgerPortV1 } from "@/ledger/contracts/ledger-port.v1";
import { decodeCursor, encodeCursor, MONTH_PAGE_SIZE } from "@/ledger/domain/transaction-rules";
import type { TransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import type { OrganizersPortU1 } from "@/organizers/application/organizers-port";
import { isMonthRef, monthBounds } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { toTransactionView } from "./record-transaction";

export type LedgerPortU2 = Pick<LedgerPortV1, "listMonthTransactions" | "getCategoryUsage">;

export function createLedgerPort(deps: {
  organizers: Pick<OrganizersPortU1, "requireActiveMembership">;
  transactions: TransactionRepository;
}): LedgerPortU2 {
  return {
    async getCategoryUsage(organizerId, kind) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      return ok(
        await deps.transactions.countByCategory({
          organizerId,
          authorMembershipId: membership.value.membershipId,
          kind,
        }),
      );
    },

    async listMonthTransactions(organizerId, month, page) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      if (!isMonthRef(month)) return validation("month", "month.invalid");

      let position = null;
      if (page.cursor !== undefined) {
        position = decodeCursor(page.cursor);
        if (!position) return validation("cursor", "cursor.invalid");
      }

      const limit = Math.min(page.limit, MONTH_PAGE_SIZE);
      const { fromDate, toDate } = monthBounds(month);
      const rows = await deps.transactions.listBetween({
        organizerId,
        fromDate,
        toDate,
        position,
        limit: limit + 1,
      });
      const items = rows.slice(0, limit);
      const last = items.at(-1);
      const nextCursor =
        rows.length > limit && last
          ? encodeCursor({
              occurredOn: last.occurredOn,
              createdAt: last.createdAt,
              transactionId: last.transactionId,
            })
          : null;
      return ok({ items: items.map(toTransactionView), nextCursor });
    },
  };
}
