import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import {
  arrangeCardWorld,
  endShareAs,
  invoiceAs,
  personalCardExpenseAs,
  shareCard,
  todaySp,
  transferAs,
  type CardWorld,
} from "../support/cards";
import { currentMonth } from "../support/ledger";

// Intent 261206, U5 (BR6.3 to BR6.6; NFR3.36, NFR3.37; AC4.6.2, AC4.6.3): the owner or the active
// guest records a transfer, always of the active guest; only who recorded it deletes it; the
// transferred and the "falta" close, a transfer past the share answers the difference, and the
// owner keeps the history of an earlier guest.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;
let month: string;
let today: string;

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 31 });
  await shareCard(appServer, world.rafa, world.cardId, world.ana);
  month = await currentMonth(admin);
  today = await todaySp(admin);
  // Ana's own Pessoal on the card: her share is R$ 220,00 whole.
  await personalCardExpenseAs(appServer, world.ana, {
    cardId: world.cardId,
    occurredOn: `${month}-01`,
    amountCents: 22_000,
  });
});

function deleteTransferAs(personId: string, transferId: string) {
  return asPerson(
    appServer,
    personId,
    (tx) => tx`select app.delete_invoice_transfer(${transferId}::uuid)`,
  );
}

describe("app.record_invoice_transfer", () => {
  it("AC4.6.2 and AC4.6.3: Ana transfers R$ 150,00 and Rafa sees it; Rafa records the rest and Ana sees it", async () => {
    const outcome = await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 15_000,
      transferredOn: today,
    });
    expect(outcome).toMatchObject({ replayed: false, over_cents: 0 });
    const owner = await invoiceAs(appServer, world.rafa.person.id, world.cardId, month);
    expect(owner).toMatchObject({ guestShareCents: 22_000, transferredCents: 15_000 });
    expect(owner.transfers[0]).toMatchObject({
      mine: false,
      current: true,
      recordedByLabel: "Ana",
    });

    await transferAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 7_000,
      transferredOn: today,
    });
    const guest = await invoiceAs(appServer, world.ana.person.id, world.cardId, month);
    expect(guest.transferredCents).toBe(22_000);
    expect(guest.transfers.map((t) => [t.mine, t.recordedByLabel]).sort()).toEqual([
      [false, "Rafa"],
      [true, null],
    ]);
  });

  it("BR6.5: a transfer past what is left is recorded and answers the difference", async () => {
    await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 20_000,
      transferredOn: today,
    });
    const outcome = await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 3_000,
      transferredOn: today,
    });
    expect(outcome.over_cents).toBe(1_000);
  });

  it("BR6.3: a third person and the card without an active share are P0002; a future date is 22023", async () => {
    await expectDbError(
      transferAs(appServer, world.caio.person.id, world.cardId, month, {
        amountCents: 100,
        transferredOn: today,
      }),
      "P0002",
    );
    const [row] = await admin<{ d: string }[]>`select (${today}::date + 1)::text as d`;
    await expectDbError(
      transferAs(appServer, world.ana.person.id, world.cardId, month, {
        amountCents: 100,
        transferredOn: row!.d,
      }),
      "22023",
    );
    await endShareAs(appServer, world.ana.person.id, world.cardId);
    await expectDbError(
      transferAs(appServer, world.rafa.person.id, world.cardId, month, {
        amountCents: 100,
        transferredOn: today,
      }),
      "P0002",
    );
  });

  it("NFR3.37: the same key repeats; another content is 22023", async () => {
    const input = { amountCents: 1_000, transferredOn: today, key: randomUUID() };
    const first = await transferAs(appServer, world.ana.person.id, world.cardId, month, input);
    const again = await transferAs(appServer, world.ana.person.id, world.cardId, month, input);
    expect(again).toMatchObject({ id: first.id, replayed: true });
    await expectDbError(
      transferAs(appServer, world.ana.person.id, world.cardId, month, {
        ...input,
        amountCents: 999,
      }),
      "22023",
    );
  });
});

describe("app.delete_invoice_transfer and the history", () => {
  it("BR6.6: only who recorded it deletes it", async () => {
    const outcome = await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 1_000,
      transferredOn: today,
    });
    await expectDbError(deleteTransferAs(world.rafa.person.id, outcome.id), "P0002");
    await deleteTransferAs(world.ana.person.id, outcome.id);
    expect(
      (await invoiceAs(appServer, world.rafa.person.id, world.cardId, month)).transferredCents,
    ).toBe(0);
  });

  it("BR6.4: after a new guest, the owner sees the earlier transfers only as history", async () => {
    await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 1_000,
      transferredOn: today,
    });
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    let owner = await invoiceAs(appServer, world.rafa.person.id, world.cardId, month);
    expect(owner).toMatchObject({ transferredCents: 0, guestShareCents: 0 });
    expect(owner.transfers.map((t) => t.current)).toEqual([false]);

    await shareCard(appServer, world.rafa, world.cardId, world.caio);
    await transferAs(appServer, world.caio.person.id, world.cardId, month, {
      amountCents: 500,
      transferredOn: today,
    });
    owner = await invoiceAs(appServer, world.rafa.person.id, world.cardId, month);
    expect(owner.transferredCents).toBe(500);
    expect(owner.transfers.map((t) => t.current).sort()).toEqual([false, true]);
    const caio = await invoiceAs(appServer, world.caio.person.id, world.cardId, month);
    expect(caio.transfers).toHaveLength(1);
  });
});
