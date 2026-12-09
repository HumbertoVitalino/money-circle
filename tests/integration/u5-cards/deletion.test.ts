import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import {
  arrangeCardWorld,
  cardColumnsOf,
  casaCardExpenseAs,
  casaPurchaseAs,
  payAs,
  shareCard,
  sharesOf,
  todaySp,
  transferAs,
  type CardWorld,
} from "../support/cards";
import { shareInputsAs } from "../support/balance";
import { arrangeCard, currentMonth } from "../support/ledger";

// Intent 261206, U5 (BR3.6, BR8.2; NFR2.35, NFR3.40; ADR-018): app.cards_on_account_deleted works
// only inside an account deletion; it ends the shares where the person is the guest and takes her
// out of them and of the transfers, deletes her cards with their shares, payments and transfers,
// and the purchases on them keep their month; a failure undoes everything.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;
let month: string;
let today: string;

function deleteCardsAs(personId: string, fail = false) {
  return asPerson(appServer, personId, async (tx) => {
    await tx`select set_config('app.account_deleting', 'on', true)`;
    const [row] = await tx<{ n: number }[]>`select app.cards_on_account_deleted() as n`;
    if (fail) throw new Error("forced in the middle");
    return row!.n;
  });
}

async function countsOf(cardId: string) {
  const [row] = await admin<
    { cards: number; shares: number; payments: number; transfers: number }[]
  >`
    select (select count(*) from app.card where id = ${cardId})::int as cards,
           (select count(*) from app.card_share where card_id = ${cardId})::int as shares,
           (select count(*) from app.invoice_payment where card_id = ${cardId})::int as payments,
           (select count(*) from app.invoice_transfer where card_id = ${cardId})::int as transfers`;
  return row!;
}

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25 });
  await shareCard(appServer, world.rafa, world.cardId, world.ana);
  month = await currentMonth(admin);
  today = await todaySp(admin);
  await payAs(appServer, world.rafa.person.id, world.cardId, month, {
    amountCents: 100,
    paidOn: today,
  });
  await transferAs(appServer, world.ana.person.id, world.cardId, month, {
    amountCents: 100,
    transferredOn: today,
  });
});

describe("outside an account deletion (NFR2.35 (a))", () => {
  it("is 42501 and changes nothing", async () => {
    await expectDbError(
      asPerson(appServer, world.rafa.person.id, (tx) => tx`select app.cards_on_account_deleted()`),
      "42501",
    );
    expect(await countsOf(world.cardId)).toEqual({
      cards: 1,
      shares: 1,
      payments: 1,
      transfers: 1,
    });
  });
});

describe("inside an account deletion (NFR3.40)", () => {
  it("(a) the owner's deletion takes her cards with shares, payments and transfers; another person's card stays", async () => {
    const anasCard = await arrangeCard(appServer, world.ana.person, { name: "Da Ana" });
    expect(await deleteCardsAs(world.rafa.person.id)).toBe(1);
    expect(await countsOf(world.cardId)).toEqual({
      cards: 0,
      shares: 0,
      payments: 0,
      transfers: 0,
    });
    expect((await countsOf(anasCard)).cards).toBe(1);
  });

  it("(b) Ana's purchases lose the card, keep the invoice month, and her share inputs do not change", async () => {
    const single = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-11-27",
      amountCents: 4_000,
    });
    await casaPurchaseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      purchasedOn: "2026-11-28",
      count: 2,
    });
    const before = await shareInputsAs(appServer, world.ana.person.id, "2026-10", "2027-02");
    const columns = await cardColumnsOf(admin, single);
    await deleteCardsAs(world.rafa.person.id);
    expect(await cardColumnsOf(admin, single)).toEqual({ ...columns, card_id: null });
    expect(columns.invoice_month).toBe("2026-12");
    expect(await shareInputsAs(appServer, world.ana.person.id, "2026-10", "2027-02")).toEqual(
      before,
    );
  });

  it("(c) the guest's deletion ends the share (account-deleted) and takes her out of it and of the transfers", async () => {
    await deleteCardsAs(world.ana.person.id);
    const [share] = await sharesOf(admin, world.cardId);
    expect(share).toMatchObject({
      status: "ended",
      end_reason: "account-deleted",
      guest_person_id: null,
    });
    const [transfer] = await admin<{ guest: string | null; recorder: string | null }[]>`
      select guest_person_id as guest, recorded_by_person_id as recorder
      from app.invoice_transfer where card_id = ${world.cardId}`;
    expect(transfer).toEqual({ guest: null, recorder: null });
    expect((await countsOf(world.cardId)).cards).toBe(1);
  });

  it("(d) a failure forced after it undoes everything", async () => {
    await expect(deleteCardsAs(world.rafa.person.id, true)).rejects.toThrow("forced in the middle");
    expect(await countsOf(world.cardId)).toEqual({
      cards: 1,
      shares: 1,
      payments: 1,
      transfers: 1,
    });
  });

  it("nothing of the person is left that blocks the deletion of her profile", async () => {
    await deleteCardsAs(world.ana.person.id);
    const [row] = await admin<{ n: number }[]>`
      select ((select count(*) from app.card_share
                 where guest_person_id = ${world.ana.person.id}
                    or owner_person_id = ${world.ana.person.id})
            + (select count(*) from app.invoice_transfer
                 where guest_person_id = ${world.ana.person.id}
                    or recorded_by_person_id = ${world.ana.person.id})
            + (select count(*) from app.invoice_payment
                 where recorded_by_person_id = ${world.ana.person.id}))::int as n`;
    expect(row!.n).toBe(0);
  });
});
