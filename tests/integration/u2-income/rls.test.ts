import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import { addOneOff, adjustSource, upsertAdjustment } from "../support/income-adjustments";
import { addSource, arrangeSplitCasa, firstDay, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U2 (BR4.1, NFR2.8, NFR2.13, AC7.1.1, AC7.1.2): Row Level Security of
// income_source_adjustment and income_one_off in the operations granted, as the person herself
// (Ana), as another member of the same shared organizer (Caio) and as a non-member (Beto). An
// adjustment on another person's source is refused, a one-off income is never updated, and every
// table of `app` has RLS enabled and forced.
const admin = adminSql();
const appServer = appServerSql();

let ana: SplitMember;
let caio: SplitMember;
let beto: NamedPerson;
let month: string;
let anaSource: string;
let anaOneOff: string;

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
  await adjustSource(appServer, ana, anaSource, month, 420_000);
  anaOneOff = await addOneOff(appServer, ana, {
    receivedOn: `${month}-02`,
    amountCents: 30_000,
    description: "Bônus",
  });
});

describe("income_source_adjustment (BR4.1, NFR2.8)", () => {
  it("only the person herself reads her adjustments", async () => {
    const own = await as(
      ana.person.id,
      (tx) => tx`select source_id, amount_cents::int as cents from app.income_source_adjustment`,
    );
    expect(own).toEqual([{ source_id: anaSource, cents: 420_000 }]);
    for (const other of [caio.person.id, beto.id]) {
      expect(
        await as(other, (tx) => tx`select source_id from app.income_source_adjustment`),
      ).toEqual([]);
    }
  });

  it("an adjustment on another person's source is refused (with check)", async () => {
    for (const other of [caio.person.id, beto.id]) {
      await refused(as(other, (tx) => upsertAdjustment(tx, anaSource, month, 1)));
    }
  });

  it("another person neither changes nor deletes an adjustment", async () => {
    for (const other of [caio.person.id, beto.id]) {
      const changed = await as(
        other,
        (tx) => tx`update app.income_source_adjustment set amount_cents = 1
                   where source_id = ${anaSource} returning source_id`,
      );
      expect(changed).toEqual([]);
      const deleted = await as(
        other,
        (tx) => tx`delete from app.income_source_adjustment
                   where source_id = ${anaSource} returning source_id`,
      );
      expect(deleted).toEqual([]);
    }
    const [row] = await admin<{ cents: number }[]>`
      select amount_cents::int as cents from app.income_source_adjustment
      where source_id = ${anaSource}`;
    expect(row?.cents).toBe(420_000);
  });

  it("the person replaces, zeroes and deletes her own adjustment", async () => {
    const id = await addSource(appServer, ana, { startMonth: month, amountCents: 1_000 });
    await adjustSource(appServer, ana, id, month, 2_000);
    await adjustSource(appServer, ana, id, month, 0);
    const [after] = await admin<{ cents: number; rows: number }[]>`
      select max(amount_cents)::int as cents, count(*)::int as rows
      from app.income_source_adjustment where source_id = ${id}`;
    expect(after).toEqual({ cents: 0, rows: 1 });
    await as(
      ana.person.id,
      (tx) => tx`delete from app.income_source_adjustment where source_id = ${id}`,
    );
    const [gone] = await admin<{ rows: number }[]>`
      select count(*)::int as rows from app.income_source_adjustment where source_id = ${id}`;
    expect(gone?.rows).toBe(0);
  });

  it("the source and the month of an adjustment never change (column privileges)", async () => {
    await refused(
      as(
        ana.person.id,
        (tx) => tx`update app.income_source_adjustment set month = ${firstDay("2001-01")}
                   where source_id = ${anaSource}`,
      ),
    );
  });

  it("the checks refuse a negative amount, one above the maximum and a day other than 1", async () => {
    for (const [at, cents] of [
      [firstDay(month), -1],
      [firstDay(month), 1_000_000_000],
      [`${month}-02`, 100],
    ] as const) {
      await expectDbError(
        as(
          ana.person.id,
          (tx) => tx`insert into app.income_source_adjustment (source_id, month, amount_cents)
                     values (${anaSource}, ${at}, ${cents})
                     on conflict (source_id, month) do update set amount_cents = excluded.amount_cents`,
        ),
        SQLSTATE.checkViolation,
      );
    }
  });
});

describe("income_one_off (BR4.1, BR2.5, NFR2.8)", () => {
  it("only the person herself reads her one-off incomes", async () => {
    const own = await as(ana.person.id, (tx) => tx`select id from app.income_one_off`);
    expect(own.map((r) => r.id)).toEqual([anaOneOff]);
    for (const other of [caio.person.id, beto.id]) {
      expect(await as(other, (tx) => tx`select id from app.income_one_off`)).toEqual([]);
    }
  });

  it("a one-off income is written only for the person herself", async () => {
    for (const other of [caio.person.id, beto.id]) {
      await refused(
        as(
          other,
          (tx) => tx`insert into app.income_one_off (person_id, received_on, amount_cents,
                                                     description, idempotency_key)
                     values (${ana.person.id}, ${`${month}-01`}, 100, 'Falsa', 'k-falsa')`,
        ),
      );
    }
  });

  it("another person does not delete it, and no one updates it", async () => {
    for (const other of [caio.person.id, beto.id]) {
      const deleted = await as(
        other,
        (tx) => tx`delete from app.income_one_off where id = ${anaOneOff} returning id`,
      );
      expect(deleted).toEqual([]);
    }
    await refused(
      as(
        ana.person.id,
        (tx) => tx`update app.income_one_off set amount_cents = 1 where id = ${anaOneOff}`,
      ),
    );
    const [row] = await admin<{ cents: number }[]>`
      select amount_cents::int as cents from app.income_one_off where id = ${anaOneOff}`;
    expect(row?.cents).toBe(30_000);
  });

  it("the checks refuse a date before 2000, a zero amount and a description with spaces", async () => {
    for (const input of [
      { receivedOn: "1999-12-31", amountCents: 100, description: "Antiga" },
      { receivedOn: `${month}-01`, amountCents: 0, description: "Zero" },
      { receivedOn: `${month}-01`, amountCents: 100, description: " Espaço" },
      { receivedOn: `${month}-01`, amountCents: 100, description: "x".repeat(141) },
    ]) {
      await expectDbError(addOneOff(appServer, ana, input), SQLSTATE.checkViolation);
    }
  });

  it("the person deletes her own one-off income", async () => {
    const id = await addOneOff(appServer, ana, { receivedOn: `${month}-03`, amountCents: 1 });
    const deleted = await as(
      ana.person.id,
      (tx) => tx`delete from app.income_one_off where id = ${id} returning id`,
    );
    expect(deleted.map((r) => r.id)).toEqual([id]);
  });
});

describe("catalog (NFR2.13, AC7.1.1)", () => {
  it("every table of the app schema has Row Level Security enabled and forced", async () => {
    const tables = await admin<{ name: string; enabled: boolean; forced: boolean }[]>`
      select c.relname as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'
      order by c.relname`;
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(["income_source_adjustment", "income_one_off"]),
    );
    for (const table of tables)
      expect(table, table.name).toMatchObject({ enabled: true, forced: true });
  });

  it("the new tables have no privilege for anon, service_role nor public", async () => {
    const rows = await admin<{ grantee: string }[]>`
      select distinct grantee from information_schema.role_table_grants
      where table_schema = 'app' and table_name in ('income_source_adjustment', 'income_one_off')
        and grantee in ('anon', 'service_role', 'PUBLIC')`;
    expect(rows).toEqual([]);
  });
});
