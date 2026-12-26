import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { deleteOrganizerFor } from "@/app/_server/organizer-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { eventBus } from "@/platform/events/registry";
import { adminSql, appServerSql, asPerson } from "../support/db";
import {
  arrangeCard,
  arrangePurchase,
  arrangeSeries,
  currentMonth,
  ensureAs,
  shiftMonth,
} from "../support/ledger";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// BR18.1, BR18.2, NFR1.16, NFR9.21: the Ledger reactions to OrganizerDeleted and AccountDeleted,
// published through the U1 mechanism (the real registry, in the person's transaction).
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

async function casaOf(owner: NamedPerson) {
  const casa = await arrangeShared(appServer, owner, "Casa");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${casa.organizerId}, 'Moradia', 'expense', true, 0)`;
  return { ...casa, categoryId };
}

async function countsOf(organizerId: string) {
  const [row] = await admin`
    select (select count(*)::int from app.transaction where organizer_id = ${organizerId}) as tx,
           (select count(*)::int from app.recurring_series where organizer_id = ${organizerId}) as series,
           (select count(*)::int from app.installment_purchase
              where organizer_id = ${organizerId}) as purchases,
           (select count(*)::int from app.category where organizer_id = ${organizerId}) as categories,
           (select count(*)::int from app.organizer where id = ${organizerId}) as organizers`;
  return row;
}

async function fill(
  owner: NamedPerson,
  casa: { organizerId: string; ownerMembershipId: string; categoryId: string },
  month: string,
) {
  await arrangeSeries(admin, {
    organizerId: casa.organizerId,
    authorMembershipId: casa.ownerMembershipId,
    categoryId: casa.categoryId,
    startMonth: shiftMonth(month, -2),
  });
  await ensureAs(appServer, owner, casa.organizerId, month);
  const cardId = await arrangeCard(appServer, owner, { closingDay: 5 });
  const purchaseId = await arrangePurchase(appServer, owner, {
    organizerId: casa.organizerId,
    authorMembershipId: casa.ownerMembershipId,
    categoryId: casa.categoryId,
    cardId,
    closingDay: 5,
    totalAmountCents: 30_000,
    installmentCount: 3,
    purchasedOn: `${month}-01`,
  });
  await asPerson(
    appServer,
    owner.id,
    (tx) => tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                 occurred_on, author_membership_id, idempotency_key)
               values (${casa.organizerId}, 'expense', 999, ${casa.categoryId}, current_date,
                       ${casa.ownerMembershipId}, ${randomUUID()})`,
  );
  return { cardId, purchaseId };
}

describe("OrganizerDeleted, Ledger (U4) (BR18.1)", () => {
  it("deletes the organizer with its transactions, series and purchases, after Categories", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    const casa = await casaOf(ana);
    const month = await currentMonth(admin);
    const { cardId } = await fill(ana, casa, month);
    expect((await countsOf(casa.organizerId))?.tx).toBeGreaterThan(0);

    const result = await deleteOrganizerFor(ana, { organizerId: casa.organizerId });

    expect(result).toEqual({ ok: true, value: { organizerId: casa.organizerId } });
    expect(await countsOf(casa.organizerId)).toEqual({
      tx: 0,
      series: 0,
      purchases: 0,
      categories: 0,
      organizers: 0,
    });
    // The card is the person's, not the organizer's.
    expect(await admin`select 1 from app.card where id = ${cardId}`).toHaveLength(1);
    // Repeating finds no membership and answers NOT_FOUND, without error.
    expect(await deleteOrganizerFor(ana, { organizerId: casa.organizerId })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("deletes an organizer with 5.000 transactions, 30 series, 50 purchases and 10 members in up to 5 s (NFR1.16)", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    const casa = await casaOf(ana);
    const month = await currentMonth(admin);
    for (let i = 0; i < 9; i += 1) {
      const member = await arrangeNamedPerson(appServer, admin, `m${i}`, `Membro ${i}`);
      await arrangeMember(admin, casa.organizerId, member);
    }
    await admin`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key)
      select ${casa.organizerId}, 'expense', 100, ${casa.categoryId},
             current_date - (g % 700), ${casa.ownerMembershipId}, gen_random_uuid()
      from generate_series(1, 5000) as g`;
    for (let i = 0; i < 30; i += 1) {
      await arrangeSeries(admin, {
        organizerId: casa.organizerId,
        authorMembershipId: casa.ownerMembershipId,
        categoryId: casa.categoryId,
        startMonth: shiftMonth(month, -6),
      });
    }
    await ensureAs(appServer, ana, casa.organizerId, month);
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    for (let i = 0; i < 50; i += 1) {
      await arrangePurchase(appServer, ana, {
        organizerId: casa.organizerId,
        authorMembershipId: casa.ownerMembershipId,
        categoryId: casa.categoryId,
        cardId,
        closingDay: 5,
        totalAmountCents: 120_000,
        installmentCount: 12,
        purchasedOn: `${month}-01`,
      });
    }
    await admin.unsafe("vacuum analyze app.transaction");

    const started = performance.now();
    const result = await deleteOrganizerFor(ana, { organizerId: casa.organizerId });
    const ms = performance.now() - started;

    expect(result.ok).toBe(true);
    expect(ms).toBeLessThan(5_000);
    expect((await countsOf(casa.organizerId))?.tx).toBe(0);
  });
});

describe("AccountDeleted, Ledger (U4) (BR18.2)", () => {
  const publishAccountDeleted = (session: PersonSession) =>
    withPersonTransaction(session, (tx) =>
      eventBus.publish(tx, createEvent("AccountDeleted", { personId: session.personId })),
    );

  it("deletes her cards and Pessoal; the shared purchases stay without a card and the totals do not change", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    const beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
    const month = await currentMonth(admin);
    // Pessoal with a series, a purchase and a transaction.
    const pessoal = {
      organizerId: ana.space.organizerId,
      ownerMembershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
    };
    await fill(ana, pessoal, month);
    // Casa, shared with Beto, with a purchase on Ana's card.
    const casa = await casaOf(ana);
    await arrangeMember(admin, casa.organizerId, beto);
    const { purchaseId } = await fill(ana, casa, month);
    const totalsBefore = await admin`select sum(amount_cents)::int as total, count(*)::int as rows
                                     from app.transaction where organizer_id = ${casa.organizerId}`;

    await publishAccountDeleted(ana);

    expect(await countsOf(pessoal.organizerId)).toEqual({
      tx: 0,
      series: 0,
      purchases: 0,
      categories: 0,
      organizers: 0,
    });
    expect(await admin`select 1 from app.card where person_id = ${ana.id}`).toHaveLength(0);
    const [purchase] = await admin`select card_id, closing_day_used, installment_count
                                   from app.installment_purchase where id = ${purchaseId}`;
    expect(purchase).toEqual({ card_id: null, closing_day_used: 5, installment_count: 3 });
    const totalsAfter = await admin`select sum(amount_cents)::int as total, count(*)::int as rows
                                    from app.transaction where organizer_id = ${casa.organizerId}`;
    expect(totalsAfter).toEqual(totalsBefore);
    // Her rows in Casa point to the ended membership, shown as "ex-membro" (AC6.2.2).
    const [author] = await admin`select m.status from app.installment_purchase p
                                 join app.membership m on m.id = p.author_membership_id
                                 where p.id = ${purchaseId}`;
    expect(author?.status).toBe("ended");

    // Publishing again finds nothing to do, without error.
    await publishAccountDeleted(ana);
    expect(
      await admin`select 1 from app.installment_purchase where id = ${purchaseId}`,
    ).toHaveLength(1);
  });
});
