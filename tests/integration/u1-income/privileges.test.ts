import { describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
} from "../support/db";

// Intent 261206, U1 (Q2 of the NFR design, NFR2.2): app.person_month_incomes, the only reader of
// several people's incomes, is executable by no role the application or a client uses; only the
// restricted functions of its owner call it. `authenticated` executes the two restricted paths of
// the split (app.month_split and app.freeze_split_on_exit) and the account deletion cleanup of
// contract 15 (app.delete_my_income_on_account_deletion), all security definer with an empty
// search_path.
const admin = adminSql();
const appServer = appServerSql();

const ROLES = ["public", "anon", "authenticated", "service_role", "app_server"] as const;

async function canExecute(role: string, signature: string): Promise<boolean> {
  if (role === "public") {
    const [row] = await admin<{ granted: boolean }[]>`
      select exists (
        select 1
        from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.oid = ${signature}::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE'
      ) as granted`;
    return row!.granted;
  }
  const [row] = await admin<{ allowed: boolean }[]>`
    select has_function_privilege(${role}, ${signature}, 'execute') as allowed`;
  return row!.allowed;
}

describe("app.person_month_incomes (NFR2.2)", () => {
  const signature = "app.person_month_incomes(uuid[], date, date)";

  it.each(ROLES)("is not executable by %s", async (role) => {
    expect(await canExecute(role, signature)).toBe(false);
  });

  it("a person calling it directly is refused", async () => {
    const person = await createAuthUser("priv");
    await expectDbError(
      asPerson(
        appServer,
        person.id,
        (tx) => tx`select * from app.person_month_incomes(
                     array[${person.id}]::uuid[], current_date, current_date)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("is security definer with an empty search_path", async () => {
    const [row] = await admin<{ definer: boolean; config: string[] | null }[]>`
      select prosecdef as definer, proconfig as config
      from pg_proc where oid = ${signature}::regprocedure`;
    expect(row?.definer).toBe(true);
    expect(row?.config).toContain('search_path=""');
  });
});

describe("the restricted paths of the split (NFR2.2)", () => {
  it.each([
    "app.month_split(uuid, text)",
    "app.freeze_split_on_exit(uuid, text)",
    "app.delete_my_income_on_account_deletion()",
  ])("%s is executable by authenticated only", async (signature) => {
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it("app.delete_my_income_on_account_deletion is security definer with an empty search_path, returning void", async () => {
    const [row] = await admin<{ definer: boolean; config: string[] | null; returns: string }[]>`
      select prosecdef as definer, proconfig as config, prorettype::regtype::text as returns
      from pg_proc where oid = 'app.delete_my_income_on_account_deletion()'::regprocedure`;
    expect(row).toEqual({ definer: true, config: ['search_path=""'], returns: "void" });
  });

  it("the income tables have no privilege for anon nor service_role", async () => {
    const rows = await admin<{ grantee: string }[]>`
      select distinct grantee from information_schema.role_table_grants
      where table_schema = 'app' and table_name in ('income_source', 'income_source_amount')
        and grantee in ('anon', 'service_role', 'PUBLIC')`;
    expect(rows).toEqual([]);
  });
});
