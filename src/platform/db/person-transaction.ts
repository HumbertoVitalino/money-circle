// Path 1 to the database, with the person (security-design §3): every domain use case runs
// inside withPersonTransaction. It opens a transaction on the pooler as app_server, assumes
// `authenticated` and applies the person's identity only inside that transaction:
//
//   BEGIN
//   SELECT set_config('role','authenticated',true), set_config('request.jwt.claims',…,true)
//   work(tx)
//   COMMIT  (ROLLBACK on any failure)
//
// The third argument `true` makes both settings local to the transaction, so the connection
// returns clean to the pooler (NFR4.5). Without claims, auth.uid() is null and RLS lets no row
// through.
import { sql, type ExtractTablesWithRelations } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import { getDatabase, type DatabaseHandle } from "./client";
import { MissingIdentityError, toDataAccessError } from "./errors";
import type * as schema from "./schema";

export type PersonTx = PgTransaction<
  PostgresJsQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PersonTransactionOptions {
  /** Injected in tests; defaults to the process-wide pool. */
  database?: Pick<DatabaseHandle, "db">;
}

export async function withPersonTransaction<T>(
  personId: string,
  work: (tx: PersonTx) => Promise<T>,
  options: PersonTransactionOptions = {},
): Promise<T> {
  // No identity, no transaction (NFR4.5).
  if (typeof personId !== "string" || !UUID.test(personId)) {
    throw new MissingIdentityError();
  }
  const { db } = options.database ?? getDatabase();
  const claims = JSON.stringify({ sub: personId, role: "authenticated" });
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true)`,
      );
      return work(tx);
    });
  } catch (error) {
    throw toDataAccessError(error);
  }
}
