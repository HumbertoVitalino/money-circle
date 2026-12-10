import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { todaySp } from "../support/cards";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";
import {
  arrangeWealthFrom,
  boxValueOf,
  createBoxAs,
  deleteMovementAs,
  dirtyMarksOf,
  movementsOf,
  moveAs,
} from "../support/savings";

// Intent 261206, U6 (BR1.1, BR1.2, BR1.4, BR1.6 to BR1.10, BR2.2; NFR2.39, NFR2.41, NFR3.44,
// NFR3.49): the restricted functions of the movements and the rules the table keeps even for a
// direct call: names, values, archive, dates, the ceiling, the deletion of a movement, the mark of
// app.balance_dirty_log from the movement's month and a failure forced in the middle.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let month: string;
let today: string;
let tomorrow: string;
let startMonth: string;

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as { code?: string; message?: string; detail?: string };
  }
  throw new Error("expected a database error");
}

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "s", "Ana");
  month = await currentMonth(admin);
  startMonth = shiftMonth(month, -2);
  await arrangeWealthFrom(admin, ana.id, startMonth, 1_000_000);
  today = await todaySp(admin);
  const [row] = await admin<{ d: string }[]>`
    select to_char(${today}::date + 1, 'YYYY-MM-DD') as d`;
  tomorrow = row!.d;
});

describe("the boxes, through Row Level Security (BR1.1, BR1.2, BR1.7, BR1.8)", () => {
  it("a name outside 1 to 40 characters, or with spaces around it, is refused (23514)", async () => {
    await expectDbError(createBoxAs(appServer, ana.id, " Viagem"), "23514");
    await expectDbError(createBoxAs(appServer, ana.id, ""), "23514");
    await expectDbError(createBoxAs(appServer, ana.id, "x".repeat(41)), "23514");
  });

  it("the name does not repeat among the boxes not archived, ignoring the case (23505)", async () => {
    const first = await createBoxAs(appServer, ana.id, "Carro");
    await expectDbError(createBoxAs(appServer, ana.id, "CARRO"), "23505");
    await asPerson(
      appServer,
      ana.id,
      (tx) => tx`update app.savings_box set archived_at = now() where id = ${first}`,
    );
    const second = await createBoxAs(appServer, ana.id, "carro");
    // Restoring the archived one while "carro" is active is a conflict.
    await expectDbError(
      asPerson(
        appServer,
        ana.id,
        (tx) => tx`update app.savings_box set archived_at = null where id = ${first}`,
      ),
      "23505",
    );
    expect(second).not.toBe(first);
  });

  it("only a box with value zero is archived (23514), and the value stays within the ceiling", async () => {
    const box = await createBoxAs(appServer, ana.id, "Arquivar", 100);
    await expectDbError(
      asPerson(
        appServer,
        ana.id,
        (tx) => tx`update app.savings_box set archived_at = now() where id = ${box}`,
      ),
      "23514",
    );
    await expectDbError(createBoxAs(appServer, ana.id, "Acima", 10_000_000_000), "23514");
    await expectDbError(createBoxAs(appServer, ana.id, "Negativa", -1), "23514");
  });
});

