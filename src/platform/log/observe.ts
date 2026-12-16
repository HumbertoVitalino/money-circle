// Wraps a server action or route: measures it, writes the log line, and after the response
// stores the request metric through private.record_metric (NFR13.5, NFR13.6). Recording the
// metric runs after the response is sent and its failure is only logged: it never affects the
// request.
import { randomUUID } from "node:crypto";
import { withServerCall } from "@/platform/db/server-call";
import { errorTypeOf, type LogEntry, writeLog, type LogSink } from "./logger";

export type Outcome = "ok" | "unexpected" | string;

/** Intent 261206, U4 (NFR7.18, NFR7.19): the extra fields a line may carry, each validated. */
export type LogFields = Partial<
  Pick<
    LogEntry,
    // Intent 261206, U5 (NFR7.22, NFR7.23): the Cards fields; the logger keeps each one only on
    // its codes.
    | "block"
    | "created"
    | "month"
    | "organizerIds"
    | "cardId"
    | "accepted"
    | "replayed"
    | "endReason"
    // Intent 261206, U6 (NFR7.27): the ids of the box and of the movement, on savings.* only.
    | "boxId"
    | "movementId"
    // Intent 261206, U7 (NFR7.30): the ids of the benefit and of the recharge, on benefits.* only.
    | "benefitId"
    | "rechargeId"
  >
>;

export interface ObserveOptions {
  /** Defaults to next/server `after`; falls back to a microtask outside a request scope. */
  schedule?: (task: () => Promise<void>) => void;
  recordMetric?: (route: string, outcome: string, durationMs: number) => Promise<void>;
  sink?: LogSink;
  now?: () => number;
  /** Intent 261206, U4: fields written on the line whatever the outcome (e.g. `block`). */
  fields?: LogFields;
  /** Intent 261206, U4: fields read from the work's value (e.g. `created`), only when it ends. */
  fieldsOf?: (value: unknown) => LogFields;
}

async function defaultRecordMetric(
  route: string,
  outcome: string,
  durationMs: number,
): Promise<void> {
  await withServerCall("private.record_metric", { route, outcome, durationMs });
}

async function defaultSchedule(task: () => Promise<void>): Promise<void> {
  try {
    const { after } = await import("next/server");
    after(task);
  } catch {
    // Outside a Next.js request scope (scripts and tests): run it on its own.
    queueMicrotask(() => void task());
  }
}

/** A correlation id: the one the proxy put on the request, or a new one. */
export function correlationIdFrom(value: string | null | undefined): string {
  return value && /^[0-9a-f-]{36}$/i.test(value) ? value : randomUUID();
}

export class UnexpectedError extends Error {
  override readonly name = "UnexpectedError";
  constructor(
    readonly correlationId: string,
    options?: { cause?: unknown },
  ) {
    super("Unexpected server error", options);
  }
}

/**
 * U4: logs a step that wrote `count` rows (only the number) and schedules its metric, at the
 * warning level above `warnAbove` so it shows in the search for warnings (month.ensure,
 * observability-design.md). Never throws.
 */
export function reportCount(
  input: {
    route: string;
    correlationId: string;
    count: number;
    durationMs: number;
    warnAbove: number;
  },
  options: ObserveOptions = {},
): void {
  const durationMs = Math.max(0, Math.round(input.durationMs));
  writeLog(
    {
      ts: new Date().toISOString(),
      level: input.count > input.warnAbove ? "warn" : "info",
      correlationId: input.correlationId,
      route: input.route,
      outcome: "ok",
      count: input.count,
      durationMs,
    },
    options.sink,
  );
  const recordMetric = options.recordMetric ?? defaultRecordMetric;
  const schedule = options.schedule ?? ((task) => void defaultSchedule(task));
  schedule(async () => {
    try {
      await recordMetric(input.route, "ok", durationMs);
    } catch (error) {
      writeLog(
        {
          ts: new Date().toISOString(),
          level: "warn",
          correlationId: input.correlationId,
          route: input.route,
          outcome: "unexpected",
          errorType: errorTypeOf(error),
          durationMs: 0,
        },
        options.sink,
      );
    }
  });
}

/**
 * Runs `work`, logs it and schedules the metric. `outcomeOf` maps the work's value to the
 * outcome ("ok" or a DomainError code). An exception is logged as "unexpected" with only its
 * type and rethrown as UnexpectedError carrying the correlation id (NFR13.2).
 */
export async function observe<T>(
  route: string,
  correlationId: string,
  work: () => Promise<T>,
  outcomeOf: (value: T) => Outcome,
  options: ObserveOptions = {},
): Promise<T> {
  const now = options.now ?? (() => performance.now());
  const started = now();
  let outcome: Outcome = "unexpected";
  let errorType: string | undefined;
  let fromValue: LogFields = {};
  try {
    const value = await work();
    outcome = outcomeOf(value);
    fromValue = options.fieldsOf?.(value) ?? {};
    return value;
  } catch (error) {
    errorType = errorTypeOf(error);
    throw new UnexpectedError(correlationId, { cause: error });
  } finally {
    const durationMs = Math.max(0, Math.round(now() - started));
    writeLog(
      {
        ...options.fields,
        ...fromValue,
        ts: new Date().toISOString(),
        level: outcome === "unexpected" ? "error" : "info",
        correlationId,
        route,
        outcome,
        errorType,
        durationMs,
      },
      options.sink,
    );
    const recordMetric = options.recordMetric ?? defaultRecordMetric;
    const schedule = options.schedule ?? ((task) => void defaultSchedule(task));
    schedule(async () => {
      try {
        await recordMetric(route, outcome, durationMs);
      } catch (error) {
        writeLog(
          {
            ts: new Date().toISOString(),
            level: "warn",
            correlationId,
            route,
            outcome: "unexpected",
            errorType: errorTypeOf(error),
            durationMs: 0,
          },
          options.sink,
        );
      }
    });
  }
}
