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
} from "../support/db";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261220 (FR1.2, FR5.4, FR5.6, NFR2): the usage choice and the dismissal of the card are
// written only by app.set_my_usage_mode and app.dismiss_my_first_steps, only in the caller's own
// profile, and no client role may update the columns.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "ana", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "beto", "Beto");
});

async function marksOf(personId: string) {
  const [row] = await admin<{ mode: string | null; dismissed: string | null }[]>`
    select usage_mode as mode, first_steps_dismissed_at::text as dismissed
    from app.user_profile where person_id = ${personId}`;
  return row!;
}

function setModeAs(sql: Sql, personId: string, mode: string | null): Promise<string> {
  return asPerson(sql, personId, async (tx) => {
    const [row] = await tx<{ mode: string }[]>`select app.set_my_usage_mode(${mode}) as mode`;
    return row!.mode;
  });
}

function dismissAs(sql: Sql, personId: string): Promise<string> {
  return asPerson(sql, personId, async (tx) => {
    const [row] = await tx<{ at: string }[]>`select app.dismiss_my_first_steps()::text as at`;
    return row!.at;
  });
}

describe("app.set_my_usage_mode (FR1.2, FR5.6)", () => {
  it("writes the choice of the caller only, and lets her change it", async () => {
    expect(await setModeAs(appServer, ana.id, "solo")).toBe("solo");
    expect(await setModeAs(appServer, ana.id, "shared")).toBe("shared");
    expect(await marksOf(ana.id)).toEqual({ mode: "shared", dismissed: null });
    expect(await marksOf(beto.id)).toEqual({ mode: null, dismissed: null });
  });

  it("refuses an unknown mode, no session and a person without a profile", async () => {
    await expectDbError(setModeAs(appServer, beto.id, "couple"), "22023");
    await expectDbError(setModeAs(appServer, beto.id, null), "22023");
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select app.set_my_usage_mode('solo')`),
      SQLSTATE.insufficientPrivilege,
    );
    const stranger = await createAuthUser("sem-perfil", "Sem Perfil");
    await expectDbError(setModeAs(appServer, stranger.id, "solo"), SQLSTATE.insufficientPrivilege);
    expect((await marksOf(beto.id)).mode).toBeNull();
    // Not even the owner of the table stores another value.
    await expectDbError(
      admin`update app.user_profile set usage_mode = 'couple' where person_id = ${beto.id}`,
      SQLSTATE.checkViolation,
    );
  });
});

describe("app.dismiss_my_first_steps (FR5.4)", () => {
  it("keeps the first moment of the caller only, and never goes back", async () => {
    const first = await dismissAs(appServer, ana.id);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await dismissAs(appServer, ana.id)).toBe(first);
    expect((await marksOf(ana.id)).dismissed).toBe(first);
    expect((await marksOf(beto.id)).dismissed).toBeNull();

    for (const value of [null, new Date(0)]) {
      await expectDbError(
        admin`update app.user_profile set first_steps_dismissed_at = ${value}
              where person_id = ${ana.id}`,
        SQLSTATE.insufficientPrivilege,
      );
    }
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select app.dismiss_my_first_steps()`),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("privileges (NFR2)", () => {
  it("gives no client role UPDATE on the columns, and a direct UPDATE gets 42501", async () => {
    const rows = await admin<{ role: string; col: string; allowed: boolean }[]>`
      select r.role, c.col, has_column_privilege(r.role, 'app.user_profile', c.col, 'UPDATE')
               as allowed
      from unnest(array['anon', 'authenticated', 'service_role', 'app_server']) as r(role),
           unnest(array['usage_mode', 'first_steps_dismissed_at']) as c(col)`;
    expect(rows).toHaveLength(8);
    expect(rows.filter((row) => row.allowed)).toEqual([]);
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) => tx`update app.user_profile set usage_mode = 'solo' where person_id = ${beto.id}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("lets only authenticated run the two functions, both with a fixed search_path", async () => {
    const rows = await admin<{ name: string; definer: boolean; path: string; roles: string[] }[]>`
      select p.proname as name, p.prosecdef as definer, array_to_string(p.proconfig, ',') as path,
             array(select r.role
                   from unnest(array['anon', 'authenticated', 'service_role', 'app_server']) r(role)
                   where has_function_privilege(r.role, p.oid, 'execute')) as roles
      from pg_proc p
      where p.pronamespace = 'app'::regnamespace
        and p.proname in ('set_my_usage_mode', 'dismiss_my_first_steps')
      order by 1`;
    expect(rows).toEqual([
      {
        name: "dismiss_my_first_steps",
        definer: true,
        path: 'search_path=""',
        roles: ["authenticated"],
      },
      {
        name: "set_my_usage_mode",
        definer: true,
        path: 'search_path=""',
        roles: ["authenticated"],
      },
    ]);
  });
});
