import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import {
  addSource,
  arrangeSplitCasa,
  firstDay,
  insertSource,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U1 (BR5.1, NFR2.1, NFR2.5, AC7.1.1): Row Level Security of income_source and
// income_source_amount in the four operations, as the person herself (Ana), as another member of
// the same shared organizer (Caio) and as a non-member (Beto). Every table of `app` has RLS enabled
// and forced, and no function of the database mentions the dropped app.monthly_income.
const admin = adminSql();
const appServer = appServerSql();

let ana: SplitMember;
let caio: SplitMember;
let beto: NamedPerson;
let month: string;
let anaSource: string;

const as = <T>(personId: string, fn: (tx: TxSql) => Promise<T>) =>
  asPerson(appServer, personId, fn);
const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);

beforeAll(async () => {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Caio"]);
  [ana, caio] = casa.members as [SplitMember, SplitMember];
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  month = await currentMonth(admin);
  anaSource = await addSource(appServer, ana, { startMonth: month, amountCents: 500_000 });
});

describe("income_source (BR5.1, NFR2.1)", () => {
  it("only the person herself reads her sources and their amounts", async () => {
    const own = await as(ana.person.id, (tx) => tx`select id from app.income_source`);
    expect(own.map((r) => r.id)).toEqual([anaSource]);
    const ownAmounts = await as(
      ana.person.id,
      (tx) => tx`select amount_cents::int as cents from app.income_source_amount`,
    );
    expect(ownAmounts).toEqual([{ cents: 500_000 }]);

    for (const other of [caio.person.id, beto.id]) {
      expect(await as(other, (tx) => tx`select id from app.income_source`)).toEqual([]);
      expect(await as(other, (tx) => tx`select source_id from app.income_source_amount`)).toEqual(
        [],
      );
    }
  });

  it("a source is written only for the person herself, up to the current month", async () => {
    await refused(
      as(
        caio.person.id,
        (tx) => tx`insert into app.income_source (person_id, name, start_month)
                   values (${ana.person.id}, 'Falsa', ${firstDay(month)})`,
      ),
    );
    await refused(
      as(
        ana.person.id,
        (tx) => tx`insert into app.income_source (person_id, name, start_month)
                   values (${ana.person.id}, 'Futura', ${firstDay(shiftMonth(month, 1))})`,
      ),
    );
    await expectDbError(
      as(
        ana.person.id,
        (tx) => tx`insert into app.income_source (person_id, name, start_month)
                   values (${ana.person.id}, ' Espaço', ${firstDay(month)})`,
      ),
      SQLSTATE.checkViolation,
    );
    await expectDbError(
      as(
        ana.person.id,
        (tx) => tx`insert into app.income_source (person_id, name, start_month)
                   values (${ana.person.id}, 'Antiga', '1999-12-01')`,
      ),
      SQLSTATE.checkViolation,
    );
  });

  it("another person neither changes nor deletes the source or its amounts", async () => {
    for (const other of [caio.person.id, beto.id]) {
      const updated = await as(
        other,
        (tx) => tx`update app.income_source set end_month = ${firstDay(month)}
                   where id = ${anaSource} returning id`,
      );
      expect(updated).toEqual([]);
      const changed = await as(
        other,
        (tx) => tx`update app.income_source_amount set amount_cents = 1
                   where source_id = ${anaSource} returning source_id`,
      );
      expect(changed).toEqual([]);
      const deleted = await as(
        other,
        (tx) => tx`delete from app.income_source where id = ${anaSource} returning id`,
      );
      expect(deleted).toEqual([]);
      await refused(
        as(
          other,
          (tx) => tx`insert into app.income_source_amount (source_id, from_month, amount_cents)
                     values (${anaSource}, ${firstDay(month)}, 1)`,
        ),
      );
    }
    const [row] = await admin<{ cents: number }[]>`
      select amount_cents::int as cents from app.income_source_amount where source_id = ${anaSource}`;
    expect(row?.cents).toBe(500_000);
  });

  it("the person changes her own end, replaces her amount and deletes her source", async () => {
    const id = await addSource(appServer, ana, { startMonth: month, amountCents: 1_000 });
    await as(ana.person.id, async (tx) => {
      await tx`insert into app.income_source_amount (source_id, from_month, amount_cents)
               values (${id}, ${firstDay(month)}, 2_000)
               on conflict (source_id, from_month) do update set amount_cents = excluded.amount_cents`;
      await tx`update app.income_source set end_month = ${firstDay(month)} where id = ${id}`;
    });
    const [after] = await admin<{ cents: number; rows: number }[]>`
      select max(amount_cents)::int as cents, count(*)::int as rows
      from app.income_source_amount where source_id = ${id}`;
    expect(after).toEqual({ cents: 2_000, rows: 1 });
    await as(ana.person.id, (tx) => tx`delete from app.income_source where id = ${id}`);
    const [gone] = await admin<{ rows: number }[]>`
      select count(*)::int as rows from app.income_source_amount where source_id = ${id}`;
    expect(gone?.rows).toBe(0);
  });

  it("the name and the start never change (column privileges)", async () => {
    await refused(
      as(
        ana.person.id,
        (tx) => tx`update app.income_source set name = 'Outro' where id = ${anaSource}`,
      ),
    );
    await refused(
      as(
        ana.person.id,
        (tx) =>
          tx`update app.income_source set person_id = ${caio.person.id} where id = ${anaSource}`,
      ),
    );
  });

  it("a write without the profile row is refused with 42501", async () => {
    // A person whose profile row is gone (an account deletion under way) or never existed.
    const noProfile = await createAuthUser("sem-perfil");
    await refused(
      as(noProfile.id, (tx) =>
        insertSource(tx, noProfile.id, { startMonth: month, amountCents: 100 }),
      ),
    );
  });
});

describe("catalog (NFR2.5, AC7.1.1)", () => {
  it("every table of the app schema has Row Level Security enabled and forced", async () => {
    const tables = await admin<{ name: string; enabled: boolean; forced: boolean }[]>`
      select c.relname as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'
      order by c.relname`;
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(["income_source", "income_source_amount"]),
    );
    expect(tables.map((t) => t.name)).not.toContain("monthly_income");
    for (const table of tables)
      expect(table, table.name).toMatchObject({ enabled: true, forced: true });
  });

  it("no function of the database mentions monthly_income", async () => {
    const found = await admin<{ name: string }[]>`
      select n.nspname || '.' || p.proname as name
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where p.prosrc ilike '%monthly_income%'`;
    expect(found).toEqual([]);
  });
});
