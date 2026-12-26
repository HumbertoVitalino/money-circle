// The only place that creates the Postgres connection pool. ESLint forbids importing this
// module anywhere except person-transaction.ts and server-call.ts (security-design §3).
//
// DATABASE_URL points to the Supabase pooler in transaction mode as `app_server` (NFR10.2).
// The pool holds 1 connection per function instance and never prepares statements, which the
// pooler in transaction mode does not support.
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { ServerConfigurationError } from "./errors";
import * as schema from "./schema";

export type AppDatabase = PostgresJsDatabase<typeof schema>;

export interface DatabaseHandle {
  client: postgres.Sql;
  db: AppDatabase;
}

let handle: DatabaseHandle | undefined;

export function createDatabase(url: string): DatabaseHandle {
  const client = postgres(url, {
    max: 1,
    prepare: false,
    // Supavisor before 2.10 hangs on pipelined queries in transaction mode.
    max_pipeline: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
    connection: { application_name: "money-circle" },
  });
  return { client, db: drizzle(client, { schema }) };
}

/** The process-wide pool (one per function instance; no other state is kept, NFR10.1). */
export function getDatabase(): DatabaseHandle {
  if (!handle) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new ServerConfigurationError("DATABASE_URL");
    handle = createDatabase(url);
  }
  return handle;
}

/** Closes the pool (tests and scripts only). */
export async function closeDatabase(): Promise<void> {
  const current = handle;
  handle = undefined;
  if (current) await current.client.end({ timeout: 5 });
}
