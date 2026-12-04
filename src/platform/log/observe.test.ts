import { describe, expect, it, vi } from "vitest";
import { correlationIdFrom, observe, reportCount, UnexpectedError } from "./observe";

const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

function harness() {
  const lines: Record<string, unknown>[] = [];
  const tasks: (() => Promise<void>)[] = [];
  const recordMetric = vi.fn(async () => {});
  let clock = 100;
  return {
    lines,
    tasks,
    recordMetric,
    options: {
      sink: (line: string) => void lines.push(JSON.parse(line) as Record<string, unknown>),
      schedule: (task: () => Promise<void>) => void tasks.push(task),
      recordMetric,
      now: () => (clock += 40),
    },
  };
}

describe("reportCount (U4, month.ensure)", () => {
  it("logs the count as info, or as a warning above the threshold, and records the metric", async () => {
    const h = harness();
    const base = {
      route: "month.ensure",
      correlationId: CORRELATION,
      durationMs: 12.4,
      warnAbove: 500,
    };
    reportCount({ ...base, count: 72 }, h.options);
    reportCount({ ...base, count: 501 }, h.options);
    expect(h.lines.map((l) => [l.level, l.count, l.route])).toEqual([
      ["info", 72, "month.ensure"],
      ["warn", 501, "month.ensure"],
    ]);
    for (const task of h.tasks) await task();
    expect(h.recordMetric).toHaveBeenCalledWith("month.ensure", "ok", 12);
  });

  it("logs a failure of the metric as a warning, without throwing", async () => {
    const h = harness();
    h.recordMetric.mockRejectedValueOnce(new TypeError("down"));
    reportCount(
      {
        route: "month.ensure",
        correlationId: CORRELATION,
        count: 1,
        durationMs: 1,
        warnAbove: 500,
      },
      h.options,
    );
    await h.tasks[0]!();
    expect(h.lines.at(-1)).toMatchObject({
      level: "warn",
      outcome: "unexpected",
      errorType: "TypeError",
    });
  });
});

describe("observe (NFR13.2, NFR13.3, NFR13.5)", () => {
  it("logs the outcome and records the metric after the response", async () => {
    const h = harness();
    const value = await observe(
      "action:recordTransaction",
      CORRELATION,
      async () => ({ ok: true }),
      () => "ok",
      h.options,
    );
    expect(value).toEqual({ ok: true });
    expect(h.lines).toEqual([
      expect.objectContaining({
        route: "action:recordTransaction",
        outcome: "ok",
        durationMs: 40,
        correlationId: CORRELATION,
      }),
    ]);
    expect(h.recordMetric).not.toHaveBeenCalled();
    await h.tasks[0]!();
    expect(h.recordMetric).toHaveBeenCalledWith("action:recordTransaction", "ok", 40);
  });

  it("logs a domain error code as the outcome", async () => {
    const h = harness();
    await observe(
      "action:recordTransaction",
      CORRELATION,
      async () => "nf",
      () => "NOT_FOUND",
      h.options,
    );
    expect(h.lines[0]).toMatchObject({ outcome: "NOT_FOUND", level: "info" });
  });

  it("turns an exception into UnexpectedError with the correlation id and logs only its type", async () => {
    const h = harness();
    const failure = new TypeError("cannot read amount 5000 of ana@exemplo.com");
    const error = await observe(
      "action:signIn",
      CORRELATION,
      async () => {
        throw failure;
      },
      () => "ok",
      h.options,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnexpectedError);
    expect((error as UnexpectedError).correlationId).toBe(CORRELATION);
    expect((error as UnexpectedError).message).not.toContain("ana@exemplo.com");
    expect(h.lines[0]).toMatchObject({
      outcome: "unexpected",
      level: "error",
      errorType: "TypeError",
    });
    expect(JSON.stringify(h.lines)).not.toContain("ana@exemplo.com");
  });

  it("only logs a metric failure; it never reaches the request", async () => {
    const h = harness();
    h.recordMetric.mockRejectedValueOnce(new Error("db down"));
    await observe(
      "api:saude",
      CORRELATION,
      async () => 1,
      () => "ok",
      h.options,
    );
    await expect(h.tasks[0]!()).resolves.toBeUndefined();
    expect(h.lines[1]).toMatchObject({ level: "warn", outcome: "unexpected" });
  });

  it("reuses a valid correlation id or makes a new one", () => {
    expect(correlationIdFrom(CORRELATION)).toBe(CORRELATION);
    expect(correlationIdFrom("ana@exemplo.com")).toMatch(/^[0-9a-f-]{36}$/);
    expect(correlationIdFrom(null)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("runs the metric outside a request scope with the default scheduler", async () => {
    const recordMetric = vi.fn(async () => {});
    await observe(
      "api:saude",
      CORRELATION,
      async () => 1,
      () => "ok",
      { recordMetric, sink: () => {} },
    );
    await vi.waitFor(() => expect(recordMetric).toHaveBeenCalledTimes(1));
  });
});
