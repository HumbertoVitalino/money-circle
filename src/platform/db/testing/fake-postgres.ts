// Test double of the postgres.js client: enough of its surface for drizzle's postgres-js
// driver, recording every command so unit tests can assert their order. Used only by tests.
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../schema";

export interface FakeQuery {
  text: string;
  params: unknown[];
}

export interface FakePostgresOptions {
  /** Rejects the commands whose text matches, with this error. */
  failWhen?: { match: RegExp; error: unknown };
  /** Rejects BEGIN itself (e.g. connection refused). */
  beginError?: unknown;
  /** Rows answered to every query. */
  rows?: unknown[][];
}

export function createFakePostgres(options: FakePostgresOptions = {}) {
  const log: string[] = [];
  const queries: FakeQuery[] = [];

  const unsafe = (text: string, params: unknown[] = []) => {
    log.push(text);
    queries.push({ text, params });
    const failure = options.failWhen && options.failWhen.match.test(text) ? options.failWhen : null;
    const run = () =>
      failure ? Promise.reject(failure.error) : Promise.resolve(options.rows ?? []);
    return { then: (ok: never, ko: never) => run().then(ok, ko), values: run };
  };

  const client = {
    options: { parsers: {}, serializers: {} },
    unsafe,
    begin: async <T>(fn: (tx: { unsafe: typeof unsafe }) => Promise<T>): Promise<T> => {
      if (options.beginError) throw options.beginError;
      log.push("BEGIN");
      try {
        const result = await fn({ unsafe });
        log.push("COMMIT");
        return result;
      } catch (error) {
        log.push("ROLLBACK");
        throw error;
      }
    },
  };

  return { log, queries, database: { db: drizzle(client as never, { schema }) } };
}
