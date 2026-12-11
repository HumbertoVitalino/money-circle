import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import {
  arrangeCard,
  arrangePurchase,
  arrangeSeries,
  currentMonth,
  ensureAs,
  installmentsOf,
  occurrencesOf,
  shiftMonth,
} from "../support/ledger";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// NFR3.20–NFR3.22: every restricted function of U4 called as an active member, as a non-member,
// for another organizer and without a session (security-design.md, "Caminhos restritos").
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;
let caio: NamedPerson;
let month: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  month = await currentMonth(admin);
});

/** Ana's shared Casa with Caio as member, an expense category and a series authored by Ana. */
async function arrangeCasa() {
  const casa = await arrangeShared(appServer, ana, "Casa");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${casa.organizerId}, 'Moradia', 'expense', true, 0)`;
  const caioMembershipId = await arrangeMember(admin, casa.organizerId, caio);
  return { ...casa, categoryId, caioMembershipId };
}

const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);
const asNobody = <T>(fn: (tx: TxSql) => Promise<T>) => asAnonymousAuthenticated(appServer, fn);

describe("app.ensure_series_month (BR15.6, BR15.9, NFR3.20)", () => {
  it("writes the occurrences with the series' author when another active member opens the month", async () => {
    const casa = await arrangeCasa();
    const seriesId = await arrangeSeries(admin, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      // The start month's occurrence is the recorded transaction itself (BR15.1).
      startMonth: shiftMonth(month, -1),
    });
    expect(await ensureAs(appServer, caio, casa.organizerId, month)).toBe(1);
    const occurrences = await occurrencesOf(admin, seriesId);
    expect(occurrences.map((o) => [o.month, o.author])).toEqual([[month, casa.ownerMembershipId]]);
  });

  it("refuses a non-member, an organizer of someone else and a caller without session", async () => {
    const casa = await arrangeCasa();
    await refused(ensureAs(appServer, beto, casa.organizerId, month));
    await refused(ensureAs(appServer, caio, ana.space.organizerId, month));
    await refused(
      asNobody((tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${month})`),
    );
  });

  it("refuses a malformed month", async () => {
    const casa = await arrangeCasa();
    await expectDbError(ensureAs(appServer, ana, casa.organizerId, "2026-13"), "22023");
  });

  it("keeps the direct insert of an occurrence or a series with another author refused", async () => {
    const casa = await arrangeCasa();
    const seriesId = await arrangeSeries(admin, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      startMonth: month,
    });
    await refused(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                     occurred_on, author_membership_id, recurring_series_id, occurrence_month)
                   values (${casa.organizerId}, 'expense', 100, ${casa.categoryId}, current_date,
                           ${casa.ownerMembershipId}, ${seriesId}, ${month})`,
      ),
    );
    await refused(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                     day_of_month, start_month, last_materialized_month, author_membership_id)
                   values (${casa.organizerId}, 'expense', 100, ${casa.categoryId}, 1, ${month},
                           ${month}, ${casa.ownerMembershipId})`,
      ),
    );
  });
});

describe("app.write_installments (BR17.6, BR15.9, NFR3.20)", () => {
  async function casaPurchase() {
    const casa = await arrangeCasa();
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    const purchaseId = await arrangePurchase(appServer, ana, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      cardId,
      closingDay: 5,
      totalAmountCents: 10_000,
      installmentCount: 3,
      purchasedOn: `${month}-02`,
    });
    return { casa, cardId, purchaseId };
  }

  it("rewrites the installments with the purchase's author when another member edits it", async () => {
    const { casa, purchaseId } = await casaPurchase();
    await asPerson(appServer, caio.id, async (tx) => {
      await tx`update app.installment_purchase set installment_count = 4 where id = ${purchaseId}`;
      const [row] = await tx`select app.write_installments(${purchaseId}::uuid) as count`;
      expect(row?.count).toBe(4);
    });
    const installments = await installmentsOf(admin, purchaseId);
    expect(installments.map((i) => [i.number, i.amount, i.author])).toEqual([
      [1, 2500, casa.ownerMembershipId],
      [2, 2500, casa.ownerMembershipId],
      [3, 2500, casa.ownerMembershipId],
      [4, 2500, casa.ownerMembershipId],
    ]);
  });

  it("refuses a non-member, a purchase that does not exist and a caller without session", async () => {
    const { purchaseId } = await casaPurchase();
    await refused(
      asPerson(appServer, beto.id, (tx) => tx`select app.write_installments(${purchaseId}::uuid)`),
    );
    await refused(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`select app.write_installments(${randomUUID()}::uuid)`,
      ),
    );
    await refused(asNobody((tx) => tx`select app.write_installments(${purchaseId}::uuid)`));
    expect(await installmentsOf(admin, purchaseId)).toHaveLength(3);
  });

  // Intent 261206, U5 (NFR2.34, app.installment_purchase_card_guard): the closing day is no longer
  // sent; the trigger keeps it, or writes the closing day of a card the caller uses.
  it("lets only a user of the new card change the card; the closing day is the trigger's (BR17.6)", async () => {
    const { purchaseId } = await casaPurchase();
    const caioCard = await arrangeCard(appServer, caio, { closingDay: 20 });
    const betoCard = await arrangeCard(appServer, beto, { closingDay: 12 });
    // Caio edits the total keeping Ana's card: allowed.
    await asPerson(
      appServer,
      caio.id,
      (tx) =>
        tx`update app.installment_purchase set total_amount_cents = 12000 where id = ${purchaseId}`,
    );
    // A closing day sent alone is kept as it was (step 5).
    await asPerson(
      appServer,
      caio.id,
      (tx) =>
        tx`update app.installment_purchase set closing_day_used = 20 where id = ${purchaseId}`,
    );
    // Another person's card, which Caio does not use: refused.
    await refused(
      asPerson(
        appServer,
        caio.id,
        (tx) =>
          tx`update app.installment_purchase set card_id = ${betoCard} where id = ${purchaseId}`,
      ),
    );
    // His own card, with a wrong closing day sent: allowed, with the card's closing day.
    await asPerson(
      appServer,
      caio.id,
      (tx) => tx`update app.installment_purchase set card_id = ${caioCard}, closing_day_used = 5
                 where id = ${purchaseId}`,
    );
    const [row] = await admin`select card_id, closing_day_used, total_amount_cents
                              from app.installment_purchase where id = ${purchaseId}`;
    expect(row).toEqual({ card_id: caioCard, closing_day_used: 20, total_amount_cents: 12000 });
  });
});

