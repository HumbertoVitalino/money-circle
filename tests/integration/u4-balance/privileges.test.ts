import { describe, expect, it } from "vitest";
import { adminSql } from "../support/db";

// Intent 261206, U4 (NFR2.20 to NFR2.27): the catalog of the new functions and of the recreated
// app.end_membership (security definer, empty search_path, owned by postgres, EXECUTE only for
// authenticated, the windows for no client role), the table and column privileges and the forced
// Row Level Security of the two new tables.
const admin = adminSql();

const CALLABLE = [
  "app.set_my_starting_wealth(bigint)",
  "app.defer_my_welcome()",
  "app.end_membership(uuid, text)",
  "app.my_share_inputs(text, text)",
  "app.my_month_splits(text, text)",
  "app.my_left_month_splits(text, text)",
  "app.delete_my_starting_wealth_on_account_deletion()",
  "app.delete_my_membership_exits_on_account_deletion()",
];
const INTERNAL = ["private.my_membership_windows()"];
const TRIGGERS = ["app.starting_wealth_immutable()", "app.user_profile_welcome_once()"];
const CLIENT_ROLES = ["anon", "authenticated", "service_role", "app_server"];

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

describe("the functions (NFR2.20 to NFR2.27)", () => {
  it.each([...CALLABLE, ...INTERNAL])(
    "%s is security definer, with an empty search_path, owned by postgres",
    async (signature) => {
      const [row] = await admin<{ definer: boolean; config: string[]; owner: string }[]>`
        select prosecdef as definer, proconfig as config, proowner::regrole::text as owner
        from pg_proc where oid = ${signature}::regprocedure`;
      expect(row).toEqual({ definer: true, config: ['search_path=""'], owner: "postgres" });
    },
  );

  it.each(CALLABLE)("%s is executable by authenticated only", async (signature) => {
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role", "app_server"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it.each([...INTERNAL, ...TRIGGERS])("%s is executable by no client role", async (signature) => {
    for (const role of ["public", ...CLIENT_ROLES]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it.each(TRIGGERS)("%s is security invoker with an empty search_path", async (signature) => {
    const [row] = await admin<{ definer: boolean; config: string[] }[]>`
      select prosecdef as definer, proconfig as config from pg_proc
      where oid = ${signature}::regprocedure`;
    expect(row).toEqual({ definer: false, config: ['search_path=""'] });
  });
});

describe("the tables (NFR2.21, NFR2.22, Q1)", () => {
  it.each(["app.starting_wealth", "app.membership_exit"])(
    "%s: authenticated only reads, and Row Level Security is forced",
    async (table) => {
      const [row] = await admin<
        { select: boolean; insert: boolean; update: boolean; delete: boolean; forced: boolean }[]
      >`
        select has_table_privilege('authenticated', ${table}, 'SELECT') as select,
               has_table_privilege('authenticated', ${table}, 'INSERT') as insert,
               has_table_privilege('authenticated', ${table}, 'UPDATE') as update,
               has_table_privilege('authenticated', ${table}, 'DELETE') as delete,
               (select relforcerowsecurity from pg_class where oid = ${table}::regclass) as forced`;
      expect(row).toEqual({
        select: true,
        insert: false,
        update: false,
        delete: false,
        forced: true,
      });
      for (const role of ["anon", "service_role"]) {
        const [other] = await admin<{ allowed: boolean }[]>`
          select has_table_privilege(${role}, ${table}, 'SELECT') as allowed`;
        expect(other!.allowed, role).toBe(false);
      }
    },
  );

  it("the welcome mark has no UPDATE for authenticated; the name still has", async () => {
    const rows = await admin<{ column: string; allowed: boolean }[]>`
      select c.column_name as column,
             has_column_privilege('authenticated', 'app.user_profile', c.column_name, 'UPDATE')
               as allowed
      from information_schema.columns c
      where c.table_schema = 'app' and c.table_name = 'user_profile'
        and c.column_name in ('display_name', 'welcome_deferred_at')
      order by 1`;
    expect(rows).toEqual([
      { column: "display_name", allowed: true },
      { column: "welcome_deferred_at", allowed: false },
    ]);
  });

  it("the exits have the index of the windows (NFR1.39)", async () => {
    const [row] = await admin<{ def: string }[]>`
      select indexdef as def from pg_indexes
      where schemaname = 'app' and indexname = 'membership_exit_person_idx'`;
    expect(row!.def).toContain("(person_id, organizer_id)");
  });
});
