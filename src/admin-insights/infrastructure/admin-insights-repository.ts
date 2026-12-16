// AdminInsights infrastructure (intent 261213-pre-release-admin, FR3, NFR1): the two restricted
// functions, called over the person's transaction (withPersonTransaction, path 1), so the database
// itself checks that the caller is in private.admin. app.admin_overview and app.admin_series answer
// one jsonb of counts; this repository reads it into the contract's shape and fails on any other
// shape (a defect, never a guessed number).
// - insufficient_privilege (42501) is "not an administrator": the answer is null, and the
//   function runs in a savepoint, so the refusal leaves the transaction usable.
// - The window of the series is only 30 or 90 days; anything else is refused before the database.
// Anything else goes up as it is, so the screen records it as unexpected.
import { sql } from "drizzle-orm";
import {
  type AdminOverviewV1,
  type AdminSeriesV1,
  FUNNEL_METRICS_V1,
  type FunnelCountV1,
  type FunnelMetricV1,
  type JobRunV1,
  type RecordedMetricV1,
  SERIES_METRICS_V1,
  type SeriesDaysV1,
  type SeriesMetricV1,
} from "@/admin-insights/contracts/admin-insights-port.v1";
import { sqlStateOf } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";

export const NOT_ADMIN_SQLSTATE = "42501";

/** The answer of a restricted function did not have the expected shape. */
export class AdminInsightsShapeError extends Error {
  override readonly name = "AdminInsightsShapeError";
  constructor(field: string) {
    super(`Unexpected shape of the admin insights at ${field}`);
  }
}

/** A window other than 30 or 90 days reached the repository. */
export class InvalidSeriesDaysError extends Error {
  override readonly name = "InvalidSeriesDaysError";
  constructor() {
    super("The series window is 30 or 90 days");
  }
}

export interface AdminInsightsRepository {
  /** The panel's numbers, or null when the caller is not an administrator. */
  overview(): Promise<AdminOverviewV1 | null>;
  /** The recorded series of the window, or null when the caller is not an administrator. */
  series(days: SeriesDaysV1): Promise<AdminSeriesV1 | null>;
}

export function isSeriesDays(days: unknown): days is SeriesDaysV1 {
  return days === 30 || days === 90;
}

type Json = unknown;

function record(value: Json, field: string): Record<string, Json> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AdminInsightsShapeError(field);
  }
  return value as Record<string, Json>;
}

function count(value: Json, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new AdminInsightsShapeError(field);
  }
  return value;
}

function day(value: Json, field: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AdminInsightsShapeError(field);
  }
  return value;
}

function instant(value: Json, field: string): Date {
  const parsed = typeof value === "string" ? new Date(value) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) throw new AdminInsightsShapeError(field);
  return parsed;
}

function funnelOf(value: Json): Record<FunnelMetricV1, FunnelCountV1> {
  const funnel = record(value, "funnel");
  const entries = FUNNEL_METRICS_V1.map((metric) => {
    const item = record(funnel[metric], `funnel.${metric}`);
    return [
      metric,
      {
        total: count(item.total, `funnel.${metric}.total`),
        yesterday: count(item.yesterday, `funnel.${metric}.yesterday`),
      },
    ] as const;
  });
  return Object.fromEntries(entries) as Record<FunnelMetricV1, FunnelCountV1>;
}

function jobOf(value: Json, index: number): JobRunV1 {
  const job = record(value, `health.jobs.${index}`);
  if (typeof job.job !== "string" || typeof job.ok !== "boolean") {
    throw new AdminInsightsShapeError(`health.jobs.${index}`);
  }
  return {
    job: job.job,
    ranAt: instant(job.ran_at, `health.jobs.${index}.ran_at`),
    ok: job.ok,
    removed: count(job.removed, `health.jobs.${index}.removed`),
    pending: count(job.pending, `health.jobs.${index}.pending`),
  };
}

/** Reads the jsonb of app.admin_overview into the contract's shape. */
export function overviewFromJson(value: Json): AdminOverviewV1 {
  const root = record(value, "overview");
  const usage = record(root.usage, "usage");
  const health = record(root.health, "health");
  if (!Array.isArray(health.jobs)) throw new AdminInsightsShapeError("health.jobs");
  return {
    computedAt: instant(root.computed_at, "computed_at"),
    yesterday: day(root.yesterday, "yesterday"),
    funnel: funnelOf(root.funnel),
    usage: {
      active7d: count(usage.active_7d, "usage.active_7d"),
      active30d: count(usage.active_30d, "usage.active_30d"),
      expensesYesterday: count(usage.expenses_yesterday, "usage.expenses_yesterday"),
      peopleWithCard: count(usage.people_with_card, "usage.people_with_card"),
      peopleWithSavingsBox: count(usage.people_with_savings_box, "usage.people_with_savings_box"),
      peopleWithBenefit: count(usage.people_with_benefit, "usage.people_with_benefit"),
    },
    health: {
      requests: count(health.requests, "health.requests"),
      unexpected: count(health.unexpected, "health.unexpected"),
      records: count(health.records, "health.records"),
      recordP95Ms:
        health.record_p95_ms === null ? null : count(health.record_p95_ms, "health.record_p95_ms"),
      jobs: health.jobs.map(jobOf),
    },
  };
}

const SERIES_NAMES = new Set<string>(SERIES_METRICS_V1);

/** Reads the jsonb of app.admin_series into the contract's shape. */
export function seriesFromJson(value: Json): AdminSeriesV1 {
  const root = record(value, "series");
  if (!Array.isArray(root.rows)) throw new AdminInsightsShapeError("rows");
  const rows = root.rows.map((item: Json, index: number): RecordedMetricV1 => {
    const row = record(item, `rows.${index}`);
    if (typeof row.metric !== "string" || !SERIES_NAMES.has(row.metric)) {
      throw new AdminInsightsShapeError(`rows.${index}.metric`);
    }
    return {
      day: day(row.day, `rows.${index}.day`),
      metric: row.metric as SeriesMetricV1,
      value: count(row.value, `rows.${index}.value`),
    };
  });
  return {
    from: day(root.from, "from"),
    to: day(root.to, "to"),
    rows,
    lastRecordedAt:
      root.last_recorded_at === null ? null : instant(root.last_recorded_at, "last_recorded_at"),
  };
}

/** Runs one call in a savepoint; a refusal of the caller answers null. */
async function asAdmin<T>(tx: PersonTx, query: ReturnType<typeof sql>): Promise<T | null> {
  try {
    const rows = await tx.transaction((sp) => sp.execute<{ answer: T }>(query));
    const row = rows[0];
    if (!row) throw new AdminInsightsShapeError("row");
    return row.answer;
  } catch (error) {
    if (sqlStateOf(error) === NOT_ADMIN_SQLSTATE) return null;
    throw error;
  }
}

export function createAdminInsightsRepository(tx: PersonTx): AdminInsightsRepository {
  return {
    async overview() {
      const answer = await asAdmin<Json>(tx, sql`select app.admin_overview() as answer`);
      return answer === null ? null : overviewFromJson(answer);
    },

    async series(days) {
      if (!isSeriesDays(days)) throw new InvalidSeriesDaysError();
      const answer = await asAdmin<Json>(
        tx,
        sql`select app.admin_series(${days}::integer) as answer`,
      );
      return answer === null ? null : seriesFromJson(answer);
    },
  };
}
