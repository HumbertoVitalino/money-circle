import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
import {
  answerInviteAs,
  arrangeCardWorld,
  cardColumnsOf,
  casaCardExpenseAs,
  casaPurchaseAs,
  endShareAs,
  inviteAs,
  shareCard,
  type CardWorld,
} from "../support/cards";
import { updateAs } from "../support/ownership";

// Intent 261206, U5 (NFR2.34 (a) to (j); BR1.4, BR1.5, BR3.1, BR3.3, BR3.6, F9): the database
// decides who uses the card and the invoice month, also through the direct API; the account
// deletion and the regeneration of the installments keep the month, and only inside the restricted
// functions.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25 });
});

async function installmentRows(purchaseId: string) {
  return admin<{ id: string; card_id: string | null; closing: number; month: string }[]>`
    select id, card_id, closing_day_used as closing, invoice_month as month
    from app.transaction where installment_purchase_id = ${purchaseId}
    order by installment_number`;
}

describe("(a) and (b): who uses the card", () => {
  it("the owner and the active guest write a purchase on the card; the month follows the closing day", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const mine = await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: "2026-11-25",
    });
    const hers = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-12-28",
    });
    expect(await cardColumnsOf(admin, mine)).toMatchObject({
      card_id: world.cardId,
      closing_day_used: 25,
      invoice_month: "2026-11",
      counting_month: "2026-11-01",
    });
    expect(await cardColumnsOf(admin, hers)).toMatchObject({
      invoice_month: "2027-01",
      counting_month: "2027-01-01",
    });
  });

  it("(a) without a share, with a pending invitation and after the end: 42501, also to change the card", async () => {
    const write = () =>
      casaCardExpenseAs(appServer, world.casa, world.ana, {
        cardId: world.cardId,
        occurredOn: "2026-11-10",
      });
    await expectDbError(write(), SQLSTATE.insufficientPrivilege);
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    await expectDbError(write(), SQLSTATE.insufficientPrivilege);
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, true);
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    await expectDbError(write(), SQLSTATE.insufficientPrivilege);

    const plain = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: null,
      occurredOn: "2026-11-10",
    });
    await expectDbError(
      updateAs(appServer, world.ana, "transaction", plain, { card_id: world.cardId }),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("(b) an archived card refuses a new purchase for the owner and for the guest", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await admin`update app.card set archived_at = now() where id = ${world.cardId}`;
    for (const member of [world.rafa, world.ana]) {
      await expectDbError(
        casaCardExpenseAs(appServer, world.casa, member, {
          cardId: world.cardId,
          occurredOn: "2026-11-10",
        }),
        SQLSTATE.insufficientPrivilege,
      );
    }
  });
});

