import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import {
  arrangeCardWorld,
  casaCardExpenseAs,
  invoiceAs,
  payAs,
  shareCard,
  todaySp,
  type CardWorld,
} from "../support/cards";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U5 (BR4.5, BR5.1 to BR5.3; NFR3.36, NFR3.37): only the owner records and deletes
// payments; the date is never in the future; the key repeats the first answer and refuses another
// content; the status goes open → partially-paid → paid (AC4.5.2 to AC4.5.4) and a payment past
// the total answers the difference.
const admin = adminSql();
const appServer = appServerSql();
const other = appServerSql();

let world: CardWorld;
let month: string;
let today: string;

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 31 });
  await shareCard(appServer, world.rafa, world.cardId, world.ana);
  month = await currentMonth(admin);
  today = await todaySp(admin);
  await casaCardExpenseAs(appServer, world.casa, world.rafa, {
    cardId: world.cardId,
    occurredOn: `${month}-01`,
    amountCents: 100_000,
  });
});

function deletePaymentAs(personId: string, paymentId: string) {
  return asPerson(
    appServer,
    personId,
    (tx) => tx`select app.delete_invoice_payment(${paymentId}::uuid)`,
  );
}

describe("app.record_invoice_payment", () => {
  it("AC4.5.2 to AC4.5.4: open, partially paid with R$ 600,00, paid with R$ 400,00 more", async () => {
    const read = () => invoiceAs(appServer, world.ana.person.id, world.cardId, month);
    expect((await read()).status).toBe("open");
    const first = await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 60_000,
      paidOn: today,
    });
    expect(first).toMatchObject({ replayed: false, over_cents: 0 });
    expect(await read()).toMatchObject({ status: "partially-paid", paidCents: 60_000 });
    await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 40_000,
      paidOn: today,
    });
    expect(await read()).toMatchObject({ status: "paid", paidCents: 100_000 });
  });

  it("BR5.2: a payment past the total is recorded and answers the difference", async () => {
    const outcome = await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 100_050,
      paidOn: today,
    });
    expect(outcome.over_cents).toBe(50);
    const invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, month);
    expect(invoice.status).toBe("paid");
  });

  it("BR5.1: the guest and a third person do not pay (P0002); a future date and a bad amount are 22023", async () => {
    for (const person of [world.ana, world.caio]) {
      await expectDbError(
        payAs(appServer, person.person.id, world.cardId, month, {
          amountCents: 100,
          paidOn: today,
        }),
        "P0002",
      );
    }
    const [row] = await admin<{ d: string }[]>`select (${today}::date + 1)::text as d`;
    await expectDbError(
      payAs(appServer, world.rafa.person.id, world.cardId, month, {
        amountCents: 100,
        paidOn: row!.d,
      }),
      "22023",
    );
    for (const amountCents of [0, 10_000_000_000]) {
      await expectDbError(
        payAs(appServer, world.rafa.person.id, world.cardId, month, { amountCents, paidOn: today }),
        "22023",
      );
    }
  });

  it("NFR3.37: the same key and content repeats the answer without a new row; another content is 22023", async () => {
    const key = randomUUID();
    const input = { amountCents: 1_000, paidOn: today, key };
    const first = await payAs(appServer, world.rafa.person.id, world.cardId, month, input);
    const again = await payAs(appServer, world.rafa.person.id, world.cardId, month, input);
    expect(again).toMatchObject({ id: first.id, replayed: true });
    await expectDbError(
      payAs(appServer, world.rafa.person.id, world.cardId, month, { ...input, amountCents: 1_001 }),
      "22023",
    );
    await expectDbError(
      payAs(appServer, world.rafa.person.id, world.cardId, shiftMonth(month, -1), input),
      "22023",
    );
    const [count] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.invoice_payment where card_id = ${world.cardId}`;
    expect(count!.n).toBe(1);
  });

  it("two equal sends at the same time leave one row, and both answer with success", async () => {
    const input = { amountCents: 2_000, paidOn: today, key: randomUUID() };
    const [a, b] = await Promise.all([
      payAs(appServer, world.rafa.person.id, world.cardId, month, input),
      payAs(other, world.rafa.person.id, world.cardId, month, input),
    ]);
    expect(a.id).toBe(b.id);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
  });
});

describe("app.delete_invoice_payment", () => {
  it("BR5.3: only the owner deletes; the status goes back on the next read; the key is free again", async () => {
    const key = randomUUID();
    const paid = await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 100_000,
      paidOn: today,
      key,
    });
    await expectDbError(deletePaymentAs(world.ana.person.id, paid.id), "P0002");
    await deletePaymentAs(world.rafa.person.id, paid.id);
    expect((await invoiceAs(appServer, world.rafa.person.id, world.cardId, month)).status).toBe(
      "open",
    );
    await expectDbError(deletePaymentAs(world.rafa.person.id, paid.id), "P0002");
    const again = await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 100_000,
      paidOn: today,
      key,
    });
    expect(again.replayed).toBe(false);
  });

  it("the payments come in the invoice with `mine` for who reads", async () => {
    await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 500,
      paidOn: today,
    });
    const owner = await invoiceAs(appServer, world.rafa.person.id, world.cardId, month);
    const guest = await invoiceAs(appServer, world.ana.person.id, world.cardId, month);
    expect(owner.payments.map((p) => p.mine)).toEqual([true]);
    expect(guest.payments.map((p) => p.mine)).toEqual([false]);
    expect(guest.payments[0]).toMatchObject({ amountCents: 500, paidOn: today });
  });
});
