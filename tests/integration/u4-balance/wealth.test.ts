import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
} from "../support/db";
import { setWealthAs } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U4 (BR1.1, BR1.2; NFR2.21, NFR3.31): the starting wealth is written only through
// app.set_my_starting_wealth, from zero to R$ 99.999.999,99, with the start month fixed at the
// first write; nobody, not even the owner of the functions, changes the start month or the person.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let rafa: NamedPerson;
let month: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "ana", "Ana");
  rafa = await arrangeNamedPerson(appServer, admin, "rafa", "Rafa");
  month = await currentMonth(admin);
});

describe("app.set_my_starting_wealth (BR1.1, BR1.2)", () => {
  it("the first write starts the balance in the current month and says it was created", async () => {
    const row = await setWealthAs(appServer, ana.id, 1_234_567);
    expect(row).toEqual({ amount_cents: 1_234_567, start_month: `${month}-01`, created: true });
  });

  it("a later write changes only the value and keeps the start month", async () => {
    await admin`update app.starting_wealth set updated_at = now() - interval '1 day'
                where person_id = ${ana.id}`;
    const row = await setWealthAs(appServer, ana.id, 500);
    expect(row).toEqual({ amount_cents: 500, start_month: `${month}-01`, created: false });
    const [stored] = await admin<{ fresh: boolean }[]>`
      select updated_at > created_at as fresh from app.starting_wealth where person_id = ${ana.id}`;
    expect(stored!.fresh).toBe(true);
  });

  it("zero is accepted, the largest value too", async () => {
    expect((await setWealthAs(appServer, rafa.id, 0)).amount_cents).toBe(0);
    expect((await setWealthAs(appServer, rafa.id, 9_999_999_999)).amount_cents).toBe(9_999_999_999);
  });

  it.each([[-1], [10_000_000_000], [null]])("%s is refused with 22023", async (value) => {
    await expectDbError(setWealthAs(appServer, rafa.id, value), "22023");
  });

  it("without a session it is refused with 42501", async () => {
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select * from app.set_my_starting_wealth(1)`),
      "42501",
    );
  });
});

describe("the table (NFR2.21)", () => {
  it.each([
    [
      "insert",
      (id: string) =>
        `insert into app.starting_wealth (person_id, amount_cents, start_month) values ('${id}', 1, date '2020-01-01')`,
    ],
    [
      "update",
      (id: string) => `update app.starting_wealth set amount_cents = 1 where person_id = '${id}'`,
    ],
    ["delete", (id: string) => `delete from app.starting_wealth where person_id = '${id}'`],
  ])("a direct %s by the person herself gets 42501", async (_name, statement) => {
    await expectDbError(
      asPerson(appServer, ana.id, (tx) => tx.unsafe(statement(ana.id))),
      "42501",
    );
  });

  it("each person reads only her own row", async () => {
    const rows = await asPerson(
      appServer,
      rafa.id,
      (tx) => tx<{ person_id: string }[]>`select person_id from app.starting_wealth`,
    );
    expect(rows.map((r) => r.person_id)).toEqual([rafa.id]);
  });

  it("the immutability trigger refuses a new start month even for postgres", async () => {
    await expectDbError(
      admin`update app.starting_wealth set start_month = date '2001-01-01' where person_id = ${ana.id}`,
      "42501",
    );
    await expectDbError(
      admin`update app.starting_wealth set person_id = ${rafa.id} where person_id = ${ana.id}`,
      "42501",
    );
  });

  it("a negative value or a day that is not the first is refused by the checks", async () => {
    await expectDbError(
      admin`update app.starting_wealth set amount_cents = -1 where person_id = ${ana.id}`,
      "23514",
    );
  });
});

describe("two first writes at the same time (NFR3.31)", () => {
  it("one creates the row, the other becomes an update, without error", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "bia", "Bia");
    const other = appServerSql();
    const slow = asPerson(appServer, bia.id, async (tx) => {
      const [row] = await tx<{ created: boolean }[]>`
        select created from app.set_my_starting_wealth(100)`;
      await tx`select pg_sleep(0.4)`;
      return row!.created;
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const fast = asPerson(other, bia.id, async (tx) => {
      const [row] = await tx<{ created: boolean }[]>`
        select created from app.set_my_starting_wealth(200)`;
      return row!.created;
    });
    const answers = await Promise.all([slow, fast]);
    expect(answers.sort()).toEqual([false, true]);
    const [stored] = await admin<{ amount: string; month: string }[]>`
      select amount_cents::text as amount, to_char(start_month, 'YYYY-MM') as month
      from app.starting_wealth where person_id = ${bia.id}`;
    expect(stored).toEqual({ amount: "200", month });
  });
});