describe("(c) to (f): the closing day and the month", () => {
  it("(c) values sent for invoice_month or closing_day_used are overwritten", async () => {
    const id = await asPerson(appServer, world.rafa.person.id, async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key, ownership, card_id,
                                     closing_day_used, invoice_month, counting_month)
        values (${world.casa.organizerId}, 'expense', 1000, ${world.casa.categoryId}, '2026-11-10',
                ${world.rafa.membershipId}, gen_random_uuid(), 'split', ${world.cardId},
                3, '2030-01', '2030-01-01')
        returning id`;
      return row!.id;
    });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      closing_day_used: 25,
      invoice_month: "2026-11",
      counting_month: "2026-11-01",
    });
    // No UPDATE privilege on the computed columns.
    await expectDbError(
      updateAs(appServer, world.rafa, "transaction", id, { invoice_month: "2030-01" }),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("(d) a new date recomputes the month with the current closing day; a new closing day alone does not", async () => {
    const id = await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: "2026-11-20",
    });
    await admin`update app.card set closing_day = 10 where id = ${world.cardId}`;
    await updateAs(appServer, world.rafa, "transaction", id, { description: "Mercado" });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      closing_day_used: 25,
      invoice_month: "2026-11",
    });
    await updateAs(appServer, world.rafa, "transaction", id, { occurred_on: "2026-11-21" });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      closing_day_used: 10,
      invoice_month: "2026-12",
      counting_month: "2026-12-01",
    });
  });

  it("(e) another member changes the amount and the date of Ana's purchase without using the card", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const id = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-11-20",
    });
    await updateAs(appServer, world.caio, "transaction", id, { amount_cents: 12_345 });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      card_id: world.cardId,
      invoice_month: "2026-11",
    });
    await updateAs(appServer, world.caio, "transaction", id, { occurred_on: "2026-11-27" });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      card_id: world.cardId,
      invoice_month: "2026-12",
    });
  });

  it("taking the card off by the edit clears the three columns (F9)", async () => {
    const id = await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: "2026-11-28",
    });
    await updateAs(appServer, world.rafa, "transaction", id, { card_id: null });
    expect(await cardColumnsOf(admin, id)).toEqual({
      card_id: null,
      closing_day_used: null,
      invoice_month: null,
      counting_month: "2026-11-01",
    });
  });

  it("(f) the installments keep the months of the schedule, from the purchase's card", async () => {
    const purchase = await casaPurchaseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      purchasedOn: "2026-11-28",
      count: 3,
    });
    const [kept] = await admin<{ closing: number; first: string }[]>`
      select closing_day_used as closing, first_installment_month as first
      from app.installment_purchase where id = ${purchase}`;
    expect(kept).toEqual({ closing: 25, first: "2026-12" });
    const rows = await installmentRows(purchase);
    expect(rows.map((r) => [r.card_id, r.closing, r.month])).toEqual([
      [world.cardId, 25, "2026-12"],
      [world.cardId, 25, "2027-01"],
      [world.cardId, 25, "2027-02"],
    ]);
  });
});

describe("(g) to (j): the restricted paths", () => {
  it("(g) the owner's account deletion keeps every month and closing day of the card's purchases", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const purchase = await casaPurchaseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      purchasedOn: "2026-11-28",
      count: 3,
    });
    const single = await casaCardExpenseAs(appServer, world.casa, world.caio, {
      cardId: null,
      occurredOn: "2026-11-01",
    });
    const hers = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-11-27",
    });
    const before = await cardColumnsOf(admin, hers);
    const beforeRows = await installmentRows(purchase);

    await asPerson(appServer, world.rafa.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.cards_on_account_deleted()`;
    });

    expect(await cardColumnsOf(admin, hers)).toEqual({ ...before, card_id: null });
    expect((await installmentRows(purchase)).map((r) => [r.card_id, r.closing, r.month])).toEqual(
      beforeRows.map((r) => [null, r.closing, r.month]),
    );
    const [kept] = await admin<{ card: string | null; closing: number; first: string }[]>`
      select card_id as card, closing_day_used as closing, first_installment_month as first
      from app.installment_purchase where id = ${purchase}`;
    expect(kept).toEqual({ card: null, closing: 25, first: "2026-12" });
    expect((await cardColumnsOf(admin, single)).card_id).toBeNull();
  });

  it("(h) the deletion mark set by hand does not keep the month: taking the card off clears it", async () => {
    const id = await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: "2026-11-28",
    });
    await asPerson(appServer, world.rafa.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`update app.transaction set card_id = null where id = ${id}`;
    });
    expect(await cardColumnsOf(admin, id)).toMatchObject({
      closing_day_used: null,
      invoice_month: null,
      counting_month: "2026-11-01",
    });
  });

  it("(i) another member edits a purchase in installments: same card, closing day and months, also archived, ended and with a new closing day", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const purchase = await casaPurchaseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      purchasedOn: "2026-11-28",
      count: 3,
    });
    const expected = (await installmentRows(purchase)).map((r) => [r.card_id, r.closing, r.month]);
    const edit = async (description: string) => {
      await asPerson(appServer, world.caio.person.id, async (tx) => {
        await tx`update app.installment_purchase set description = ${description}
                 where id = ${purchase}`;
        await tx`select app.write_installments(${purchase}::uuid)`;
      });
      expect((await installmentRows(purchase)).map((r) => [r.card_id, r.closing, r.month])).toEqual(
        expected,
      );
    };
    await edit("Geladeira");
    await admin`update app.card set archived_at = now() where id = ${world.cardId}`;
    await edit("Geladeira nova");
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    await admin`update app.card set archived_at = null, closing_day = 5 where id = ${world.cardId}`;
    await edit("Geladeira da casa");
  });

  it("(j) the installments mark set by hand skips nothing: a direct installment row is 42501", async () => {
    const purchase = await casaPurchaseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      purchasedOn: "2026-11-10",
      count: 2,
    });
    await expectDbError(
      asPerson(appServer, world.rafa.person.id, async (tx) => {
        await tx`select set_config('app.installments_write', 'on', true)`;
        await tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                              occurred_on, author_membership_id,
                                              installment_purchase_id, installment_number,
                                              ownership)
                 values (${world.casa.organizerId}, 'expense', 100, ${world.casa.categoryId},
                         '2026-11-10', ${world.rafa.membershipId}, ${purchase}, 9, 'split')`;
      }),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("a purchase in installments on another person's card is 42501 (the purchase guard)", async () => {
    await expectDbError(
      casaPurchaseAs(appServer, world.casa, world.caio, {
        cardId: world.cardId,
        purchasedOn: "2026-11-10",
      }),
      SQLSTATE.insufficientPrivilege,
    );
  });
});
