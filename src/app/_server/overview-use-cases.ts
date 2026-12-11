// Composition of the U5 use cases for the screens (server only). Every read runs in the person's
// transaction (path 1) over the ports of servicesFor, so every one passes the Ledger's membership
// check and RLS (NFR3.23); none uses a service key.
// - F1: the home with the BalanceCard of the month (loadHomeFor).
// - F2, F3: the summary of /resumo?mes=YYYY-MM (loadSummaryFor, loadSummaryPage).
//   Intent 261209 (FR3.1, FR3.2): both reach future months up to the organizer's limit
//   (forwardMonthOf in use-cases.ts); the Divisão, the Painel and Rendimentos keep the current one.
// - F4: the balances of the switcher (loadSwitcherBalancesFor).
// - F5: the CSV of "Exportar meus dados" (exportTransactionsFor) and its log line (reportExport).
// Logs and metrics use the codes overview.month, overview.balances and overview.export, never an
// amount, a name, a description or an identifier (NFR7.12, NFR13.12).
import {
  exportTransactions,
  type ExportFile,
} from "@/monthly-overview/application/export-transactions";
import {
  type MonthOverview,
  readMonthOverview,
} from "@/monthly-overview/application/month-overview";
import { createMonthlyOverviewPortV2 } from "@/monthly-overview/application/monthly-overview-port";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import {
  type PersonSession,
  type PersonTransactionOptions,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { withServerCall } from "@/platform/db/server-call";
import { writeLog } from "@/platform/log/logger";
import { observe } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
import { notFound, ok } from "@/shared-kernel/result";
import { loadOrganizerTopFor, type OrganizerTopData } from "./personal-balance-use-cases";
import { forwardMonthOf, type HomeData, loadHome, type Services, servicesFor } from "./use-cases";

export const OVERVIEW_ROUTES = {
  month: "overview.month",
  balances: "overview.balances",
  export: "overview.export",
} as const;

export interface OverviewOptions {
  now?: Date;
  correlationId?: string;
  /** Injected by the integration tests to count the statements. */
  database?: PersonTransactionOptions["database"];
}

function outcomeOf<T>(result: Result<T>): string {
  return result.ok ? "ok" : result.error.code;
}

/**
 * F1: the home of the month in the address (BR19.6), logged as overview.month. Intent 261209
 * (FR3.1, FR3.2): the month is resolved inside the home's transaction, up to the future limit of
 * the organizer (forwardMonthOf), so a future month up to the limit opens.
 */
export function loadHomeFor(
  session: PersonSession,
  input: { month?: unknown },
  options: { now?: Date; correlationId: string },
): Promise<Result<HomeData>> {
  const now = options.now ?? new Date();
  return observe(
    OVERVIEW_ROUTES.month,
    options.correlationId,
    () =>
      loadHome(session, now, {
        correlationId: options.correlationId,
        month: input.month,
      }),
    outcomeOf,
  );
}

/** What /resumo shows: the current organizer, the switcher's list and the month's summary. */
export interface SummaryData {
  organizer: OrganizerSummaryV1;
  organizers: OrganizerSummaryV1[];
  month: string;
  currentMonth: string;
  /** Intent 261209 (FR3.1): the last month the navigation of the Resumo reaches. */
  lastMonth: string;
  overview: MonthOverview;
  /** Intent 261206, U4 (F9): "Saídas do mês", "Minha parte" and what stayed out (R8). */
  top?: OrganizerTopData;
}

/** The ports the summary reads (servicesFor in production, the in-memory doubles in unit tests). */
export type SummaryServices = Pick<Services, "organizers" | "categories" | "ledger">;

/**
 * F2, F3: the summary of the current organizer over `services`. Intent 261209 (FR3.1, FR3.2): the
 * month of the address may be a future one up to the limit of the organizer (forwardMonthOf),
 * resolved before the 6 months of the window are ensured; any other falls back to the current one.
 */
export async function readSummaryWith(
  services: SummaryServices,
  input: { month?: unknown },
  now: Date,
): Promise<Result<SummaryData>> {
  const current = await services.organizers.getLastUsedOrganizer();
  if (!current.ok) return current;
  const organizers = await services.organizers.listMyOrganizers();
  if (!organizers.ok) return organizers;
  const organizer = organizers.value.find((o) => o.organizerId === current.value);
  if (!organizer) return notFound();
  const resolved = await forwardMonthOf(services.ledger, organizer.organizerId, input.month, now);
  if (!resolved.ok) return resolved;
  const { month, lastMonth } = resolved.value;
  const overview = await readMonthOverview(
    { ledger: services.ledger, categories: services.categories },
    organizer.organizerId,
    month,
  );
  if (!overview.ok) return overview;
  return ok({
    organizer,
    organizers: organizers.value,
    month,
    currentMonth: monthOf(now),
    lastMonth,
    overview: overview.value,
  });
}

/** F2, F3: the summary of the current organizer in one transaction (BR19.14, NFR1.18). */
export function loadSummaryFor(
  session: PersonSession,
  input: { month?: unknown },
  options: OverviewOptions = {},
): Promise<Result<SummaryData>> {
  const now = options.now ?? new Date();
  return withPersonTransaction(
    session,
    (tx) => readSummaryWith(servicesFor(tx, session.personId, options.correlationId), input, now),
    { database: options.database },
  );
}

/** The /resumo page load, logged and measured as overview.month. */
export function loadSummaryPage(
  session: PersonSession,
  input: { month?: unknown },
  options: OverviewOptions & { correlationId: string },
): Promise<Result<SummaryData>> {
  return observe(
    OVERVIEW_ROUTES.month,
    options.correlationId,
    async () => withOrganizerTop(session, await loadSummaryFor(session, input, options), options),
    outcomeOf,
  );
}

/**
 * F4: the value of the current month of each organizer of the switcher (BR19.7). Intent 261206,
 * U4 (BR7.3): the month's expenses of MonthlyOverviewPortV2, never "entradas menos gastos".
 */
export function loadSwitcherBalancesFor(
  session: PersonSession,
  input: { organizerIds: string[] },
  options: OverviewOptions = {},
): Promise<Result<{ organizerId: string; expenseCents: number }[]>> {
  const month = monthOf(options.now ?? new Date());
  return withPersonTransaction(
    session,
    async (tx) => {
      const services = servicesFor(tx, session.personId, options.correlationId);
      const totals = await createMonthlyOverviewPortV2({
        organizers: services.organizers,
        ledger: services.ledger,
      }).getMonthExpenseTotals(input.organizerIds, month);
      if (!totals.ok) return totals;
      return ok(
        totals.value.map((t) => ({ organizerId: t.organizerId, expenseCents: t.expenseCents })),
      );
    },
    { database: options.database },
  );
}

/**
 * Intent 261206, U4 (F9, BR7.1 to BR7.4): the summary with the top of the organizer. The top runs
 * after the summary's own transaction (never one transaction inside another); a failing top only
 * leaves the summary without "Minha parte" and the line of what stayed out.
 */
export async function withOrganizerTop(
  session: PersonSession,
  summary: Result<SummaryData>,
  options: { correlationId?: string } = {},
): Promise<Result<SummaryData>> {
  if (!summary.ok) return summary;
  const top = await loadOrganizerTopFor(session, summary.value.organizer, summary.value.month, {
    correlationId: options.correlationId,
  }).catch(() => null);
  return top?.ok ? ok({ ...summary.value, top: top.value }) : summary;
}

/** F5: the whole CSV of the person's organizers, built before anything is sent (NFR9.24). */
export function exportTransactionsFor(
  session: PersonSession,
  options: OverviewOptions = {},
): Promise<Result<ExportFile>> {
  const now = options.now ?? new Date();
  return withPersonTransaction(
    session,
    (tx) => {
      const services = servicesFor(tx, session.personId, options.correlationId);
      return exportTransactions({
        organizers: services.organizers,
        ledger: services.ledger,
        categories: services.categories,
        now: () => now,
      });
    },
    { database: options.database },
  );
}

/**
 * overview.export: one log line with only the number of rows (NFR13.12) and the request metric,
 * written after the file is built. Never throws: a failing metric is only logged.
 */
export async function reportExport(input: {
  correlationId: string;
  outcome: string;
  count: number;
  durationMs: number;
  errorType?: string;
  recordMetric?: (route: string, outcome: string, durationMs: number) => Promise<void>;
}): Promise<void> {
  const durationMs = Math.max(0, Math.round(input.durationMs));
  writeLog({
    ts: new Date().toISOString(),
    level: input.outcome === "unexpected" ? "error" : "info",
    correlationId: input.correlationId,
    route: OVERVIEW_ROUTES.export,
    outcome: input.outcome,
    errorType: input.errorType,
    count: input.count,
    durationMs,
  });
  const recordMetric =
    input.recordMetric ??
    ((route: string, outcome: string, ms: number) =>
      withServerCall("private.record_metric", { route, outcome, durationMs: ms }));
  try {
    await recordMetric(OVERVIEW_ROUTES.export, input.outcome, durationMs);
  } catch {
    writeLog({
      ts: new Date().toISOString(),
      level: "warn",
      correlationId: input.correlationId,
      route: OVERVIEW_ROUTES.export,
      outcome: "unexpected",
      errorType: "MetricUnavailable",
      durationMs: 0,
    });
  }
}
