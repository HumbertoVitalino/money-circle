import { describe, expect, it } from "vitest";
import { adminSql } from "../support/db";

// Intent 261206, U5 (NFR2.29 to NFR2.36): the catalog of the new and recreated functions (security
// definer, empty search_path, owned by postgres, EXECUTE only for authenticated, the private ones
// for no client role, the triggers security invoker), the table and column privileges and the
// forced Row Level Security of the three new tables.
const admin = adminSql();

const CALLABLE = [
  "app.is_active_card_guest(uuid)",
  "app.card_closing_day_for(uuid, uuid)",
  "app.invite_to_card(uuid, uuid)",
  "app.answer_card_invite(uuid, boolean)",
  "app.cancel_card_invite(uuid)",
  "app.end_card_share(uuid)",
  "app.my_cards()",
  "app.my_card_invites()",
  "app.my_card_eligible_guests(uuid)",
  "app.card_invoice(uuid, text)",
  "app.record_invoice_payment(uuid, text, bigint, date, uuid)",
  "app.delete_invoice_payment(uuid)",
  "app.record_invoice_transfer(uuid, text, bigint, date, uuid)",
  "app.delete_invoice_transfer(uuid)",
  "app.cards_on_membership_ended(uuid)",
  "app.cards_on_account_deleted()",
  // Recreated with the same privileges.
  "app.month_split(uuid, text)",
  "app.write_installments(uuid)",
  "app.my_share_inputs(text, text)",
];
const INTERNAL = [
  "private.card_eligible_guests(uuid)",
  "private.person_label(uuid, uuid)",
  "private.month_split_core(uuid, text)",
  "private.card_guest_share(uuid, text, uuid, uuid, uuid)",
  "private.split_expense_total(uuid, text[])",
  "private.balance_on_transaction()",
];
const TRIGGERS = ["app.transaction_card_guard()", "app.installment_purchase_card_guard()"];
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

describe("the functions", () => {
  it.each([...CALLABLE, ...INTERNAL])(
    "%s is security definer, with an empty search_path, owned by postgres",
    async (signature) => {
      const [row] = await admin<{ definer: boolean; config: string[]; owner: string }[]>`
        select prosecdef as definer, proconfig as config, proowner::regrole::text as owner
        from pg_proc where oid = ${signature}::regprocedure`;
      expect(row).toEqual({ definer: true, config: ['search_path=""'], owner: "postgres" });
    },
  );

  it.each([...CALLABLE, "app.invoice_month(date, integer)"])(
    "%s is executable by authenticated only",
    async (signature) => {
      expect(await canExecute("authenticated", signature)).toBe(true);
      for (const role of ["public", "anon", "service_role", "app_server"]) {
        expect(await canExecute(role, signature), role).toBe(false);
      }
    },
  );

  it.each([...INTERNAL, ...TRIGGERS, "private.split_cents_by_shares(bigint, jsonb)"])(
    "%s is executable by no client role",
    async (signature) => {
      for (const role of ["public", ...CLIENT_ROLES]) {
        expect(await canExecute(role, signature), role).toBe(false);
      }
    },
  );

  it.each(TRIGGERS)("%s is security invoker with an empty search_path", async (signature) => {
    const [row] = await admin<{ definer: boolean; config: string[] }[]>`
      select prosecdef as definer, proconfig as config from pg_proc
      where oid = ${signature}::regprocedure`;
    expect(row).toEqual({ definer: false, config: ['search_path=""'] });
  });

  it("the two card triggers exist and the old card change trigger is gone", async () => {
    const rows = await admin<{ name: string }[]>`
      select tgname as name from pg_trigger
      where not tgisinternal
        and tgrelid in ('app.transaction'::regclass, 'app.installment_purchase'::regclass)
        and tgname like '%card%'
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([
      "installment_purchase_card_guard",
      "transaction_card_guard",
    ]);
    // The functions that lost their caller stay (NFR10.10).
    const [kept] = await admin<{ n: number }[]>`
      select count(*)::int as n from pg_proc
      where oid in ('app.check_purchase_card_change()'::regprocedure,
                    'app.delete_my_cards_on_account_deletion()'::regprocedure)`;
    expect(kept!.n).toBe(2);
  });
});

describe("the tables", () => {
  it.each(["app.card_share", "app.invoice_payment", "app.invoice_transfer"])(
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

  it("app.transaction: card_id may be updated; the computed card columns may not", async () => {
    const rows = await admin<{ column: string; allowed: boolean }[]>`
      select c.column_name as column,
             has_column_privilege('authenticated', 'app.transaction', c.column_name, 'UPDATE')
               as allowed
      from information_schema.columns c
      where c.table_schema = 'app' and c.table_name = 'transaction'
        and c.column_name in ('card_id', 'closing_day_used', 'invoice_month', 'counting_month')
      order by 1`;
    expect(rows).toEqual([
      { column: "card_id", allowed: true },
      { column: "closing_day_used", allowed: false },
      { column: "counting_month", allowed: false },
      { column: "invoice_month", allowed: false },
    ]);
  });

  it("the indexes of the card and of the counting month exist (NFR1.47, NFR1.51)", async () => {
    const rows = await admin<{ name: string }[]>`
      select indexname as name from pg_indexes
      where schemaname = 'app'
        and indexname in ('transaction_counting_month_list_idx', 'transaction_card_month_idx',
                          'card_share_open_uidx', 'card_share_guest_idx', 'card_share_owner_idx',
                          'transaction_organizer_list_idx')
      order by 1`;
    expect(rows).toHaveLength(6);
  });

  it("counting_month is NOT NULL", async () => {
    const [row] = await admin<{ nullable: string }[]>`
      select is_nullable as nullable from information_schema.columns
      where table_schema = 'app' and table_name = 'transaction' and column_name = 'counting_month'`;
    expect(row!.nullable).toBe("NO");
  });
});
