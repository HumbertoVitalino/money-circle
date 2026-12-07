// The IncomeSplit dependencies over a person's transaction (server only), used by the Divisão
// screens (income-split-use-cases.ts). It imports the services only as a type, so the two
// compositions never import each other at run time. Intent 261206, U1: the caller's own income
// comes from her profile (PersonalIncomePortV1); the pending-income band of the home is gone.
import type { IncomeSplitDeps } from "@/income-split/application/deps";
import { createSharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import type { PersonTx } from "@/platform/db/person-transaction";
import { correlationIdFrom, reportCount } from "@/platform/log/observe";
import type { Services } from "./use-cases";

/** The log and metric codes of the Divisão (NFR13.13; intent 261206 NFR7.3). */
export const SPLIT_ROUTES = {
  view: "split.view",
  freeze: "split.freeze",
  consent: "split.consent",
  visibility: "income.visibility",
  withdraw: "income.consent_withdraw",
  /** Intent 261206, U3: "de quem é" replaces the split mark (transaction.split_mode before). */
  ownership: "transaction.ownership",
} as const;

/** The IncomeSplit dependencies over the person's transaction, sharing the ports of servicesFor. */
export function splitDepsFor(
  tx: PersonTx,
  services: Pick<Services, "organizers" | "ledger">,
  options: { now?: Date; correlationId?: string } = {},
): IncomeSplitDeps {
  const now = options.now;
  const clock = now ? { now: () => now } : {};
  return {
    organizers: services.organizers,
    ledger: services.ledger,
    income: createPersonalIncomePort({ sources: createIncomeSourceRepository(tx), ...clock }),
    settings: createSharingSettingsRepository(tx),
    split: createSplitRepository(tx),
    ...clock,
    // split.freeze: only how many months were frozen (NFR13.13).
    onFrozen: (count) =>
      reportCount({
        route: SPLIT_ROUTES.freeze,
        correlationId: correlationIdFrom(options.correlationId),
        count,
        durationMs: 0,
        warnAbove: Number.MAX_SAFE_INTEGER,
      }),
  };
}
