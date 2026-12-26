import { describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
} from "../support/db";

// Intent 261206, U2 (NFR2.9, NFR2.10, NFR10.4; D-01): app.person_month_incomes stays executable by
// no role; app.my_month_split_targets only by authenticated, security definer with an empty
// search_path; month_split, freeze_split_on_exit and delete_my_income_on_account_deletion keep
// the signatures and return types of U1 (the migration only replaces bodies).
const admin = adminSql();
const appServer = appServerSql();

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

describe("app.person_month_incomes (NFR2.10)", () => {
  it.each(["public", "anon", "authenticated", "service_role", "app_server"])(
    "is still not executable by %s",
    async (role) => {
      expect(await canExecute(role, "app.person_month_incomes(uuid[], date, date)")).toBe(false);
    },
  );
});

describe("app.my_month_split_targets (NFR2.9)", () => {
  const signature = "app.my_month_split_targets(date)";

  it("is executable by authenticated only", async () => {
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it("is security definer, stable, with an empty search_path", async () => {
    const [row] = await admin<{ definer: boolean; config: string[] | null; volatile: string }[]>`
      select prosecdef as definer, proconfig as config, provolatile as volatile
      from pg_proc where oid = ${signature}::regprocedure`;
    expect(row).toEqual({ definer: true, config: ['search_path=""'], volatile: "s" });
  });

  it("answers only organizer_id, organizer_name and frozen", async () => {
    const columns = await admin<{ name: string; type: string }[]>`
      select a.name, t.typname as type
      from pg_proc p,
           unnest(p.proargnames, p.proallargtypes::oid[], p.proargmodes::text[])
             as a(name, type_oid, mode)
           join pg_type t on t.oid = a.type_oid
      where p.oid = ${signature}::regprocedure and a.mode = 't'
      order by a.name`;
    expect(columns).toEqual([
      { name: "frozen", type: "bool" },
      { name: "organizer_id", type: "uuid" },
      { name: "organizer_name", type: "text" },
    ]);
  });

  it("a person calls it through the application role", async () => {
    const person = await createAuthUser("targets");
    const rows = await asPerson(
      appServer,
      person.id,
      (tx) => tx`select * from app.my_month_split_targets(current_date)`,
    );
    expect(rows).toEqual([]);
  });
});

describe("the signatures of U1 stay (NFR10.4, D-01)", () => {
  it.each([
    ["app.month_split(uuid, text)", "jsonb"],
    ["app.freeze_split_on_exit(uuid, text)", "integer"],
    ["app.delete_my_income_on_account_deletion()", "void"],
  ])("%s returns %s, executable by authenticated only", async (signature, returns) => {
    const [row] = await admin<{ returns: string; definer: boolean; config: string[] | null }[]>`
      select prorettype::regtype::text as returns, prosecdef as definer, proconfig as config
      from pg_proc where oid = ${signature}::regprocedure`;
    expect(row).toEqual({ returns, definer: true, config: ['search_path=""'] });
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it("each function exists once (no overload added)", async () => {
    const rows = await admin<{ name: string; count: number }[]>`
      select p.proname as name, count(*)::int as count
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'app'
        and p.proname in ('month_split', 'freeze_split_on_exit', 'person_month_incomes',
                          'delete_my_income_on_account_deletion', 'my_month_split_targets')
      group by p.proname order by p.proname`;
    expect(rows.map((r) => r.count)).toEqual([1, 1, 1, 1, 1]);
  });

  it("without a caller, my_month_split_targets is refused with 42501", async () => {
    await expectDbError(
      admin.begin(async (tx) => {
        await tx`set local role authenticated`;
        await tx`select * from app.my_month_split_targets(current_date)`;
      }),
      SQLSTATE.insufficientPrivilege,
    );
  });
});
