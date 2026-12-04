import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asLivePerson,
  createAuthUser,
  type LiveSession,
  type Sql,
  type TestPerson,
} from "../support/db";

// U7, the first test of the unit (plan Step 4, adjustment 2; security-design §6): the migration
// owner can lock and delete the person's row in auth.users inside the person's own transaction,
// taking along auth.identities, auth.sessions and auth.refresh_tokens by cascade, and an error
// after the removal undoes everything. If this were not feasible, BR21.17 would go back to the
// Functional Design.

let admin: Sql;
let app: Sql;

beforeAll(() => {
  admin = adminSql();
  app = appServerSql();
});

/** A person with only her profile and one acceptance (no organizer references her profile). */
async function arrangeProfileOnly(): Promise<{ person: TestPerson; session: LiveSession }> {
  const person = await createAuthUser("u7f");
  await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
              values (${person.id}, 'Pessoa Teste', ${person.email}, now())`;
  await admin`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
              values (${person.id}, '2026-12-v1', '2026-12-v1', now(), 'signup-form')`;
  // createAuthUser already opened one device session for her (support/db.ts).
  const session: LiveSession = { personId: person.personId, sessionId: person.sessionId };
  await admin`insert into auth.refresh_tokens (token, user_id, revoked, created_at, updated_at, session_id)
              values (${randomUUID()}, ${person.id}, false, now(), now(), ${session.sessionId})`;
  return { person, session };
}

async function authRows(personId: string) {
  const [row] = await admin<
    { users: number; identities: number; sessions: number; refreshTokens: number }[]
  >`select (select count(*)::int from auth.users where id = ${personId}) as users,
           (select count(*)::int from auth.identities where user_id = ${personId}) as identities,
           (select count(*)::int from auth.sessions where user_id = ${personId}) as sessions,
           (select count(*)::int from auth.refresh_tokens where user_id = ${personId}) as "refreshTokens"`;
  return row!;
}

describe("account deletion feasibility (BR21.17, NFR3.31)", () => {
  it("starts with the provider rows that the deletion must take along", async () => {
    const { person } = await arrangeProfileOnly();
    expect(await authRows(person.id)).toEqual({
      users: 1,
      identities: 1,
      sessions: 1,
      refreshTokens: 1,
    });
  });

  it("locks and deletes the person in auth.users with identities, sessions and refresh tokens", async () => {
    const { person, session } = await arrangeProfileOnly();

    await asLivePerson(app, session, async (tx) => {
      const [lock] = await tx<{ locked: boolean }[]>`select app.lock_my_account() as locked`;
      expect(lock?.locked).toBe(true);
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_account()`;
    });

    expect(await authRows(person.id)).toEqual({
      users: 0,
      identities: 0,
      sessions: 0,
      refreshTokens: 0,
    });
    const [left] = await admin<{ profiles: number; acceptances: number; logged: number }[]>`
      select (select count(*)::int from app.user_profile where person_id = ${person.id}) as profiles,
             (select count(*)::int from app.policy_acceptance where person_id = ${person.id}) as acceptances,
             (select count(*)::int from app.account_deletion_log where person_id = ${person.id}) as logged`;
    expect(left).toEqual({ profiles: 0, acceptances: 0, logged: 1 });
  });

  it("undoes everything when an error happens after the removal", async () => {
    const { person, session } = await arrangeProfileOnly();

    await expect(
      asLivePerson(app, session, async (tx) => {
        await tx`select app.lock_my_account()`;
        await tx`select set_config('app.account_deleting', 'on', true)`;
        await tx`select app.delete_my_account()`;
        await tx`select 1 / 0`;
      }),
    ).rejects.toMatchObject({ code: "22012" });

    expect(await authRows(person.id)).toEqual({
      users: 1,
      identities: 1,
      sessions: 1,
      refreshTokens: 1,
    });
    const [left] = await admin<{ profiles: number; logged: number }[]>`
      select (select count(*)::int from app.user_profile where person_id = ${person.id}) as profiles,
             (select count(*)::int from app.account_deletion_log where person_id = ${person.id}) as logged`;
    expect(left).toEqual({ profiles: 1, logged: 0 });
  });

  it("answers false on the lock once the person no longer exists (BR21.18)", async () => {
    const { person, session } = await arrangeProfileOnly();
    await asLivePerson(app, session, async (tx) => {
      await tx`select app.lock_my_account()`;
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_account()`;
    });
    // The session went with the person: a new transaction of that session is refused first.
    await expect(asLivePerson(app, session, async () => undefined)).rejects.toMatchObject({
      code: "P0401",
    });
    // A transaction of another live session of nobody: the lock answers false.
    const ghost = { personId: person.id, sessionId: randomUUID() };
    const locked = await app.begin(async (tx) => {
      const claims = JSON.stringify({ sub: ghost.personId, role: "authenticated" });
      await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true)`;
      const [row] = await tx<{ locked: boolean }[]>`select app.lock_my_account() as locked`;
      return row?.locked;
    });
    expect(locked).toBe(false);
  });

  it("refuses to delete before AccountDeleted marked the transaction", async () => {
    const { person, session } = await arrangeProfileOnly();
    await expect(
      asLivePerson(app, session, async (tx) => {
        await tx`select app.lock_my_account()`;
        await tx`select app.delete_my_account()`;
      }),
    ).rejects.toMatchObject({ code: "42501" });
    expect((await authRows(person.id)).users).toBe(1);
  });
});
