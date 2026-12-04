import { createHmac, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asLivePerson,
  asPerson,
  createAuthUser,
  endSession,
  expectDbError,
  liveSession,
  SQLSTATE,
  type Sql,
} from "../support/db";

// U7 restricted functions (security-design §1, §5, §6, §7; plan adjustments 3 and 5).

const SESSION_REVOKED = "P0401";
let admin: Sql;
let app: Sql;

beforeAll(() => {
  admin = adminSql();
  app = appServerSql();
});

function hashOf(value: string): string {
  return createHmac("sha256", "test-secret").update(value).digest("hex");
}

describe("private.assert_live_session (NFR14.15)", () => {
  it("accepts a live session of the person", async () => {
    const person = await createAuthUser("u7fn");
    const session = await liveSession(person);
    const [row] = await asLivePerson(app, session, (tx) => tx`select auth.uid() as uid`);
    expect(row?.uid).toBe(person.id);
  });

  it("refuses a deleted session", async () => {
    const person = await createAuthUser("u7fn");
    const session = await liveSession(person);
    await endSession(session);
    await expectDbError(
      asLivePerson(app, session, async () => undefined),
      SESSION_REVOKED,
    );
  });

  it("refuses a session past its not_after", async () => {
    const person = await createAuthUser("u7fn");
    const session = await liveSession(person);
    await admin`update auth.sessions set not_after = now() - interval '1 minute' where id = ${session.sessionId}`;
    await expectDbError(
      asLivePerson(app, session, async () => undefined),
      SESSION_REVOKED,
    );
  });

  it("refuses the session of another person", async () => {
    const ana = await createAuthUser("u7fn");
    const beto = await createAuthUser("u7fn");
    const betoSession = await liveSession(beto);
    await expectDbError(
      asLivePerson(
        app,
        { personId: ana.id, sessionId: betoSession.sessionId },
        async () => undefined,
      ),
      SESSION_REVOKED,
    );
  });

  it("checks EXECUTE as app_server before set_config('role') takes effect (adjustment 5)", async () => {
    const person = await createAuthUser("u7fn");
    const session = await liveSession(person);
    // The opening command passes although `authenticated` has no EXECUTE on the function ...
    await expect(asLivePerson(app, session, async () => "opened")).resolves.toBe("opened");
    // ... which a later command, already as `authenticated`, proves.
    await expectDbError(
      asLivePerson(
        app,
        session,
        (tx) =>
          tx`select private.assert_live_session(${session.sessionId}::uuid, ${person.id}::uuid)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("app.delete_my_unactivated_account (BR21.24, NFR3.32)", () => {
  it("removes the caller from auth.users while she has no profile", async () => {
    const person = await createAuthUser("u7fn");
    const session = await liveSession(person);
    const [row] = await asLivePerson(
      app,
      session,
      (tx) => tx<{ removed: boolean }[]>`select app.delete_my_unactivated_account() as removed`,
    );
    expect(row?.removed).toBe(true);
    const [left] = await admin`select count(*)::int as n from auth.users where id = ${person.id}`;
    expect(left?.n).toBe(0);
  });

  it("refuses when the caller already has a profile", async () => {
    const person = await createAuthUser("u7fn");
    await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
                values (${person.id}, 'Pessoa', ${person.email}, now())`;
    await expectDbError(
      asPerson(app, person.id, (tx) => tx`select app.delete_my_unactivated_account()`),
      SQLSTATE.insufficientPrivilege,
    );
    const [left] = await admin`select count(*)::int as n from auth.users where id = ${person.id}`;
    expect(left?.n).toBe(1);
  });
});

describe("recovery link marker (BR21.10, adjustment 3)", () => {
  it("is written and read by app_server only", async () => {
    const hash = hashOf(randomUUID());
    const [before] = await app`select app.recovery_link_was_used(${hash}) as used`;
    expect(before?.used).toBe(false);
    await app`select app.mark_recovery_link_used(${hash})`;
    await app`select app.mark_recovery_link_used(${hash})`;
    const [after] = await app`select app.recovery_link_was_used(${hash}) as used`;
    expect(after?.used).toBe(true);
  });

  it("refuses a value that is not a 64-character HMAC", async () => {
    await expectDbError(app`select app.mark_recovery_link_used('not-a-hash')`, "22023");
  });

  it("is not executable by authenticated", async () => {
    const person = await createAuthUser("u7fn");
    await expectDbError(
      asPerson(app, person.id, (tx) => tx`select app.recovery_link_was_used(${hashOf("x")})`),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(app, person.id, (tx) => tx`select app.mark_recovery_link_used(${hashOf("x")})`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("leaves app_server without any other function of the app schema", async () => {
    const rows = await admin<{ name: string }[]>`
      select p.oid::regprocedure::text as name
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'app' and has_function_privilege('app_server', p.oid, 'EXECUTE')
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "app.mark_recovery_link_used(text)",
      "app.recovery_link_was_used(text)",
    ]);
  });
});

describe("catalog check (security-design §6)", () => {
  it("finds app.user_profile as the only product table referencing auth.users", async () => {
    const rows = await admin<
      { name: string }[]
    >`select r as name from private.auth_users_references() r`;
    expect(rows.map((r) => r.name)).toEqual(["app.user_profile"]);
  });

  it("is not callable by the application roles", async () => {
    await expectDbError(
      app`select private.auth_users_references()`,
      SQLSTATE.insufficientPrivilege,
    );
  });
});
