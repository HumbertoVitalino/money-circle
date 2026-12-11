import { describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { arrangeNamedPerson } from "../support/organizers";
import { createBenefitAs } from "../support/benefits";

// Intent 261206, U7 (NFR2.44, NFR2.45, NFR2.53; NFR2.46 to NFR2.49): forced Row Level Security on
// the two tables, the table and column privileges (archived_at never updatable by authenticated),
// the checks and the indexes, the "Pago com" columns of the Ledger, the triggers in their order,
// and the catalog of the functions (owned by postgres, security definer, empty search_path,
// EXECUTE only for authenticated; the trigger functions executable by no client role).
const admin = adminSql();
const appServer = appServerSql();

const CALLABLE = [
  "app.my_benefit_balances()",
  "app.my_benefit_usage(uuid, text)",
  "app.archive_benefit(uuid)",
  "app.restore_benefit(uuid)",
  "app.delete_my_benefits_on_account_deletion()",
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

describe("the tables (NFR2.44, NFR2.45)", () => {
  it.each(["app.benefit", "app.benefit_recharge"])(
    "%s has Row Level Security enabled and forced",
    async (table) => {
      const [row] = await admin<{ enabled: boolean; forced: boolean }[]>`
        select relrowsecurity as enabled, relforcerowsecurity as forced
        from pg_class where oid = ${table}::regclass`;
      expect(row).toEqual({ enabled: true, forced: true });
    },
  );

  it("app.benefit: inserts only the kind and the name, updates only the name, never deletes", async () => {
    expect(await tablePrivileges("authenticated", "app.benefit")).toEqual({
      select: true,
      insert: false,
      update: false,
      delete: false,
    });
    expect(await columnPrivileges("benefit", "INSERT")).toEqual({
      archived_at: false,
      created_at: false,
      id: false,
      kind: true,
      name: true,
      person_id: false,
    });
    expect(await columnPrivileges("benefit", "UPDATE")).toEqual({
      archived_at: false,
      created_at: false,
      id: false,
      kind: false,
      name: true,
      person_id: false,
    });
  });

  it("an UPDATE of archived_at by the person herself is refused (42501): only the functions archive", async () => {
    const person = await arrangeNamedPerson(appServer, admin, "s", "Ana");
    const benefitId = await createBenefitAs(appServer, person.id, "vr");
    await expectDbError(
      asPerson(
        appServer,
        person.id,
        (tx) => tx`update app.benefit set archived_at = now() where id = ${benefitId}`,
      ),
      "42501",
    );
  });

  it("app.benefit_recharge: reads, inserts its four columns and deletes, never updates", async () => {
    expect(await tablePrivileges("authenticated", "app.benefit_recharge")).toEqual({
      select: true,
      insert: false,
      update: false,
      delete: true,
    });
    expect(await columnPrivileges("benefit_recharge", "INSERT")).toEqual({
      amount_cents: true,
      benefit_id: true,
      created_at: false,
      id: false,
      idempotency_key: true,
      person_id: false,
      recharged_on: true,
    });
  });

  it.each(["app.benefit", "app.benefit_recharge"])(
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
        and conrelid in ('app.benefit'::regclass, 'app.benefit_recharge'::regclass)
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "benefit_kind_chk",
      "benefit_name_chk",
      "benefit_recharge_amount_chk",
      "benefit_recharge_key_chk",
    ]);
  });

  it("the indexes exist, one active benefit of each kind per person", async () => {
    const rows = await admin<{ name: string; definition: string }[]>`
      select indexname as name, indexdef as definition from pg_indexes
      where schemaname = 'app' and tablename in ('benefit', 'benefit_recharge')
        and indexname not like '%_pkey'
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "benefit_active_kind_uidx",
      "benefit_person_idx",
      "benefit_recharge_history_idx",
      "benefit_recharge_key_uidx",
    ]);
    const kindIndex = rows.find((r) => r.name === "benefit_active_kind_uidx")!.definition;
    expect(kindIndex).toContain("UNIQUE");
    expect(kindIndex).toContain("(person_id, kind)");
    expect(kindIndex).toContain("archived_at IS NULL");
  });

  it("the person references do not cascade (ADR-018); the Ledger marks are set null", async () => {
    const people = await admin<{ table: string; action: string }[]>`
      select conrelid::regclass::text as table, confdeltype::text as action
      from pg_constraint
      where contype = 'f' and confrelid = 'app.user_profile'::regclass
        and conrelid in ('app.benefit'::regclass, 'app.benefit_recharge'::regclass)
      order by 1`;
    expect(people).toEqual([
      { table: "app.benefit", action: "a" },
      { table: "app.benefit_recharge", action: "a" },
    ]);
    const marks = await admin<{ table: string; action: string }[]>`
      select conrelid::regclass::text as table, confdeltype::text as action
      from pg_constraint
      where contype = 'f' and confrelid = 'app.benefit'::regclass
        and conrelid in ('app.transaction'::regclass, 'app.recurring_series'::regclass)
      order by 1`;
    expect(marks).toEqual([
      { table: "app.recurring_series", action: "n" },
      { table: "app.transaction", action: "n" },
    ]);
  });
});

describe("the Ledger columns (NFR1.66, NFR2.53)", () => {
  it.each(["transaction", "recurring_series"])(
    "app.%s.paid_with_benefit_id is nullable, insertable and updatable by authenticated",
    async (table) => {
      const [column] = await admin<{ nullable: string }[]>`
        select is_nullable as nullable from information_schema.columns
        where table_schema = 'app' and table_name = ${table}
          and column_name = 'paid_with_benefit_id'`;
      expect(column).toEqual({ nullable: "YES" });
      expect((await columnPrivileges(table, "INSERT")).paid_with_benefit_id).toBe(true);
      expect((await columnPrivileges(table, "UPDATE")).paid_with_benefit_id).toBe(true);
    },
  );

  it("the partial indexes of the mark exist", async () => {
    const rows = await admin<{ name: string; definition: string }[]>`
      select indexname as name, indexdef as definition from pg_indexes
      where schemaname = 'app' and indexname like '%paid_with_benefit_idx'
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "recurring_series_paid_with_benefit_idx",
      "transaction_paid_with_benefit_idx",
    ]);
    for (const row of rows) expect(row.definition).toContain("paid_with_benefit_id IS NOT NULL");
  });

  it("zz_paid_with_benefit_guard is the last BEFORE trigger of both tables, on INSERT and UPDATE", async () => {
    for (const table of ["app.transaction", "app.recurring_series"]) {
      const rows = await admin<{ name: string }[]>`
        select tgname as name from pg_trigger
        where not tgisinternal and tgrelid = ${table}::regclass
          and (tgtype & 2) = 2 and (tgtype & 4) = 4 and (tgtype & 16) = 16
        order by tgname`;
      expect(rows.at(-1)?.name, table).toBe("zz_paid_with_benefit_guard");
      expect(rows.length, table).toBeGreaterThan(1);
    }
  });
});

describe("the functions (NFR2.46 to NFR2.49)", () => {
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

  it.each([
    ["app.check_paid_with_benefit()", true],
    ["app.benefit_recharge_guard()", false],
  ])(
    "the trigger function %s (definer: %s) is executable by no client role",
    async (signature, definer) => {
      const [row] = await admin<{ definer: boolean; config: string[]; owner: string }[]>`
      select prosecdef as definer, proconfig as config, proowner::regrole::text as owner
      from pg_proc where oid = ${signature}::regprocedure`;
      expect(row).toEqual({ definer, config: ['search_path=""'], owner: "postgres" });
      for (const role of ["public", "anon", "authenticated", "service_role", "app_server"]) {
        expect(await canExecute(role, signature), role).toBe(false);
      }
    },
  );
});