describe("investing and redeeming (BR1.4, BR1.6, BR1.9, BR1.11)", () => {
  let box: string;

  beforeAll(async () => {
    box = await createBoxAs(appServer, ana.id, "Reserva", 300_000);
  });

  it("an investment adds to the box and records the movement with its month", async () => {
    const id = await moveAs(appServer, ana.id, "invest", box, {
      amountCents: 100_000,
      occurredOn: `${startMonth}-01`,
    });
    expect(await boxValueOf(admin, box)).toBe(400_000);
    const [movement] = await movementsOf(admin, box);
    expect(movement).toEqual({
      id,
      kind: "invest",
      amount: 100_000,
      occurred_on: `${startMonth}-01`,
      month: `${startMonth}-01`,
    });
  });

  it("a redemption subtracts; above the value it is refused with the value in the detail", async () => {
    await moveAs(appServer, ana.id, "redeem", box, { amountCents: 40_000, occurredOn: today });
    expect(await boxValueOf(admin, box)).toBe(360_000);
    const error = await errorOf(
      moveAs(appServer, ana.id, "redeem", box, { amountCents: 360_001, occurredOn: today }),
    );
    expect(error).toMatchObject({ code: "22023", message: "redeem.aboveValue", detail: "360000" });
    expect(await boxValueOf(admin, box)).toBe(360_000);
  });

  it("a date before the first day of the start month, or after today, is date.outOfRange", async () => {
    const before = await errorOf(
      moveAs(appServer, ana.id, "invest", box, {
        amountCents: 1,
        occurredOn: `${shiftMonth(startMonth, -1)}-28`,
      }),
    );
    expect(before).toMatchObject({ code: "22023", message: "date.outOfRange" });
    const after = await errorOf(
      moveAs(appServer, ana.id, "redeem", box, { amountCents: 1, occurredOn: tomorrow }),
    );
    expect(after).toMatchObject({ code: "22023", message: "date.outOfRange" });
  });

  it("an amount outside 1 to 9.999.999.999, or a box that would pass the ceiling, is 22023", async () => {
    await expectDbError(
      moveAs(appServer, ana.id, "invest", box, { amountCents: 0, occurredOn: today }),
      "22023",
    );
    const full = await createBoxAs(appServer, ana.id, "Cheia", 9_999_999_000);
    const error = await errorOf(
      moveAs(appServer, ana.id, "invest", full, { amountCents: 1_000, occurredOn: today }),
    );
    expect(error).toMatchObject({ code: "22023", message: "value.aboveCeiling" });
    expect(await boxValueOf(admin, full)).toBe(9_999_999_000);
  });

  it("an archived box refuses movements (23514, CONFLICT)", async () => {
    const archived = await createBoxAs(appServer, ana.id, "Antiga");
    await asPerson(
      appServer,
      ana.id,
      (tx) => tx`update app.savings_box set archived_at = now() where id = ${archived}`,
    );
    await expectDbError(
      moveAs(appServer, ana.id, "invest", archived, { amountCents: 1, occurredOn: today }),
      "23514",
    );
  });

  it("without a starting wealth, a movement is NOT_FOUND (P0002, NFR3.49)", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "s", "Bia");
    const biaBox = await createBoxAs(appServer, bia.id, "Reserva", 1_000);
    await expectDbError(
      moveAs(appServer, bia.id, "invest", biaBox, { amountCents: 1, occurredOn: today }),
      "P0002",
    );
    await expectDbError(
      moveAs(appServer, bia.id, "redeem", biaBox, { amountCents: 1, occurredOn: today }),
      "P0002",
    );
    expect(await boxValueOf(admin, biaBox)).toBe(1_000);
  });

  it("a box that does not exist is NOT_FOUND (P0002)", async () => {
    await expectDbError(
      moveAs(appServer, ana.id, "invest", "00000000-0000-4000-8000-000000000000", {
        amountCents: 1,
        occurredOn: today,
      }),
      "P0002",
    );
  });

  it("the same key answers the first movement; with another content it is idempotency.mismatch", async () => {
    const call = { amountCents: 500, occurredOn: today, key: `k-${Date.now()}` };
    const first = await moveAs(appServer, ana.id, "invest", box, call);
    const value = await boxValueOf(admin, box);
    expect(await moveAs(appServer, ana.id, "invest", box, call)).toBe(first);
    expect(await boxValueOf(admin, box)).toBe(value);
    const error = await errorOf(
      moveAs(appServer, ana.id, "invest", box, { ...call, amountCents: 501 }),
    );
    expect(error).toMatchObject({ code: "22023", message: "idempotency.mismatch" });
  });
});

