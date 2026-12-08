import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
} from "../support/db";
import { deferWelcomeAs } from "../support/balance";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U4 (BR2.3; NFR2.22): "Fazer depois" is written once, by app.defer_my_welcome,
// and never goes back to empty; the person has no UPDATE on the column.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let rafa: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "ana", "Ana");
  rafa = await arrangeNamedPerson(appServer, admin, "rafa", "Rafa");
});

async function markOf(personId: string): Promise<string | null> {
  const [row] = await admin<{ at: string | null }[]>`
    select welcome_deferred_at::text as at from app.user_profile where person_id = ${personId}`;
  return row!.at;
}

describe("app.defer_my_welcome (BR2.3)", () => {
  it("writes the mark of the caller only", async () => {
    expect(await markOf(ana.id)).toBeNull();
    const at = await deferWelcomeAs(appServer, ana.id);
    expect(await markOf(ana.id)).toBe(at);
    expect(await markOf(rafa.id)).toBeNull();
  });

  it("touching it again keeps the first moment", async () => {
    const first = await markOf(ana.id);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await deferWelcomeAs(appServer, ana.id)).toBe(first);
  });

  it("without a session it is refused with 42501", async () => {
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select app.defer_my_welcome()`),
      "42501",
    );
  });
});

describe("the column (NFR2.22)", () => {
  it("authenticated has no UPDATE on welcome_deferred_at", async () => {
    const [row] = await admin<{ allowed: boolean }[]>`
      select has_column_privilege('authenticated', 'app.user_profile', 'welcome_deferred_at',
                                  'UPDATE') as allowed`;
    expect(row!.allowed).toBe(false);
  });

  it("a direct UPDATE by the person herself gets 42501", async () => {
    await expectDbError(
      asPerson(
        appServer,
        rafa.id,
        (tx) => tx`update app.user_profile set welcome_deferred_at = now()
                   where person_id = ${rafa.id}`,
      ),
      "42501",
    );
  });

  it("the trigger refuses clearing or changing a written mark even for postgres", async () => {
    await expectDbError(
      admin`update app.user_profile set welcome_deferred_at = null where person_id = ${ana.id}`,
      "42501",
    );
    await expectDbError(
      admin`update app.user_profile set welcome_deferred_at = now() + interval '1 day'
            where person_id = ${ana.id}`,
      "42501",
    );
  });
});