describe("app.delete_organizer_ledger (BR18.1, NFR3.21)", () => {
  it("deletes the transactions, series and purchases of the organizer for its active owner only", async () => {
    const casa = await arrangeCasa();
    const seriesId = await arrangeSeries(admin, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      startMonth: month,
    });
    await ensureAs(appServer, ana, casa.organizerId, month);
    const cardId = await arrangeCard(appServer, ana);
    await arrangePurchase(appServer, ana, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      cardId,
      closingDay: 5,
      totalAmountCents: 1_000,
      installmentCount: 2,
      purchasedOn: `${month}-01`,
    });
    const call = (tx: TxSql) => tx`select app.delete_organizer_ledger(${casa.organizerId}::uuid)`;

    await refused(asPerson(appServer, caio.id, call));
    await refused(asPerson(appServer, beto.id, call));
    await refused(asNobody(call));
    await asPerson(appServer, ana.id, call);
    await asPerson(appServer, ana.id, call);

    const [left] = await admin`
      select (select count(*)::int from app.transaction where organizer_id = ${casa.organizerId}) as tx,
             (select count(*)::int from app.recurring_series where id = ${seriesId}) as series,
             (select count(*)::int from app.installment_purchase
                where organizer_id = ${casa.organizerId}) as purchases,
             (select count(*)::int from app.card where id = ${cardId}) as cards`;
    expect(left).toEqual({ tx: 0, series: 0, purchases: 0, cards: 1 });
  });
});

describe("app.delete_my_cards_on_account_deletion (BR18.2, NFR3.22)", () => {
  it("refuses without the account deletion mark, and without a session", async () => {
    const cardId = await arrangeCard(appServer, beto);
    await refused(
      asPerson(appServer, beto.id, (tx) => tx`select app.delete_my_cards_on_account_deletion()`),
    );
    await refused(
      asNobody(async (tx) => {
        await tx`select set_config('app.account_deleting', 'on', true)`;
        return tx`select app.delete_my_cards_on_account_deletion()`;
      }),
    );
    expect(await admin`select 1 from app.card where id = ${cardId}`).toHaveLength(1);
  });

  it("with the mark, deletes only her cards and empties only card_id of the purchases that used them", async () => {
    const casa = await arrangeCasa();
    const anaCard = await arrangeCard(appServer, ana, { closingDay: 5 });
    const caioCard = await arrangeCard(appServer, caio, { closingDay: 7 });
    const purchaseId = await arrangePurchase(appServer, ana, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId: casa.categoryId,
      cardId: anaCard,
      closingDay: 5,
      totalAmountCents: 30_000,
      installmentCount: 3,
      purchasedOn: `${month}-03`,
    });
    const before = await installmentsOf(admin, purchaseId);

    const deleted = await asPerson(appServer, ana.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      const [row] = await tx<{ count: number }[]>`
        select app.delete_my_cards_on_account_deletion() as count`;
      return row!.count;
    });

    expect(deleted).toBeGreaterThanOrEqual(1);
    expect(await admin`select 1 from app.card where person_id = ${ana.id}`).toHaveLength(0);
    expect(await admin`select 1 from app.card where id = ${caioCard}`).toHaveLength(1);
    const [purchase] = await admin`select card_id, closing_day_used, total_amount_cents,
                                          installment_count, author_membership_id
                                   from app.installment_purchase where id = ${purchaseId}`;
    expect(purchase).toEqual({
      card_id: null,
      closing_day_used: 5,
      total_amount_cents: 30_000,
      installment_count: 3,
      author_membership_id: casa.ownerMembershipId,
    });
    expect(await installmentsOf(admin, purchaseId)).toEqual(before);
  });
});
