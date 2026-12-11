import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asAnonymousAuthenticated,
  asPerson,
  createAuthUser,
  expectDbError,
  type PersonalSpace,
  SQLSTATE,
  type TestPerson,
} from "../support/db";

// NFR3.1–NFR3.3, NFR4.4, NFR4.5, BR5.1, AC4.8.2: Row Level Security proven against the local
// Supabase with two real people, A and B.
const APP_TABLES = ["user_profile", "organizer", "membership", "category", "transaction"] as const;
// Tables of later Units, with their own RLS tests (U3: tests/integration/u3/rls.test.ts; U4:
// tests/integration/u4/rls.test.ts; U6: tests/integration/u6/rls.test.ts).
const LATER_APP_TABLES = [
  "invitation",
  "recurring_series",
  "installment_purchase",
  "card",
  "income_sharing_settings",
  // Intent 261206, U1: tests/integration/u1-income/rls.test.ts.
  "income_source",
  "income_source_amount",
  // Intent 261206, U2: tests/integration/u2-income/rls.test.ts.
  "income_source_adjustment",
  "income_one_off",
  // U7: tests/integration/u7/rls.test.ts.
  "policy_acceptance",
  // Intent 261206, U6: tests/integration/u6-savings/isolation.test.ts.
  "savings_box",
  // Intent 261206, U7: tests/integration/u7-benefits/isolation.test.ts.
  "benefit",
  "benefit_recharge",
] as const;
// U7 tables with no access at all for `authenticated` (written only by restricted functions).
const NO_ACCESS_APP_TABLES = ["account_deletion_log", "recovery_link_use"] as const;
// U6 tables read by active members and written only by the restricted functions
// (security-design.md): a read policy and no insert policy.
const READ_ONLY_APP_TABLES = [
  "split_snapshot",
  "split_snapshot_share",
  // Intent 261206, U4: read by the person herself and written only by the restricted functions
  // and triggers (tests/integration/u4-balance/).
  "starting_wealth",
  "membership_exit",
  "balance_month_summary",
  "balance_month_organizer",
  "balance_dirty_log",
  // Intent 261206, U5: read by the owner and the guest, written only by the restricted functions
  // (tests/integration/u5-cards/rls.test.ts).
  "card_share",
  "invoice_payment",
  "invoice_transfer",
  // Intent 261206, U6: read by the person herself, written only by the restricted functions
  // (tests/integration/u6-savings/schema.test.ts).
  "savings_movement",
] as const;
// U4 lets active members change and delete transactions (BR14.5, BR14.6, FR6.4).
const TABLES_WITHOUT_DELETE = APP_TABLES.filter((table) => table !== "transaction");

const admin = adminSql();
const appServer = appServerSql();

let personA: TestPerson;
let personB: TestPerson;
let spaceA: PersonalSpace;
let spaceB: PersonalSpace;

beforeAll(async () => {
  personA = await createAuthUser("a", "Ana");
  personB = await createAuthUser("b", "Beto");
  spaceA = await arrangePersonalSpace(appServer, personA);
  spaceB = await arrangePersonalSpace(appServer, personB);
});

describe("catalog", () => {
  it("has no table in app or private without RLS enabled and forced", async () => {
    const rows = await admin<{ schema: string; table: string }[]>`
      select n.nspname as schema, c.relname as table
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('app', 'private') and c.relkind in ('r', 'p')
        and not (c.relrowsecurity and c.relforcerowsecurity)`;
    expect(rows).toEqual([]);
    const [tables] = await admin<{ count: number }[]>`
      select count(*)::int as count from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'`;
    expect(tables?.count).toBe(
      APP_TABLES.length +
        LATER_APP_TABLES.length +
        READ_ONLY_APP_TABLES.length +
        NO_ACCESS_APP_TABLES.length,
    );
  });

  it("has a read and an insert policy on every app table", async () => {
    const rows = await admin<{ table: string; cmd: string }[]>`
      select tablename as table, cmd from pg_policies where schemaname = 'app'`;
    for (const table of [...APP_TABLES, ...LATER_APP_TABLES]) {
      const commands = rows.filter((row) => row.table === table).map((row) => row.cmd);
      expect(commands, table).toEqual(expect.arrayContaining(["SELECT", "INSERT"]));
    }
    for (const table of READ_ONLY_APP_TABLES) {
      const commands = rows.filter((row) => row.table === table).map((row) => row.cmd);
      expect(commands, table).toEqual(["SELECT"]);
    }
    for (const table of NO_ACCESS_APP_TABLES) {
      expect(
        rows.filter((row) => row.table === table),
        table,
      ).toEqual([]);
    }
  });
});

