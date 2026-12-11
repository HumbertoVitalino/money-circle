// Daily indicators alert (intent 261206, Observability Setup, Q1). Reads yesterday's rows of
// private.request_metric (Brasília day) and fails when the unexpected-error rate or the p95 of
// the record action pass the alert limits, which sit below the SLO limits of
// docs/operacao/observabilidade.md ("Metas internas (SLO)"), so there is time to act. The
// scheduled workflow .github/workflows/indicators.yml runs it; GitHub emails the owner when a
// scheduled run fails. Only aggregate numbers are read and printed: no route detail, no person.
//
//   INDICATORS_DB_URL='postgresql://postgres.<ref>:<senha>@<pooler>:5432/postgres?sslmode=require' \
//     node scripts/check-daily-indicators.mjs
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Alert limits, below the SLO limits (1% of unexpected errors; 700 ms for the record p95). */
export const LIMITS = {
  errorRatePct: 0.5,
  minUnexpected: 3,
  recordP95Ms: 600,
  minRecords: 20,
};

/** The routes of the record action, before and after its rename in U4 (observabilidade.md). */
export const RECORD_ROUTES = ["action:recordTransaction", "transaction.record"];

/** Yesterday's date in Brasília (America/Sao_Paulo), as YYYY-MM-DD, the `day` of the metric. */
export function yesterdayInSaoPaulo(now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * The alerts for one day. `row` has `requests`, `unexpected`, `records` and `recordP95Ms`
 * (null when there was no record). The error alert needs both the rate above the limit and at
 * least `minUnexpected` errors, so a single error on a quiet day does not page; the p95 alert
 * needs at least `minRecords` records, so a p95 of three samples does not either.
 */
export function evaluate(row, limits = LIMITS) {
  const alerts = [];
  const requests = Number(row.requests) || 0;
  const unexpected = Number(row.unexpected) || 0;
  const records = Number(row.records) || 0;
  const errorRatePct = requests > 0 ? (100 * unexpected) / requests : 0;
  if (errorRatePct > limits.errorRatePct && unexpected >= limits.minUnexpected) {
    alerts.push(
      `Taxa de erros inesperados de ${errorRatePct.toFixed(2)}% (${unexpected} de ${requests}), acima de ${limits.errorRatePct}%`,
    );
  }
  const p95 =
    row.recordP95Ms === null || row.recordP95Ms === undefined ? null : Number(row.recordP95Ms);
  if (p95 !== null && records >= limits.minRecords && p95 > limits.recordP95Ms) {
    alerts.push(
      `p95 do registro de ${Math.round(p95)} ms (${records} registros), acima de ${limits.recordP95Ms} ms`,
    );
  }
  return { requests, unexpected, records, errorRatePct, recordP95Ms: p95, alerts };
}

/** Yesterday's aggregates. `sql` is a postgres.js client (or a double in the tests). */
export async function readDay(sql, day) {
  const rows = await sql`
    select
      count(*)::int as requests,
      (count(*) filter (where outcome = 'unexpected'))::int as unexpected,
      (count(*) filter (where route = any(${RECORD_ROUTES})))::int as records,
      percentile_cont(0.95) within group (order by duration_ms)
        filter (where route = any(${RECORD_ROUTES})) as "recordP95Ms"
    from private.request_metric
    where day = ${day}::date
  `;
  return rows[0] ?? { requests: 0, unexpected: 0, records: 0, recordP95Ms: null };
}

/** Runs the check. Returns the exit code: 0 without alerts, 1 with an alert or a failure. */
export async function main({
  env = process.env,
  now = new Date(),
  connect,
  log = console.log,
  summary = (text) => {
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, text);
  },
} = {}) {
  if (!env.INDICATORS_DB_URL) {
    log("Defina INDICATORS_DB_URL (pooler em modo de sessão, dono do banco)");
    return 1;
  }
  const open =
    connect ??
    (async (url) => {
      const { default: postgres } = await import("postgres");
      return postgres(url, { max: 1, prepare: false, onnotice: () => {} });
    });
  const sql = await open(env.INDICATORS_DB_URL);
  const day = yesterdayInSaoPaulo(now);
  try {
    const result = evaluate(await readDay(sql, day));
    const p95 =
      result.recordP95Ms === null ? "sem registros" : `${Math.round(result.recordP95Ms)} ms`;
    const lines = [
      `Indicadores de ${day} (Brasília)`,
      `Pedidos: ${result.requests}`,
      `Erros inesperados: ${result.unexpected} (${result.errorRatePct.toFixed(2)}%)`,
      `Registros: ${result.records}; p95: ${p95}`,
      ...(result.alerts.length === 0 ? ["ok"] : result.alerts.map((alert) => `ALERTA: ${alert}`)),
    ];
    for (const line of lines) log(line);
    summary(
      `### ${lines[0]}\n\n${lines
        .slice(1)
        .map((line) => `- ${line}`)
        .join("\n")}\n`,
    );
    return result.alerts.length === 0 ? 0 : 1;
  } finally {
    await sql.end?.({ timeout: 5 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      // Only the error type: a connection error message can carry the host.
      console.log(`Falha ao ler os indicadores (${error instanceof Error ? error.name : "erro"})`);
      process.exitCode = 1;
    });
}
