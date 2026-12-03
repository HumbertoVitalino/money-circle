// The U6 dependencies over a person's transaction (server only), shared by the Divisão screens
// (income-split-use-cases.ts) and the home's pending-income band (use-cases.ts). It imports the
// services only as a type, so the two compositions never import each other at run time.
import type { IncomeSplitDeps } from "@/income-split/application/deps";
import { loadPendingIncome } from "@/income-split/application/read-split";
import { createIncomeRepository } from "@/income-split/infrastructure/income-repository";
import { createSharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import type { PersonTx } from "@/platform/db/person-transaction";
import { correlationIdFrom, reportCount } from "@/platform/log/observe";
import type { Services } from "./use-cases";

/** The log and metric codes of U6 (NFR13.13). */
export const SPLIT_ROUTES = {
  view: "split.view",
  freeze: "split.freeze",
  save: "income.save",
  visibility: "income.visibility",
  withdraw: "income.consent_withdraw",
  splitMode: "transaction.split_mode",
} as const;

/** The U6 dependencies over the person's transaction, sharing the ports of servicesFor. */
export function splitDepsFor(
  tx: PersonTx,
  services: Pick<Services, "organizers" | "ledger">,
  options: { now?: Date; correlationId?: string } = {},
): IncomeSplitDeps {
  const now = options.now;
  return {
    organizers: services.organizers,
    ledger: services.ledger,
    incomes: createIncomeRepository(tx),
    settings: createSharingSettingsRepository(tx),
    split: createSplitRepository(tx),
    ...(now ? { now: () => now } : {}),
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

/**
 * F4, BR20.10: the pending-income band of an organizer, read in the caller's transaction (the
 * home's). Nothing in Pessoal or with 1 member; an expected error only hides the band.
 */
export async function pendingIncomeOf(
  tx: PersonTx,
  services: Pick<Services, "organizers" | "ledger">,
  organizer: OrganizerSummaryV1,
  now: Date,
): Promise<string | null> {
  if (organizer.kind !== "shared" || organizer.activeMemberCount < 2) return null;
  const pending = await loadPendingIncome(
    { organizerId: organizer.organizerId },
    splitDepsFor(tx, services, { now }),
  );
  return pending.ok ? pending.value : null;
}