describe("person B against person A's data", () => {
  it("reads and lists only her own rows in every table", async () => {
    await asPerson(appServer, personB.id, async (tx) => {
      const profiles = await tx`select person_id from app.user_profile`;
      expect(profiles.map((r) => r.person_id)).toEqual([personB.id]);
      const organizers = await tx`select id from app.organizer`;
      expect(organizers.map((r) => r.id)).toEqual([spaceB.organizerId]);
      const memberships = await tx`select id from app.membership`;
      expect(memberships.map((r) => r.id)).toEqual([spaceB.membershipId]);
      const categories = await tx`select organizer_id from app.category`;
      expect(new Set(categories.map((r) => r.organizer_id))).toEqual(new Set([spaceB.organizerId]));
      const transactions = await tx`select id from app.transaction`;
      expect(transactions.map((r) => r.id)).toEqual([spaceB.transactionId]);

      expect(await tx`select 1 from app.user_profile where person_id = ${personA.id}`).toHaveLength(
        0,
      );
      expect(await tx`select 1 from app.organizer where id = ${spaceA.organizerId}`).toHaveLength(
        0,
      );
      expect(
        await tx`select 1 from app.category where organizer_id = ${spaceA.organizerId}`,
      ).toHaveLength(0);
      expect(
        await tx`select 1 from app.transaction where id = ${spaceA.transactionId}`,
      ).toHaveLength(0);
    });
  });

  it("cannot insert a profile, organizer or membership in A's name", async () => {
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.user_profile (person_id, display_name, email) values (${personA.id}, 'X', ${`x-${randomUUID()}@teste.local`})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.organizer (id, kind, personal_owner_id) values (${randomUUID()}, 'personal', ${personA.id})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.membership (id, organizer_id, person_id, role, status)
           values (${randomUUID()}, ${spaceA.organizerId}, ${personB.id}, 'owner', 'active')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.membership (id, organizer_id, person_id, role, status)
           values (${randomUUID()}, ${spaceB.organizerId}, ${personA.id}, 'owner', 'active')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("cannot insert a shared organizer (no such policy in U1)", async () => {
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.organizer (id, name, kind) values (${randomUUID()}, 'Casa', 'shared')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("cannot insert a category or a transaction into A's organizer", async () => {
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.category (organizer_id, name, kind, sort_order) values (${spaceA.organizerId}, 'Invasão', 'expense', 99)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id, idempotency_key)
           values (${spaceA.organizerId}, 'expense', 100, ${spaceA.expenseCategoryId}, current_date, ${spaceA.membershipId}, ${randomUUID()})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("cannot record a transaction in her own organizer with A's membership as author", async () => {
    await expectDbError(
      asPerson(
        appServer,
        personB.id,
        (tx) =>
          tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id, idempotency_key)
           values (${spaceB.organizerId}, 'expense', 100, ${spaceB.expenseCategoryId}, current_date, ${spaceA.membershipId}, ${randomUUID()})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("changes nothing of A when updating allowed columns", async () => {
    await asPerson(appServer, personB.id, async (tx) => {
      const membership =
        await tx`update app.membership set last_used_at = now() where id = ${spaceA.membershipId}`;
      expect(membership.count).toBe(0);
      const profile =
        await tx`update app.user_profile set display_name = 'Invasor' where person_id = ${personA.id}`;
      expect(profile.count).toBe(0);
    });
    const [row] =
      await admin`select display_name, (select last_used_at from app.membership where id = ${spaceA.membershipId}) as last_used_at
                               from app.user_profile where person_id = ${personA.id}`;
    expect(row?.display_name).toBe("Pessoa Teste");
    expect(row?.last_used_at).toBeNull();
  });

  it.each([
    ["organizer", "name = 'X'", "id"],
    ["transaction", "organizer_id = organizer_id", "organizer_id"],
  ])("cannot update %s at all (no privilege)", async (table, assignment, column) => {
    await expectDbError(
      asPerson(appServer, personB.id, (tx) =>
        tx.unsafe(`update app.${table} set ${assignment} where ${column} = $1`, [
          spaceA.organizerId,
        ]),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  // U2 lets a member rename and archive her own categories (NFR3.9); A's stay untouched.
  it("changes no category of A", async () => {
    await asPerson(appServer, personB.id, async (tx) => {
      const renamed = await tx`update app.category set name = 'X'
                               where organizer_id = ${spaceA.organizerId}`;
      expect(renamed.count).toBe(0);
    });
    const names = await admin`select name from app.category
                              where organizer_id = ${spaceA.organizerId} order by name`;
    expect(names.map((row) => row.name)).toEqual(["Alimentação"]);
  });

  // U4 lets a member change and delete transactions (BR14.5, BR14.6); A's stay untouched.
  it("changes and deletes no transaction of A", async () => {
    await asPerson(appServer, personB.id, async (tx) => {
      const changed = await tx`update app.transaction set amount_cents = 1
                               where organizer_id = ${spaceA.organizerId}`;
      expect(changed.count).toBe(0);
      const deleted =
        await tx`delete from app.transaction where organizer_id = ${spaceA.organizerId}`;
      expect(deleted.count).toBe(0);
    });
    const rows = await admin`select amount_cents from app.transaction
                             where organizer_id = ${spaceA.organizerId}`;
    expect(rows.map((row) => row.amount_cents)).toEqual([5000]);
  });

  it.each(TABLES_WITHOUT_DELETE)("cannot delete from %s (no DELETE)", async (table) => {
    await expectDbError(
      asPerson(appServer, personB.id, (tx) => tx.unsafe(`delete from app.${table}`)),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("paths without a person", () => {
  it.each(APP_TABLES)("a transaction without identity reads no row of %s", async (table) => {
    const rows = await asAnonymousAuthenticated(appServer, (tx) =>
      tx.unsafe(`select count(*)::int as count from app.${table}`),
    );
    expect(rows[0]?.count).toBe(0);
  });

  it.each(APP_TABLES)("app_server without switching role cannot read %s", async (table) => {
    await expectDbError(
      appServer.unsafe(`select 1 from app.${table} limit 1`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("app_server without switching role cannot read the private tables", async () => {
    await expectDbError(
      appServer`select 1 from private.auth_attempt`,
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      appServer`select 1 from private.request_metric`,
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("app_server is a least-privilege login role", async () => {
    const [role] =
      await admin`select rolinherit, rolbypassrls, rolsuper, rolcanlogin from pg_roles where rolname = 'app_server'`;
    expect(role).toEqual({
      rolinherit: false,
      rolbypassrls: false,
      rolsuper: false,
      rolcanlogin: true,
    });
    const owned =
      await admin`select 1 from pg_tables where schemaname in ('app', 'private') and tableowner = 'app_server'`;
    expect(owned).toHaveLength(0);
  });
});

describe("columns the person may not change", () => {
  it.each([
    "role = 'member'",
    "status = 'ended'",
    `organizer_id = '${randomUUID()}'`,
    `person_id = '${randomUUID()}'`,
    "joined_at = now()",
  ])("membership: %s is refused", async (assignment) => {
    await expectDbError(
      asPerson(appServer, personA.id, (tx) =>
        tx.unsafe(`update app.membership set ${assignment} where id = $1`, [spaceA.membershipId]),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it.each([
    "email = 'novo@teste.local'",
    "activated_at = null",
    `person_id = '${randomUUID()}'`,
    "created_at = now()",
  ])("user_profile: %s is refused", async (assignment) => {
    await expectDbError(
      asPerson(appServer, personA.id, (tx) =>
        tx.unsafe(`update app.user_profile set ${assignment} where person_id = $1`, [personA.id]),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("the allowed columns can be changed by the person herself", async () => {
    await asPerson(appServer, personA.id, async (tx) => {
      const membership =
        await tx`update app.membership set last_used_at = now() where id = ${spaceA.membershipId}`;
      expect(membership.count).toBe(1);
      const profile =
        await tx`update app.user_profile set display_name = 'Ana' where person_id = ${personA.id}`;
      expect(profile.count).toBe(1);
    });
  });
});
