// node --test scripts/check-daily-indicators.test.mjs — with a database double.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, evaluate, main, yesterdayInSaoPaulo } from "./check-daily-indicators.mjs";

describe("yesterdayInSaoPaulo", () => {
  it("uses the Brasília day, not the UTC one", () => {
    // 02:00 UTC on Dec 12 is still Dec 11 in Brasília (UTC-3), so yesterday is Dec 10.
    assert.equal(yesterdayInSaoPaulo(new Date("2026-12-12T02:00:00Z")), "2026-12-10");
    assert.equal(yesterdayInSaoPaulo(new Date("2026-12-12T11:00:00Z")), "2026-12-11");
  });

  it("crosses the month and the year", () => {
    assert.equal(yesterdayInSaoPaulo(new Date("2027-01-01T12:00:00Z")), "2026-12-31");
  });
});

describe("evaluate", () => {
  it("has no alert on a healthy day", () => {
    const result = evaluate({ requests: 1000, unexpected: 2, records: 300, recordP95Ms: 410 });
    assert.deepEqual(result.alerts, []);
    assert.equal(result.errorRatePct, 0.2);
  });

  it("alerts when the error rate passes 0.5% with at least 3 errors", () => {
    const result = evaluate({ requests: 400, unexpected: 3, records: 0, recordP95Ms: null });
    assert.deepEqual(result.alerts, [
      "Taxa de erros inesperados de 0.75% (3 de 400), acima de 0.5%",
    ]);
  });

  it("does not page for a single error on a quiet day", () => {
    const result = evaluate({ requests: 20, unexpected: 1, records: 5, recordP95Ms: 300 });
    assert.deepEqual(result.alerts, []);
  });

  it("alerts when the record p95 passes 600 ms with enough records", () => {
    const result = evaluate({ requests: 500, unexpected: 0, records: 40, recordP95Ms: 650.4 });
    assert.deepEqual(result.alerts, ["p95 do registro de 650 ms (40 registros), acima de 600 ms"]);
  });

  it("ignores a slow p95 with too few records", () => {
    const result = evaluate({
      requests: 50,
      unexpected: 0,
      records: LIMITS.minRecords - 1,
      recordP95Ms: 900,
    });
    assert.deepEqual(result.alerts, []);
  });

  it("reads a day without requests as healthy", () => {
    const result = evaluate({ requests: 0, unexpected: 0, records: 0, recordP95Ms: null });
    assert.deepEqual(result.alerts, []);
    assert.equal(result.recordP95Ms, null);
  });
});

function fakeConnection(row) {
  const calls = { ended: false, days: [] };
  const sql = (strings, ...values) => {
    calls.days.push(values.at(-1));
    return Promise.resolve([row]);
  };
  sql.end = async () => {
    calls.ended = true;
  };
  return { sql, calls };
}

describe("main", () => {
  const now = new Date("2026-12-12T11:00:00Z");

  it("refuses to run without the database URL", async () => {
    const logs = [];
    const code = await main({ env: {}, log: (line) => logs.push(line) });
    assert.equal(code, 1);
    assert.match(logs[0], /INDICATORS_DB_URL/);
  });

  it("returns 0 and prints only aggregates on a healthy day", async () => {
    const { sql, calls } = fakeConnection({
      requests: 120,
      unexpected: 0,
      records: 30,
      recordP95Ms: 210,
    });
    const logs = [];
    let written = "";
    const code = await main({
      env: { INDICATORS_DB_URL: "postgresql://x" },
      now,
      connect: async () => sql,
      log: (line) => logs.push(line),
      summary: (text) => {
        written += text;
      },
    });
    assert.equal(code, 0);
    assert.deepEqual(calls.days, ["2026-12-11"]);
    assert.equal(calls.ended, true);
    assert.equal(logs.at(-1), "ok");
    assert.match(written, /Indicadores de 2026-12-11/);
    assert.doesNotMatch(logs.join("\n"), /postgresql/);
  });

  it("returns 1 with the alert lines when a limit is passed", async () => {
    const { sql } = fakeConnection({ requests: 200, unexpected: 5, records: 30, recordP95Ms: 200 });
    const logs = [];
    const code = await main({
      env: { INDICATORS_DB_URL: "postgresql://x" },
      now,
      connect: async () => sql,
      log: (line) => logs.push(line),
      summary: () => {},
    });
    assert.equal(code, 1);
    assert.match(logs.at(-1), /^ALERTA: Taxa de erros inesperados de 2\.50%/);
  });

  it("closes the connection when the query fails", async () => {
    let ended = false;
    const sql = () => Promise.reject(new Error("connection refused at host"));
    sql.end = async () => {
      ended = true;
    };
    await assert.rejects(
      main({
        env: { INDICATORS_DB_URL: "postgresql://x" },
        now,
        connect: async () => sql,
        log: () => {},
        summary: () => {},
      }),
    );
    assert.equal(ended, true);
  });
});