describe("deleting a movement (BR1.10, NFR3.49)", () => {
  it("undoes an investment and a redemption on the box", async () => {
    const box = await createBoxAs(appServer, ana.id, "Desfazer", 1_000);
    const invest = await moveAs(appServer, ana.id, "invest", box, {
      amountCents: 500,
      occurredOn: today,
    });
    const redeem = await moveAs(appServer, ana.id, "redeem", box, {
      amountCents: 200,
      occurredOn: today,
    });
    expect(await boxValueOf(admin, box)).toBe(1_300);
    await deleteMovementAs(appServer, ana.id, redeem);
    expect(await boxValueOf(admin, box)).toBe(1_500);
    await deleteMovementAs(appServer, ana.id, invest);
    expect(await boxValueOf(admin, box)).toBe(1_000);
    expect(await movementsOf(admin, box)).toEqual([]);
  });

  it("a movement already deleted, or of another person, is NOT_FOUND (P0002)", async () => {
    const box = await createBoxAs(appServer, ana.id, "Duas vezes");
    const id = await moveAs(appServer, ana.id, "invest", box, {
      amountCents: 10,
      occurredOn: today,
    });
    await deleteMovementAs(appServer, ana.id, id);
    await expectDbError(deleteMovementAs(appServer, ana.id, id), "P0002");
    const caio = await arrangeNamedPerson(appServer, admin, "s", "Caio");
    const other = await moveAs(appServer, ana.id, "invest", box, {
      amountCents: 10,
      occurredOn: today,
    });
    await expectDbError(deleteMovementAs(appServer, caio.id, other), "P0002");
  });

  it("an investment whose undoing would leave the box below zero is movement.wouldGoNegative", async () => {
    const box = await createBoxAs(appServer, ana.id, "Negativo");
    const id = await moveAs(appServer, ana.id, "invest", box, {
      amountCents: 500,
      occurredOn: today,
    });
    // The value was updated down by hand after the investment (BR1.7).
    await asPerson(
      appServer,
      ana.id,
      (tx) => tx`update app.savings_box set current_value_cents = 100 where id = ${box}`,
    );
    const error = await errorOf(deleteMovementAs(appServer, ana.id, id));
    expect(error).toMatchObject({ code: "23514", message: "movement.wouldGoNegative" });
    expect(await boxValueOf(admin, box)).toBe(100);
  });
});

describe("the balance marks (BR2.2)", () => {
  it("each movement marks app.balance_dirty_log from its month, and so does its deletion", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "s", "Bia");
    await arrangeWealthFrom(admin, bia.id, startMonth);
    await admin`delete from app.balance_dirty_log where person_id = ${bia.id}`;
    const box = await createBoxAs(appServer, bia.id, "Reserva", 1_000);
    // Creating a box with a value moves no balance (BR1.2).
    expect(await dirtyMarksOf(admin, bia.id)).toEqual([]);
    const id = await moveAs(appServer, bia.id, "invest", box, {
      amountCents: 100,
      occurredOn: `${startMonth}-10`,
    });
    expect(await dirtyMarksOf(admin, bia.id)).toEqual([`${startMonth}-01`]);
    await admin`delete from app.balance_dirty_log where person_id = ${bia.id}`;
    await deleteMovementAs(appServer, bia.id, id);
    expect(await dirtyMarksOf(admin, bia.id)).toEqual([`${startMonth}-01`]);
  });

  it("a failure forced after the insert of the movement undoes the movement, the value and the mark (NFR3.44)", async () => {
    const box = await createBoxAs(appServer, ana.id, "Falha", 1_000);
    const marksBefore = await dirtyMarksOf(admin, ana.id);
    const sentinel = new Error("rolled back on purpose");
    await expect(
      admin.begin(async (tx) => {
        // A test trigger, created and dropped with this transaction only.
        await tx.unsafe(`
          create function app.test_fail_after_savings_movement() returns trigger
          language plpgsql as $$ begin raise exception 'forced' using errcode = 'P0099'; end $$`);
        await tx.unsafe(`
          create trigger test_fail_after_savings_movement after insert on app.savings_movement
          for each row execute function app.test_fail_after_savings_movement()`);
        const claims = JSON.stringify({ sub: ana.id, role: "authenticated" });
        await expectDbError(
          tx.savepoint(async (sp) => {
            await sp`select set_config('role', 'authenticated', true),
                            set_config('request.jwt.claims', ${claims}, true)`;
            await sp`select app.savings_invest(${box}::uuid, 100::bigint, ${today}::date, 'forced')`;
          }),
          "P0099",
        );
        const [row] = await tx<{ v: string; n: number }[]>`
          select (select current_value_cents::text from app.savings_box where id = ${box}) as v,
                 (select count(*)::int from app.savings_movement where box_id = ${box}) as n`;
        expect(row).toEqual({ v: "1000", n: 0 });
        throw sentinel;
      }),
    ).rejects.toBe(sentinel);
    expect(await boxValueOf(admin, box)).toBe(1_000);
    expect(await dirtyMarksOf(admin, ana.id)).toEqual(marksBefore);
  });
});
