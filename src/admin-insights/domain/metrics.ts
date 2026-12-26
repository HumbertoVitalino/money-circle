// AdminInsights domain (intent 261213-pre-release-admin, FR3.4 to FR3.7): the closed catalog of the
// panel's numbers with their pt-BR labels, the unexpected-error rate with one decimal and the series
// completed day by day, where a day without a recorded row is "sem registro" (null), never zero.
// Pure functions; only counts, never money.
import {
  FUNNEL_METRICS_V1,
  type FunnelMetricV1,
  type RecordedMetricV1,
  SERIES_METRICS_V1,
  type SeriesDayV1,
  type SeriesDaysV1,
  type SeriesMetricV1,
} from "@/admin-insights/contracts/admin-insights-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok } from "@/shared-kernel/result";

export const ADMIN_REASONS = {
  notFound: "admin.notFound",
  seriesRange: "admin.seriesRange",
} as const;

/** FR3.4: the funnel's labels, in the panel's order. */
export const FUNNEL_LABELS: Readonly<Record<FunnelMetricV1, string>> = {
  signups: "Cadastros enviados",
  activations: "Contas ativadas",
  acceptances_signup: "Aceites no cadastro",
  acceptances_before_you_start: "Aceites em “Antes de começar”",
  shared_organizers: "Organizadores compartilhados criados",
  invitations_sent: "Convites enviados",
  invitations_accepted: "Convites aceitos",
  first_expenses: "Pessoas com o primeiro gasto",
};

/** FR3.7: the series' labels: the funnel and "Gastos registrados". */
export const SERIES_LABELS: Readonly<Record<SeriesMetricV1, string>> = {
  ...FUNNEL_LABELS,
  expenses_recorded: "Gastos registrados",
};

/** FR3.6: the scheduled jobs by what they do; an unknown job keeps its own name. */
const JOB_LABELS: Readonly<Record<string, string>> = {
  revoke_idle_sessions: "Encerrar sessões paradas há 30 dias",
  cleanup_unactivated_users: "Remover cadastros não ativados",
  purge_deletion_log: "Limpar o registro de exclusões",
  purge_recovery_link_use: "Limpar os links de recuperação usados",
  record_daily_metrics: "Gravar a série diária",
};

export function jobLabel(job: string): string {
  return JOB_LABELS[job] ?? job;
}

export interface CatalogEntry<M extends string> {
  metric: M;
  label: string;
}

export const FUNNEL_METRICS: readonly CatalogEntry<FunnelMetricV1>[] = FUNNEL_METRICS_V1.map(
  (metric) => ({ metric, label: FUNNEL_LABELS[metric] }),
);

export const SERIES_METRICS: readonly CatalogEntry<SeriesMetricV1>[] = SERIES_METRICS_V1.map(
  (metric) => ({ metric, label: SERIES_LABELS[metric] }),
);

/** FR3.7: the window asked by the address (`?dias=90`); anything else is the default 30 days. */
export function seriesDaysFrom(value: unknown): SeriesDaysV1 {
  const text = Array.isArray(value) ? value[0] : value;
  return text === "90" || text === 90 ? 90 : 30;
}

/**
 * FR3.6: the unexpected errors per thousand requests (tenths of a percent), rounded half up with
 * integer arithmetic; null when there was no request, so nothing is divided by zero.
 */
export function errorRatePerMille(requests: number, unexpected: number): number | null {
  if (!Number.isSafeInteger(requests) || requests <= 0) return null;
  const errors = Math.min(Math.max(unexpected, 0), requests);
  return Math.floor((errors * 2000 + requests) / (2 * requests));
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function utcOf(day: string): number | null {
  const match = DAY.exec(day);
  if (!match) return null;
  const [, year, month, date] = match.map(Number) as [number, number, number, number];
  const time = Date.UTC(year, month - 1, date);
  return new Date(time).toISOString().slice(0, 10) === day ? time : null;
}

/**
 * FR3.7: every day from `from` to `to`, each with every series number: the recorded value, or null
 * ("sem registro") when no row was recorded for that day and number. Rows outside the window are
 * ignored. VALIDATION `admin.seriesRange` for a malformed or inverted window.
 */
export function completeSeries(
  from: string,
  to: string,
  rows: readonly RecordedMetricV1[],
): Result<SeriesDayV1[]> {
  const start = utcOf(from);
  const end = utcOf(to);
  if (start === null || end === null || start > end) {
    return fail("VALIDATION", ADMIN_REASONS.seriesRange);
  }
  const recorded = new Map(rows.map((row) => [`${row.day}|${row.metric}`, row.value]));
  const days: SeriesDayV1[] = [];
  for (let time = start; time <= end; time += 86_400_000) {
    const day = new Date(time).toISOString().slice(0, 10);
    const values = Object.fromEntries(
      SERIES_METRICS_V1.map((metric) => [metric, recorded.get(`${day}|${metric}`) ?? null]),
    ) as Record<SeriesMetricV1, number | null>;
    days.push({ day, values });
  }
  return ok(days);
}
