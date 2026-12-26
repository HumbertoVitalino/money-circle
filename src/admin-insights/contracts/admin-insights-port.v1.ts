// admin-insights/contracts/admin-insights-port.v1.ts — owner: AdminInsights (intent
// 261213-pre-release-admin, FR3, FR4)
// The administrator's panel: aggregate numbers of the whole product, never a person (FR3.3, NFR2).
// The caller is always the session's person (auth.uid()), checked by the database against
// private.admin (NFR1). Errors follow the Result of contract 7:
// - NOT_FOUND `admin.notFound` for anyone who is not an administrator, so the screen answers 404
//   exactly as an address that does not exist (FR3.1).
// Every number is a count (an integer); dates are Brasília days as "YYYY-MM-DD".
import type { Result } from "@/shared-kernel/contracts/result.v1";

/** FR3.4: the funnel, in the order the panel shows it; the acceptances split by channel. */
export type FunnelMetricV1 =
  | "signups"
  | "activations"
  | "acceptances_signup"
  | "acceptances_before_you_start"
  | "shared_organizers"
  | "invitations_sent"
  | "invitations_accepted"
  | "first_expenses";

/** FR3.7, FR4.1: the numbers of the daily series (the closed list of private.daily_metric). */
export type SeriesMetricV1 = FunnelMetricV1 | "expenses_recorded";

/** The funnel's numbers in the panel's order. */
export const FUNNEL_METRICS_V1: readonly FunnelMetricV1[] = [
  "signups",
  "activations",
  "acceptances_signup",
  "acceptances_before_you_start",
  "shared_organizers",
  "invitations_sent",
  "invitations_accepted",
  "first_expenses",
];

/** The series' numbers: the funnel and "gastos registrados". One value domain: TS and DB check. */
export const SERIES_METRICS_V1: readonly SeriesMetricV1[] = [
  ...FUNNEL_METRICS_V1,
  "expenses_recorded",
];

/** FR3.4: the total since the start and the count of yesterday (Brasília). */
export interface FunnelCountV1 {
  total: number;
  yesterday: number;
}

/** FR3.5. */
export interface UsageV1 {
  /** People who registered at least one entry in the last 7 and 30 days. */
  active7d: number;
  active30d: number;
  expensesYesterday: number;
  peopleWithCard: number;
  peopleWithSavingsBox: number;
  peopleWithBenefit: number;
}

/** FR3.6: the last run of one scheduled job and the counts it keeps (private.job_run_log). */
export interface JobRunV1 {
  job: string;
  ranAt: Date;
  ok: boolean;
  removed: number;
  pending: number;
}

/** FR3.6: yesterday's requests (private.request_metric). */
export interface HealthV1 {
  requests: number;
  unexpected: number;
  records: number;
  /** p95 of the record action in ms; null when nothing was recorded yesterday. */
  recordP95Ms: number | null;
  jobs: JobRunV1[];
}

/** FR3.3 to FR3.6, FR3.8: the numbers computed now. */
export interface AdminOverviewV1 {
  computedAt: Date;
  /** The Brasília day of the "yesterday" numbers. */
  yesterday: string;
  funnel: Record<FunnelMetricV1, FunnelCountV1>;
  usage: UsageV1;
  health: HealthV1;
}

/** FR3.7: the window of the series. */
export type SeriesDaysV1 = 30 | 90;

/** One recorded row of private.daily_metric. */
export interface RecordedMetricV1 {
  day: string;
  metric: SeriesMetricV1;
  value: number;
}

/** FR3.7, FR3.8: the rows recorded between `from` and `to` (yesterday) and the last recording. */
export interface AdminSeriesV1 {
  from: string;
  to: string;
  rows: RecordedMetricV1[];
  lastRecordedAt: Date | null;
}

/** One day of the completed series: null is "sem registro", never zero (FR3.7). */
export interface SeriesDayV1 {
  day: string;
  values: Record<SeriesMetricV1, number | null>;
}

/** What the panel shows. */
export interface AdminPanelV1 {
  overview: AdminOverviewV1;
  days: SeriesDaysV1;
  series: SeriesDayV1[];
  lastRecordedAt: Date | null;
}

export interface AdminInsightsPortV1 {
  /** NOT_FOUND `admin.notFound` for anyone who is not an administrator. */
  panel(days: SeriesDaysV1): Promise<Result<AdminPanelV1>>;
}
