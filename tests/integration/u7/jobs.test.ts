import { createHmac, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  createAuthUser,
  expectDbError,
  liveSession,
  SQLSTATE,
  type Sql,
} from "../support/db";

// U7 scheduled jobs (NFR14.8, NFR3.32, NFR12.3, NFR9.33, NFR10.17): each one, called directly as
// pg_cron does, removes what it must, respects its limit, is idempotent and writes one row in
// private.job_run_log.

let admin: Sql;
let app: Sql;

beforeAll(() => {
  admin = adminSql();
  app = appServerSql();
});

interface RunLog {
  removed: number;
  pending: number;
  ok: boolean;
}

async function lastRun(job: string): Promise<RunLog> {
  const [row] = await admin<RunLog[]>`
    select removed, pending, ok from private.job_run_log where job = ${job} order by id desc limit 1`;
  return row!;
}

async function exists(sql: Sql, table: string, column: string, value: string): Promise<boolean> {
  const rows = await sql.unsafe(`select 1 from ${table} where ${column} = $1`, [value]);
  return rows.length > 0;
}

describe("revoke_idle_sessions (BR21.12, NFR14.8)", () => {
  it("revokes sessions without renewal for 30 days and keeps the others", async () => {
    const person = await createAuthUser("u7job");
    const idle = await liveSession(person);
    const fresh = await liveSession(person);
    await admin`update auth.sessions
                set created_at = now() - interval '40 days', updated_at = now() - interval '31 days',
                    refreshed_at = (now() - interval '31 days') at time zone 'UTC'
                where id = ${idle.sessionId}`;

    await admin`select private.revoke_idle_sessions()`;

    expect(await exists(admin, "auth.sessions", "id", idle.sessionId)).toBe(false);
    expect(await exists(admin, "auth.sessions", "id", fresh.sessionId)).toBe(true);
    const run = await lastRun("revoke_idle_sessions");
    expect(run.ok).toBe(true);
    expect(run.removed).toBeGreaterThanOrEqual(1);
  });

  it("uses the latest renewal: a session refreshed yesterday stays", async () => {
    const person = await createAuthUser("u7job");
    const renewed = await liveSession(person);
    await admin`update auth.sessions
                set created_at = now() - interval '60 days', updated_at = now() - interval '60 days',
                    refreshed_at = (now() - interval '1 day') at time zone 'UTC'
                where id = ${renewed.sessionId}`;
    await admin`select private.revoke_idle_sessions()`;
    expect(await exists(admin, "auth.sessions", "id", renewed.sessionId)).toBe(true);
  });

  it("is idempotent: a second run removes nothing more", async () => {
    await admin`select private.revoke_idle_sessions()`;
    await admin`select private.revoke_idle_sessions()`;
    expect(await lastRun("revoke_idle_sessions")).toEqual({ removed: 0, pending: 0, ok: true });
  });
});

describe("cleanup_unactivated_users (BR21.24, NFR3.32)", () => {
  it("removes at most 500 people without a profile after 7 days, then the rest on the next run", async () => {
    const oldIds = Array.from({ length: 501 }, () => randomUUID());
    await admin`insert into auth.users (id, aud, role, email, created_at, updated_at)
                select id, 'authenticated', 'authenticated', 'u7old-' || id || '@teste.local',
                       now() - interval '8 days', now() - interval '8 days'
                from unnest(${oldIds}::uuid[]) as id`;
    const activated = await createAuthUser("u7job-active");
    await admin`update auth.users set created_at = now() - interval '30 days' where id = ${activated.id}`;
    await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
                values (${activated.id}, 'Pessoa', ${activated.email}, now())`;
    const recent = await createAuthUser("u7job-recent");

    await admin`select private.cleanup_unactivated_users()`;
    expect(await lastRun("cleanup_unactivated_users")).toEqual({
      removed: 500,
      pending: 1,
      ok: true,
    });

    await admin`select private.cleanup_unactivated_users()`;
    expect(await lastRun("cleanup_unactivated_users")).toEqual({
      removed: 1,
      pending: 0,
      ok: true,
    });
    const [left] =
      await admin`select count(*)::int as n from auth.users where id = any(${oldIds}::uuid[])`;
    expect(left?.n).toBe(0);
    expect(await exists(admin, "auth.users", "id", activated.id)).toBe(true);
    expect(await exists(admin, "auth.users", "id", recent.id)).toBe(true);

    await admin`select private.cleanup_unactivated_users()`;
    expect(await lastRun("cleanup_unactivated_users")).toEqual({
      removed: 0,
      pending: 0,
      ok: true,
    });
  });
});

describe("purge_deletion_log (NFR12.3)", () => {
  it("removes the entries older than 35 days only", async () => {
    const old = randomUUID();
    const recent = randomUUID();
    await admin`insert into app.account_deletion_log (person_id, deleted_at)
                values (${old}, now() - interval '36 days'), (${recent}, now() - interval '34 days')`;
    await admin`select private.purge_deletion_log()`;
    expect(await exists(admin, "app.account_deletion_log", "person_id", old)).toBe(false);
    expect(await exists(admin, "app.account_deletion_log", "person_id", recent)).toBe(true);
    expect((await lastRun("purge_deletion_log")).ok).toBe(true);
    await admin`select private.purge_deletion_log()`;
    expect(await lastRun("purge_deletion_log")).toEqual({ removed: 0, pending: 0, ok: true });
  });
});

describe("purge_recovery_link_use (NFR9.33)", () => {
  it("removes the markers older than 2 days only", async () => {
    const hash = (v: string) => createHmac("sha256", "t").update(v).digest("hex");
    const old = hash(randomUUID());
    const recent = hash(randomUUID());
    await admin`insert into app.recovery_link_use (token_hash_hmac, used_at)
                values (${old}, now() - interval '3 days'), (${recent}, now() - interval '1 hour')`;
    await admin`select private.purge_recovery_link_use()`;
    expect(await exists(admin, "app.recovery_link_use", "token_hash_hmac", old)).toBe(false);
    expect(await exists(admin, "app.recovery_link_use", "token_hash_hmac", recent)).toBe(true);
    const run = await lastRun("purge_recovery_link_use");
    expect(run.ok).toBe(true);
    expect(run.removed).toBeGreaterThanOrEqual(1);
  });
});

describe("scheduling and access", () => {
  // record_daily_metrics comes from 20261213120000_admin_insights.sql (intent 261213, FR4.1).
  it("schedules every job in UTC at the designed times", async () => {
    const rows = await admin<{ jobname: string; schedule: string }[]>`
      select jobname, schedule from cron.job order by jobname`;
    expect(rows).toEqual([
      { jobname: "cleanup_unactivated_users", schedule: "30 6 * * *" },
      { jobname: "purge_deletion_log", schedule: "45 6 * * *" },
      { jobname: "purge_recovery_link_use", schedule: "0 7 * * *" },
      { jobname: "record_daily_metrics", schedule: "0 6 * * *" },
      { jobname: "revoke_idle_sessions", schedule: "15 6 * * *" },
    ]);
  });

  it("refuses the jobs to app_server and to authenticated", async () => {
    await expectDbError(
      app`select private.cleanup_unactivated_users()`,
      SQLSTATE.insufficientPrivilege,
    );
    const person = await createAuthUser("u7job");
    await expectDbError(
      asPerson(app, person.id, (tx) => tx`select private.revoke_idle_sessions()`),
      SQLSTATE.insufficientPrivilege,
    );
  });
});
