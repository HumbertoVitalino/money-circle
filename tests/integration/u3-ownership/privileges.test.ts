import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, createAuthUser, expectDbError } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { recordAs } from "../support/ownership";

// Intent 261206, U3 (BR2.6; NFR2.15, NFR2.18; R-05 of the NFR design review): nobody updates
// the confirmation directly; the new functions follow the project's pattern; only four functions
// turn the mark on, all owned by postgres; the three tables keep forced Row Level Security.
const admin = adminSql();
const appServer = appServerSql();

const TABLES = ["transaction", "recurring_series", "installment_purchase"] as const;
const CALLABLE = [
  "app.decide_confirmation(text, uuid, text, timestamp with time zone, text, uuid, boolean, uuid, boolean, timestamp with time zone)",
  "app.ledger_write_context(uuid, uuid)",
  "app.answer_expense_confirmation(text, uuid, text, integer)",
  "app.refuse_pending_on_exit(uuid)",
];
const TRIGGERS = [
  "app.transaction_ownership_guard()",
  "app.recurring_series_ownership_guard()",
  "app.installment_purchase_ownership_guard()",
];

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
});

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

describe("the confirmation columns (BR2.6, NFR2.15)", () => {
  it.each(TABLES)("authenticated updates ownership and owner only, in app.%s", async (table) => {
    const rows = await admin<{ column: string; allowed: boolean }[]>`
      select c.column_name as column,
             has_column_privilege('authenticated', ${`app.${table}`}, c.column_name, 'UPDATE')
               as allowed
      from information_schema.columns c
      where c.table_schema = 'app' and c.table_name = ${table}
        and c.column_name in ('ownership', 'owner_membership_id', 'confirmation_status',
                              'confirmation_answered_at', 'confirmation_revision')
      order by c.column_name`;
    expect(rows).toEqual([
      { column: "confirmation_answered_at", allowed: false },
      { column: "confirmation_revision", allowed: false },
      { column: "confirmation_status", allowed: false },
      { column: "owner_membership_id", allowed: true },
      { column: "ownership", allowed: true },
    ]);
  });

  it.each([
    ["confirmation_status", "'confirmed'"],
    ["confirmation_answered_at", "now()"],
    ["confirmation_revision", "0"],
  ])("a direct UPDATE of %s gets 42501, even from the named person", async (column, value) => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await expectDbError(
      asPerson(appServer, beto.person.id, (tx) =>
        tx.unsafe(`update app.transaction set ${column} = ${value} where id = $1`, [id]),
      ),
      "42501",
    );
  });
});

describe("the functions (NFR2.18)", () => {
  it.each(CALLABLE)("%s is executable by authenticated only", async (signature) => {
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role", "app_server"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it.each(TRIGGERS)(
    "%s is security invoker and executable by no client role",
    async (signature) => {
      const [row] = await admin<{ definer: boolean; config: string[] | null }[]>`
      select prosecdef as definer, proconfig as config from pg_proc
      where oid = ${signature}::regprocedure`;
      expect(row).toEqual({ definer: false, config: ['search_path=""'] });
      for (const role of ["public", "anon", "authenticated", "service_role", "app_server"]) {
        expect(await canExecute(role, signature), role).toBe(false);
      }
    },
  );

  it("the restricted ones are security definer with an empty search_path", async () => {
    const rows = await admin<
      { name: string; definer: boolean; config: string[]; volatility: string }[]
    >`
      select p.oid::regprocedure::text as name, p.prosecdef as definer, p.proconfig as config,
             p.provolatile as volatility
      from pg_proc p
      where p.oid = any(${CALLABLE}::regprocedure[])
      order by 1`;
    expect(rows.map((r) => [r.name.split("(")[0], r.definer, r.config, r.volatility])).toEqual([
      ["app.answer_expense_confirmation", true, ['search_path=""'], "v"],
      ["app.decide_confirmation", false, ['search_path=""'], "i"],
      ["app.ledger_write_context", true, ['search_path=""'], "v"],
      ["app.refuse_pending_on_exit", true, ['search_path=""'], "v"],
    ]);
  });

  it("every new or rewritten function is owned by postgres", async () => {
    const rows = await admin<{ owner: string }[]>`
      select distinct pg_get_userbyid(p.proowner) as owner
      from pg_proc p
      where p.oid = any(${[...CALLABLE, ...TRIGGERS, "app.ensure_series_month(uuid, text)", "app.write_installments(uuid)", "private.split_expense_total(uuid, text[])"]}::regprocedure[])`;
    expect(rows).toEqual([{ owner: "postgres" }]);
  });

  it("exactly four functions turn the mark on, all owned by postgres (R-05)", async () => {
    const rows = await admin<{ name: string; owner: string }[]>`
      select p.oid::regprocedure::text as name, pg_get_userbyid(p.proowner) as owner
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('app', 'private')
        and p.prosrc like '%''app.ledger_confirmation_write'', ''on''%'
      order by 1`;
    expect(rows).toEqual([
      { name: "app.answer_expense_confirmation(text,uuid,text,integer)", owner: "postgres" },
      { name: "app.ensure_series_month(uuid,text)", owner: "postgres" },
      { name: "app.refuse_pending_on_exit(uuid)", owner: "postgres" },
      { name: "app.write_installments(uuid)", owner: "postgres" },
    ]);
  });

  it("app.ledger_write_context for an organizer of which the caller is not a member gets 42501", async () => {
    const stranger = await createAuthUser("context");
    await expectDbError(
      asPerson(
        appServer,
        stranger.id,
        (tx) =>
          tx`select * from app.ledger_write_context(${casa.organizerId}::uuid, ${beto.membershipId}::uuid)`,
      ),
      "42501",
    );
    const [mine] = await asPerson(
      appServer,
      ana.person.id,
      (tx) =>
        tx<{ writer: string; active: boolean }[]>`
          select writer_membership_id as writer, named_active as active
          from app.ledger_write_context(${casa.organizerId}::uuid, ${beto.membershipId}::uuid)`,
    );
    expect(mine).toEqual({ writer: ana.membershipId, active: true });
  });
});

describe("Row Level Security (BR8.1)", () => {
  it("stays enabled and forced on the three tables", async () => {
    const rows = await admin<{ name: string; enabled: boolean; forced: boolean }[]>`
      select relname as name, relrowsecurity as enabled, relforcerowsecurity as forced
      from pg_class
      where relnamespace = 'app'::regnamespace and relname = any(${[...TABLES]})
      order by relname`;
    expect(rows).toEqual([
      { name: "installment_purchase", enabled: true, forced: true },
      { name: "recurring_series", enabled: true, forced: true },
      { name: "transaction", enabled: true, forced: true },
    ]);
  });

  it("a non-member reads no row and changes nothing", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const stranger = await createAuthUser("rls");
    const result = await asPerson(appServer, stranger.id, async (tx) => {
      const read = await tx`select id from app.transaction where id = ${id}`;
      const changed = await tx`update app.transaction set ownership = 'split',
                                                          owner_membership_id = null
                               where id = ${id}`;
      return { read: read.length, changed: changed.count };
    });
    expect(result).toEqual({ read: 0, changed: 0 });
  });
});
