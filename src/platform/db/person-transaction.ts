// Path 1 to the database, with the person (security-design §3): every domain use case runs
// inside withPersonTransaction. It opens a transaction on the pooler as app_server, assumes
// `authenticated` and applies the person's identity only inside that transaction. U7 (NFR14.15)
// checks, in the very same command, that the device session of the access token still exists:
//
//   BEGIN
//   SELECT set_config('role','authenticated',true),
//          set_config('request.jwt.claims',{sub, role, session_id},true),
//          private.assert_live_session(sessionId, personId)   -- SESSION_REVOKED → ROLLBACK
//   work(tx)
//   COMMIT  (ROLLBACK on any failure)
//
// The third argument `true` makes both settings local to the transaction, so the connection
// returns clean to the pooler (NFR4.5). Without claims, auth.uid() is null and RLS lets no row
// through. The check adds no round trip (NFR10.16).
import { sql, type ExtractTablesWithRelations } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import type { PersonSession } from "@/platform/auth/identity";
import { getDatabase, type DatabaseHandle } from "./client";
import {
  MissingIdentityError,
  SESSION_REVOKED_SQLSTATE,
  SessionRevokedError,
  sqlStateOf,
  toDataAccessError,
} from "./errors";
import type * as schema from "./schema";

export type PersonTx = PgTransaction<
  PostgresJsQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

export type { PersonSession };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PersonTransactionOptions {
  /** Injected in tests; defaults to the process-wide pool. */
  database?: Pick<DatabaseHandle, "db">;
}

function isValidSession(session: unknown): session is PersonSession {
  if (typeof session !== "object" || session === null) return false;
  const { personId, sessionId } = session as Partial<PersonSession>;
  return (
    typeof personId === "string" &&
    UUID.test(personId) &&
    typeof sessionId === "string" &&
    UUID.test(sessionId)
  );
}

export async function withPersonTransaction<T>(
  session: PersonSession,
  work: (tx: PersonTx) => Promise<T>,
  options: PersonTransactionOptions = {},
): Promise<T> {
  // No identity or no session, no transaction (NFR4.5, NFR14.15).
  if (!isValidSession(session)) throw new MissingIdentityError();
  const { personId, sessionId } = session;
  const { db } = options.database ?? getDatabase();
  const claims = JSON.stringify({ sub: personId, role: "authenticated", session_id: sessionId });
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true), private.assert_live_session(${sessionId}::uuid, ${personId}::uuid)`,
      );
      return work(tx);
    });
  } catch (error) {
    if (sqlStateOf(error) === SESSION_REVOKED_SQLSTATE) throw new SessionRevokedError();
    throw toDataAccessError(error);
  }
}
