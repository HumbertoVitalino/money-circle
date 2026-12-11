import { type SQL, sql } from "drizzle-orm";

/** EXPLAIN of a query with its parameters inlined (test-only, trusted values). */
export function explainOf(query: { sql: string; params: unknown[] }): SQL {
  const text = query.sql.replace(/\$(\d+)/g, (_, index: string) => {
    const value = query.params[Number(index) - 1];
    return typeof value === "number" ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
  });
  return sql.raw(`explain (format json) ${text}`);
}
