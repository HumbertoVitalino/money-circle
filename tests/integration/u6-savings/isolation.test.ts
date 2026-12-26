import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { setWealthAs } from "../support/balance";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";
import { todaySp } from "../support/cards";
import { boxValueOf, createBoxAs, deleteMovementAs, moveAs } from "../support/savings";

// Intent 261206, U6 (AC7.1.1, AC7.1.2; NFR2.39 to NFR2.41): Rafa, of the same Casa, and a person
// from outside neither read nor change Ana's boxes and movements; nobody writes a movement
// directly, not even Ana.
const admin = adminSql();
const appServer = appServerSql();

let ana: SplitMember;
let rafa: SplitMember;
let outsider: NamedPerson;
let boxId: string;
let movementId: string;

beforeAll(async () => {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  outsider = await arrangeNamedPerson(appServer, admin, "x", "Bia");
  await setWealthAs(appServer, ana.person.id, 100_000);
  await setWealthAs(appServer, rafa.person.id, 100_000);
  boxId = await createBoxAs(appServer, ana.person.id, "Reserva", 300_000);
  movementId = await moveAs(appServer, ana.person.id, "invest", boxId, {
    amountCents: 100_000,
    occurredOn: await todaySp(admin),
  });
});

describe.each([
  ["Rafa, of the same Casa", () => rafa.person.id],
  ["a person from outside", () => outsider.id],
])("%s", (_label, who) => {
  it("reads none of Ana's boxes or movements", async () => {
    const rows = await asPerson(appServer, who(), async (tx) => {
      const boxes = await tx`select id from app.savings_box where id = ${boxId}`;
      const movements = await tx`select id from app.savings_movement where box_id = ${boxId}`;
      return { boxes: boxes.length, movements: movements.length };
    });
    expect(rows).toEqual({ boxes: 0, movements: 0 });
  });

  it("changes none of Ana's boxes: the UPDATE finds no row", async () => {
    const changed = await asPerson(appServer, who(), async (tx) => {
      const result = await tx`update app.savings_box set name = 'Minha' where id = ${boxId}`;
      return result.count;
    });
    expect(changed).toBe(0);
    expect(await boxValueOf(admin, boxId)).toBe(400_000);
  });

  it("cannot invest, redeem or delete a movement of Ana: NOT_FOUND (P0002)", async () => {
    const today = await todaySp(admin);
    await expectDbError(
      moveAs(appServer, who(), "invest", boxId, { amountCents: 1, occurredOn: today }),
      "P0002",
    );
    await expectDbError(
      moveAs(appServer, who(), "redeem", boxId, { amountCents: 1, occurredOn: today }),
      "P0002",
    );
    await expectDbError(deleteMovementAs(appServer, who(), movementId), "P0002");
    expect(await boxValueOf(admin, boxId)).toBe(400_000);
  });

  it("cannot insert a box in Ana's name: person_id is not insertable", async () => {
    await expectDbError(
      asPerson(
        appServer,
        who(),
        (tx) => tx`insert into app.savings_box (person_id, name) values (${ana.person.id}, 'X')`,
      ),
      "42501",
    );
  });
});

describe("direct writes on app.savings_movement (NFR2.40)", () => {
  it("INSERT, UPDATE and DELETE are 42501, even for Ana", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`insert into app.savings_movement
                     (box_id, person_id, kind, amount_cents, occurred_on, month, idempotency_key)
                   values (${boxId}, ${ana.person.id}, 'invest', 1, current_date,
                           date_trunc('month', current_date)::date, ${randomUUID()})`,
      ),
      "42501",
    );
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`update app.savings_movement set amount_cents = 1 where id = ${movementId}`,
      ),
      "42501",
    );
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`delete from app.savings_movement where id = ${movementId}`,
      ),
      "42501",
    );
  });

  it("Ana cannot delete a box: no DELETE privilege", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`delete from app.savings_box where id = ${boxId}`,
      ),
      "42501",
    );
  });

  it("Ana reads her own box and movement", async () => {
    const rows = await asPerson(appServer, ana.person.id, async (tx) => {
      const boxes = await tx`select id from app.savings_box where id = ${boxId}`;
      const movements = await tx`select id from app.savings_movement where id = ${movementId}`;
      return { boxes: boxes.length, movements: movements.length };
    });
    expect(rows).toEqual({ boxes: 1, movements: 1 });
  });
});
