import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect } from "vitest";
import type { NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import { currentVersions } from "@/account/legal/catalog";

// Connections used by the integration tests against the local Supabase.
// - admin: the migration owner (`postgres`), only for arranging data and reading the catalog.
// - appServer: the application login role (`app_server`), exactly as the app connects.

export type Sql = postgres.Sql;
export type TxSql = postgres.TransactionSql;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; run \`npm run db:start\``);
  return value;
}

const opened: Sql[] = [];

function open(url: string): Sql {
  const sql = postgres(url, { max: 4, prepare: false, onnotice: () => {} });
  opened.push(sql);
  return sql;
}

afterAll(async () => {
  await Promise.all(opened.splice(0).map((sql) => sql.end({ timeout: 5 })));
});

export function adminSql(): Sql {
  return open(required("LOCAL_DB_ADMIN_URL"));
}

export function appServerSql(): Sql {
  return open(required("DATABASE_URL"));
}

/** Runs `fn` in one transaction as app_server with the person's identity applied (path 1). */
export function asPerson<T>(sql: Sql, personId: string, fn: (tx: TxSql) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    const claims = JSON.stringify({ sub: personId, role: "authenticated" });
    await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

/** U7: the person and the session of an access token, as withPersonTransaction receives them. */
export interface LiveSession {
  personId: string;
  sessionId: string;
}

/**
 * U7 (NFR14.15): writes a row in auth.sessions for the test person, as the database owner, and
 * returns `{ personId, sessionId }`. Deleting the row simulates "Sair", a password change or the
 * account deletion.
 */
export async function liveSession(person: { id: string } | string): Promise<LiveSession> {
  const personId = typeof person === "string" ? person : person.id;
  const sessionId = randomUUID();
  const admin = sessionAdmin();
  await admin`insert into auth.sessions (id, user_id, created_at, updated_at, aal)
              values (${sessionId}, ${personId}, now(), now(), 'aal1')`;
  return { personId, sessionId };
}

/** U7: removes a session row, like "Sair" on that device. */
export async function endSession(session: LiveSession): Promise<void> {
  await sessionAdmin()`delete from auth.sessions where id = ${session.sessionId}`;
}

let sessionAdminSql: Sql | undefined;
function sessionAdmin(): Sql {
  sessionAdminSql ??= open(required("LOCAL_DB_ADMIN_URL"));
  return sessionAdminSql;
}
afterAll(() => {
  sessionAdminSql = undefined;
});

/**
 * U7: runs `fn` in one transaction as app_server, opened exactly as withPersonTransaction does,
 * with the live-session check in the same command (security-design §1).
 */
export function asLivePerson<T>(
  sql: Sql,
  session: LiveSession,
  fn: (tx: TxSql) => Promise<T>,
): Promise<T> {
  return sql.begin(async (tx) => {
    const claims = JSON.stringify({
      sub: session.personId,
      role: "authenticated",
      session_id: session.sessionId,
    });
    await tx`select set_config('role', 'authenticated', true),
                    set_config('request.jwt.claims', ${claims}, true),
                    private.assert_live_session(${session.sessionId}::uuid, ${session.personId}::uuid)`;
    return fn(tx);
  }) as Promise<T>;
}

/** Runs `fn` as `authenticated` but without any identity (no claims). */
export function asAnonymousAuthenticated<T>(sql: Sql, fn: (tx: TxSql) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`select set_config('role', 'authenticated', true)`;
    return fn(tx);
  }) as Promise<T>;
}

/**
 * A confirmed test user. U7 (NFR14.15): it also carries one live device session, so it can be
 * passed as the `PersonSession` of withPersonTransaction and of the use cases.
 */
export interface TestPerson extends LiveSession {
  id: string;
  email: string;
  password: string;
}

/** U7 (BR21.3): the acceptance of the current versions that an activation requires. */
export function testAcceptance(
  channel: NewPolicyAcceptance["channel"] = "signup-form",
  acceptedAt = new Date(),
): NewPolicyAcceptance {
  return { ...currentVersions(acceptedAt), acceptedAt, channel };
}

export function uniqueEmail(prefix = "a"): string {
  return `${prefix}-${randomUUID()}@teste.local`;
}

/** Creates a real, already confirmed user in the local Supabase Auth (admin API, local only). */
export async function createAuthUser(
  prefix = "a",
  displayName = "Pessoa Teste",
): Promise<TestPerson> {
  const email = uniqueEmail(prefix);
  const password = `Senha${randomUUID().slice(0, 8)}1`;
  const response = await fetch(`${required("SUPABASE_URL")}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: required("LOCAL_SECRET_KEY"),
      authorization: `Bearer ${required("LOCAL_SECRET_KEY")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    }),
  });
  if (!response.ok) {
    throw new Error(`admin createUser failed: HTTP ${response.status} ${await response.text()}`);
  }
  const body = (await response.json()) as { id: string };
  const session = await liveSession(body.id);
  return { id: body.id, email, password, ...session };
}

/** Expects a database error with the given SQLSTATE code. */
export async function expectDbError(promise: Promise<unknown>, code: string): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught, `expected SQLSTATE ${code}`).toBeDefined();
  expect((caught as { code?: string }).code).toBe(code);
}

export const SQLSTATE = {
  insufficientPrivilege: "42501",
  foreignKeyViolation: "23503",
  uniqueViolation: "23505",
  checkViolation: "23514",
} as const;

export interface PersonalSpace {
  organizerId: string;
  membershipId: string;
  expenseCategoryId: string;
  incomeCategoryId: string;
  transactionId: string;
}

/**
 * Arranges the personal space of a person exactly as the activation does: with her own
 * identity, under RLS (profile, organizer, owner membership, one category of each kind and one
 * transaction).
 */
export async function arrangePersonalSpace(sql: Sql, person: TestPerson): Promise<PersonalSpace> {
  const space: PersonalSpace = {
    organizerId: randomUUID(),
    membershipId: randomUUID(),
    expenseCategoryId: randomUUID(),
    incomeCategoryId: randomUUID(),
    transactionId: randomUUID(),
  };
  await asPerson(sql, person.id, async (tx) => {
    await tx`insert into app.user_profile (person_id, display_name, email, activated_at)
             values (${person.id}, 'Pessoa Teste', ${person.email}, now())`;
    await tx`insert into app.organizer (id, name, kind, personal_owner_id)
             values (${space.organizerId}, 'Pessoal', 'personal', ${person.id})`;
    await tx`insert into app.membership (id, organizer_id, person_id, role, status)
             values (${space.membershipId}, ${space.organizerId}, ${person.id}, 'owner', 'active')`;
    await tx`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
             values (${space.expenseCategoryId}, ${space.organizerId}, 'Alimentação', 'expense', true, 0),
                    (${space.incomeCategoryId}, ${space.organizerId}, 'Salário', 'income', true, 10)`;
    await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id, occurred_on,
                                          author_membership_id, idempotency_key)
             values (${space.transactionId}, ${space.organizerId}, 'expense', 5000, ${space.expenseCategoryId},
                     current_date, ${space.membershipId}, ${randomUUID()})`;
  });
  return space;
}
