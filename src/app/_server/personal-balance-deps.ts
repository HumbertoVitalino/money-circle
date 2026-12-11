// The PersonalBalance, IncomeSplit (contract 3) and MonthlyOverview (contract 4) ports of intent
// 261206, U4, over a person's transaction (server only), used by the panel, the Pendências and
// the top of the organizer (personal-balance-use-cases.ts) and measured as they are by the
// performance test (NFR1.32). It shares the ports of servicesFor and imports them only as a type,
// so the compositions never import each other at run time.
import { createIncomeSplitPort } from "@/income-split/application/income-split-port";
import { ENSURE_WARN_THRESHOLD } from "@/ledger/application/ledger-port";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createMonthlyOverviewPortV2 } from "@/monthly-overview/application/monthly-overview-port";
import { createPersonalBalancePort } from "@/personal-balance/application/personal-balance-port";
import { createBalanceSummaryRepository } from "@/personal-balance/infrastructure/balance-summary-repository";
import { createStartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import type { PersonTx } from "@/platform/db/person-transaction";
import { createSavingsPort } from "@/savings/application/savings-port";
import { createSavingsRepository } from "@/savings/infrastructure/savings-repository";
import { errorTypeOf, writeLog } from "@/platform/log/logger";
import { correlationIdFrom, reportCount } from "@/platform/log/observe";
import type { Services } from "./use-cases";

/** The U4 ports over the person's transaction. */
export function balanceDepsFor(
  tx: PersonTx,
  services: Pick<Services, "organizers" | "ledger" | "series">,
  options: { now?: Date; correlationId?: string; withoutSummary?: boolean } = {},
) {
  const now = options.now;
  const clock = now ? { now: () => now } : {};
  const correlationId = correlationIdFrom(options.correlationId);
  const income = createPersonalIncomePort({ sources: createIncomeSourceRepository(tx), ...clock });
  const incomeSplit = createIncomeSplitPort({
    split: createSplitRepository(tx),
    // The occurrences of the series of her active organizers up to `month`, before the split
    // totals read them, as the Ledger's share inputs do (contract 2); idempotent.
    ensureMonths: async (month) => {
      const mine = await services.organizers.listMyOrganizers();
      if (!mine.ok) return;
      const ids = mine.value.map((o) => o.organizerId);
      for (const organizerId of await services.series.organizersWithSeriesBehind(ids, month)) {
        const started = performance.now();
        const count = await services.series.ensureMonth(organizerId, month);
        reportCount({
          route: "month.ensure",
          correlationId,
          count,
          durationMs: performance.now() - started,
          warnAbove: ENSURE_WARN_THRESHOLD,
        });
      }
    },
    ...clock,
  });
  // U6 (contract 8): the movements of each month and the total of the boxes, over the same `tx`.
  const savings = createSavingsPort({ repository: createSavingsRepository(tx) });
  const personalBalance = createPersonalBalancePort({
    wealth: createStartingWealthRepository(tx),
    income,
    ledger: services.ledger,
    split: incomeSplit,
    organizers: services.organizers,
    savings,
    // ADR-012: the stored monthly summary; a failure to store is logged and changes no answer.
    // The tests compare it with the computation from the start (withoutSummary).
    summary: options.withoutSummary ? undefined : createBalanceSummaryRepository(tx),
    onSummarySaveFailed: (error, months) =>
      writeLog({
        level: "warn",
        correlationId,
        route: "balance.summary_save_failed",
        outcome: "unexpected",
        errorType: errorTypeOf(error),
        durationMs: 0,
        month: months.at(-1),
      }),
    ...clock,
  });
  const monthlyOverview = createMonthlyOverviewPortV2({
    organizers: services.organizers,
    ledger: services.ledger,
  });
  return { income, incomeSplit, personalBalance, monthlyOverview, savings };
}

export type BalanceServices = ReturnType<typeof balanceDepsFor>;
