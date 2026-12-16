import { describe, expect, it } from "vitest";
import { adminSql } from "../support/db";

// Intent 261206, U6 (NFR2.39 to NFR2.42): forced Row Level Security on the two tables, the table
// and column privileges, the checks, the indexes, and the catalog of the functions (owned by
// postgres, security definer, empty search_path, EXECUTE only for authenticated; the limit
// trigger security invoker and executable by no client role).
const admin = adminSql();

const CALLABLE = [
  "app.savings_invest(uuid, bigint, date, text)",
  "app.savings_redeem(uuid, bigint, date, text)",
  "app.delete_savings_movement(uuid)",
  "app.delete_my_savings_on_account_deletion()",
];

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

async function tablePrivileges(role: string, table: string) {
  const [row] = await admin<
    { select: boolean; insert: boolean; update: boolean; delete: boolean }[]
  >`
    select has_table_privilege(${role}, ${table}, 'SELECT') as select,
           has_table_privilege(${role}, ${table}, 'INSERT') as insert,
           has_table_privilege(${role}, ${table}, 'UPDATE') as update,
           has_table_privilege(${role}, ${table}, 'DELETE') as delete`;
  return row!;
}

async function columnPrivileges(table: string, privilege: "INSERT" | "UPDATE") {
  const rows = await admin<{ column: string; allowed: boolean }[]>`
    select c.column_name as column,
           has_column_privilege('authenticated', ${`app.${table}`}, c.column_name, ${privilege})
             as allowed
    from information_schema.columns c
    where c.table_schema = 'app' and c.table_name = ${table}
    order by 1`;
  return Object.fromEntries(rows.map((r) => [r.column, r.allowed]));
}

describe("the tables (NFR2.39, NFR2.40)", () => {
  it.each(["app.savings_box", "app.savings_movement"])(
    "%s has Row Level Security enabled and forced",
    async (table) => {
      const [row] = await admin<{ enabled: boolean; forced: boolean }[]>`
        select relrowsecurity as enabled, relforcerowsecurity as forced
        from pg_class where oid = ${table}::regclass`;
      expect(row).toEqual({ enabled: true, forced: true });
    },
  );

  it("app.savings_box: authenticated reads, inserts and updates only its columns, never deletes", async () => {
    // Only column grants: no INSERT or UPDATE on the whole table.
    expect(await tablePrivileges("authenticated", "app.savings_box")).toEqual({
      select: true,
      insert: false,
      update: false,
      delete: false,
    });
    expect(await columnPrivileges("savings_box", "INSERT")).toEqual({
      archived_at: false,
      created_at: false,
      current_value_cents: true,
      id: false,
      name: true,
      person_id: false,
    });
    expect(await columnPrivileges("savings_box", "UPDATE")).toEqual({
      archived_at: true,
      created_at: false,
      current_value_cents: true,
      id: false,
      name: true,
      person_id: false,
    });
  });

  it("app.savings_movement: authenticated only reads", async () => {
    expect(await tablePrivileges("authenticated", "app.savings_movement")).toEqual({
      select: true,
      insert: false,
      update: false,
      delete: false,
    });
  });

  it.each(["app.savings_box", "app.savings_movement"])(
    "%s: anon and service_role have no privilege",
    async (table) => {
      for (const role of ["anon", "service_role"]) {
        expect(await tablePrivileges(role, table), role).toEqual({
          select: false,
          insert: false,
          update: false,
          delete: false,
        });
      }
    },
  );

  it("the checks of both tables exist", async () => {
    const rows = await admin<{ name: string }[]>`
      select conname as name from pg_constraint
      where contype = 'c'
        and conrelid in ('app.savings_box'::regclass, 'app.savings_movement'::regclass)
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "savings_box_archive_chk",
      "savings_box_name_chk",
      "savings_box_value_chk",
      "savings_movement_amount_chk",
      "savings_movement_key_chk",
      "savings_movement_kind_chk",
      "savings_movement_month_chk",
    ]);
  });

  it("the indexes exist, the name one unique among the boxes not archived", async () => {
    const rows = await admin<{ name: string; definition: string }[]>`
      select indexname as name, indexdef as definition from pg_indexes
      where schemaname = 'app' and tablename in ('savings_box', 'savings_movement')
        and indexname not like '%_pkey'
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "savings_box_name_uidx",
      "savings_box_person_idx",
      "savings_movement_box_idx",
      "savings_movement_key_uidx",
      "savings_movement_month_idx",
    ]);
    const nameIndex = rows.find((r) => r.name === "savings_box_name_uidx")!.definition;
    expect(nameIndex).toContain("UNIQUE");
    expect(nameIndex).toContain("lower(name)");
    expect(nameIndex).toContain("archived_at IS NULL");
  });

  it("the person references do not cascade (ADR-018)", async () => {
    const rows = await admin<{ table: string; action: string }[]>`
      select conrelid::regclass::text as table, confdeltype::text as action
      from pg_constraint
      where contype = 'f' and confrelid = 'app.user_profile'::regclass
        and conrelid in ('app.savings_box'::regclass, 'app.savings_movement'::regclass)
      order by 1`;
    expect(rows).toEqual([
      { table: "app.savings_box", action: "a" },
      { table: "app.savings_movement", action: "a" },
    ]);
  });
});

describe("the functions (NFR2.41, NFR2.42)", () => {
  it.each(CALLABLE)(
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

  it("the limit trigger is security invoker, with an empty search_path, executable by no client role", async () => {
    const signature = "app.savings_box_limit_guard()";
    const [row] = await admin<{ definer: boolean; config: string[] }[]>`
      select prosecdef as definer, proconfig as config from pg_proc
      where oid = ${signature}::regprocedure`;
    expect(row).toEqual({ definer: false, config: ['search_path=""'] });
    for (const role of ["public", "anon", "authenticated", "service_role", "app_server"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
    const [trigger] = await admin<{ name: string; before: boolean }[]>`
      select tgname as name, (tgtype & 2) = 2 as before from pg_trigger
      where not tgisinternal and tgrelid = 'app.savings_box'::regclass`;
    expect(trigger).toEqual({ name: "savings_box_limit_guard", before: true });
  });
});
