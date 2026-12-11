import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
  type Sql,
  type TestPerson,
} from "../support/db";

// U7 Row Level Security (NFR3.30, security-design §3, §5, §6): policy_acceptance is read and
// appended only by the person herself; account_deletion_log, recovery_link_use and
// private.job_run_log are out of reach of `authenticated`.

let admin: Sql;
let app: Sql;
let ana: TestPerson;
let beto: TestPerson;

async function withProfile(prefix: string): Promise<TestPerson> {
  const person = await createAuthUser(prefix);
  await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
              values (${person.id}, 'Pessoa', ${person.email}, now())`;
  return person;
}

beforeAll(async () => {
  admin = adminSql();
  app = appServerSql();
  ana = await withProfile("u7rls-a");
  beto = await withProfile("u7rls-b");
  await admin`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
              values (${beto.id}, '2026-12-v1', '2026-12-v1', now(), 'before-you-start')`;
});

describe("policy_acceptance (NFR3.30)", () => {
  it("lets the person append and read her own acceptance", async () => {
    const rows = await asPerson(app, ana.id, async (tx) => {
      await tx`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
               values (${ana.id}, '2026-12-v1', '2026-12-v1', now(), 'signup-form')`;
      return tx<{ personId: string }[]>`select person_id as "personId" from app.policy_acceptance`;
    });
    expect(rows).toEqual([{ personId: ana.id }]);
  });

  it("never shows another person's acceptance", async () => {
    const rows = await asPerson(
      app,
      ana.id,
      (tx) => tx`select 1 from app.policy_acceptance where person_id = ${beto.id}`,
    );
    expect(rows).toHaveLength(0);
  });

  it("refuses an acceptance written for another person", async () => {
    await expectDbError(
      asPerson(
        app,
        ana.id,
        (
          tx,
        ) => tx`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
                   values (${beto.id}, '2026-12-v2', '2026-12-v1', now(), 'before-you-start')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("never lets the person change an acceptance", async () => {
    await expectDbError(
      asPerson(app, ana.id, (tx) => tx`update app.policy_acceptance set channel = 'signup-form'`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("never lets the person delete an acceptance", async () => {
    await expectDbError(
      asPerson(app, ana.id, (tx) => tx`delete from app.policy_acceptance`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("shows nothing without an identity", async () => {
    const rows = await asAnonymousAuthenticated(
      app,
      (tx) => tx`select 1 from app.policy_acceptance`,
    );
    expect(rows).toHaveLength(0);
  });

  it("keeps one acceptance per person and versions", async () => {
    await expectDbError(
      admin`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
            values (${beto.id}, '2026-12-v1', '2026-12-v1', now(), 'signup-form')`,
      SQLSTATE.uniqueViolation,
    );
  });
});

describe("tables without access for authenticated (NFR3.30)", () => {
  for (const table of [
    "app.account_deletion_log",
    "app.recovery_link_use",
    "private.job_run_log",
  ]) {
    it(`refuses reading ${table}`, async () => {
      await expectDbError(
        asPerson(app, ana.id, (tx) => tx.unsafe(`select 1 from ${table}`)),
        SQLSTATE.insufficientPrivilege,
      );
    });
  }

  it("refuses writing the deletion log and the link marker", async () => {
    await expectDbError(
      asPerson(
        app,
        ana.id,
        (tx) => tx`insert into app.account_deletion_log (person_id) values (${ana.id})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        app,
        ana.id,
        (tx) => tx`insert into app.recovery_link_use (token_hash_hmac) values (${"a".repeat(64)})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("forces Row Level Security on the four U7 tables", async () => {
    const rows = await admin<{ name: string; enabled: boolean; forced: boolean }[]>`
      select c.oid::regclass::text as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
      from pg_class c
      where c.oid in ('app.policy_acceptance'::regclass, 'app.account_deletion_log'::regclass,
                      'app.recovery_link_use'::regclass, 'private.job_run_log'::regclass)
      order by 1`;
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row).toMatchObject({ enabled: true, forced: true });
  });
});
