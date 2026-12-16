import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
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
  shiftMonth,
} from "../support/ledger";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// NFR3.17–NFR3.19, BR16.2, BR18.3: Row Level Security of transaction, recurring_series and
// installment_purchase against a non-member in the four operations, and of card against another
// person, with three real people: Ana (owner of Casa), Caio (member of Casa) and Beto (outside).
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;
let caio: NamedPerson;
let casa: { organizerId: string; ownerMembershipId: string; categoryId: string };
let seriesId: string;
let purchaseId: string;
let anaCard: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  const shared = await arrangeShared(appServer, ana, "Casa");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${shared.organizerId}, 'Moradia', 'expense', true, 0)`;
  casa = { ...shared, categoryId };
  await arrangeMember(admin, casa.organizerId, caio);
  const month = await currentMonth(admin);
  seriesId = await arrangeSeries(admin, {
    organizerId: casa.organizerId,
    authorMembershipId: casa.ownerMembershipId,
    categoryId,
    // The start month's occurrence is the recorded transaction itself (BR15.1): ensuring the
    // current month writes one occurrence.
    startMonth: shiftMonth(month, -1),
  });
  await ensureAs(appServer, ana, casa.organizerId, month);
  anaCard = await arrangeCard(appServer, ana, { name: "Cartão da Ana", closingDay: 5 });
  purchaseId = await arrangePurchase(appServer, ana, {
    organizerId: casa.organizerId,
    authorMembershipId: casa.ownerMembershipId,
    categoryId,
    cardId: anaCard,
    closingDay: 5,
    totalAmountCents: 150_000,
    installmentCount: 10,
    purchasedOn: `${month}-10`,
  });
});

const asBeto = <T>(fn: (tx: TxSql) => Promise<T>) => asPerson(appServer, beto.id, fn);
const rlsRefused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);

describe("a non-member against Casa (NFR3.19)", () => {
  it("reads no transaction, series or purchase of Casa", async () => {
    await asBeto(async (tx) => {
      for (const table of ["transaction", "recurring_series", "installment_purchase"]) {
        const rows = await tx.unsafe(`select 1 from app.${table} where organizer_id = $1`, [
          casa.organizerId,
        ]);
        expect(rows, table).toHaveLength(0);
      }
    });
  });

  it("cannot insert a transaction, a series or a purchase in Casa", async () => {
    const betoMembership = beto.space.membershipId;
    await rlsRefused(
      asBeto(
        (tx) => tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                                occurred_on, author_membership_id, idempotency_key)
                   values (${casa.organizerId}, 'expense', 100, ${casa.categoryId}, current_date,
                           ${betoMembership}, ${randomUUID()})`,
      ),
    );
    await rlsRefused(
      asBeto(
        (tx) => tx`insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                                                     day_of_month, start_month,
                                                     last_materialized_month, author_membership_id)
                   values (${casa.organizerId}, 'expense', 100, ${casa.categoryId}, 1, '2026-01',
                           '2026-01', ${casa.ownerMembershipId})`,
      ),
    );
    const betoCard = await arrangeCard(appServer, beto);
    await rlsRefused(
      asBeto(
        (tx) => tx`insert into app.installment_purchase (organizer_id, total_amount_cents,
                     installment_count, card_id, purchased_on, first_installment_month,
                     category_id, author_membership_id, closing_day_used, idempotency_key)
                   values (${casa.organizerId}, 1000, 2, ${betoCard}, current_date, '2026-01',
                           ${casa.categoryId}, ${casa.ownerMembershipId}, 5, ${randomUUID()})`,
      ),
    );
  });

  it("changes and deletes nothing of Casa", async () => {
    await asBeto(async (tx) => {
      const updates = [
        await tx`update app.transaction set amount_cents = 1 where organizer_id = ${casa.organizerId}`,
        await tx`update app.recurring_series set amount_cents = 1 where id = ${seriesId}`,
        await tx`update app.installment_purchase set description = 'x' where id = ${purchaseId}`,
      ];
      expect(updates.map((u) => u.count)).toEqual([0, 0, 0]);
      const deletes = [
        await tx`delete from app.transaction where organizer_id = ${casa.organizerId}`,
        await tx`delete from app.recurring_series where id = ${seriesId}`,
        await tx`delete from app.installment_purchase where id = ${purchaseId}`,
      ];
      expect(deletes.map((d) => d.count)).toEqual([0, 0, 0]);
    });
    const [counts] = await admin`
      select (select count(*)::int from app.transaction where organizer_id = ${casa.organizerId}) as tx,
             (select amount_cents from app.recurring_series where id = ${seriesId}) as amount,
             (select description from app.installment_purchase where id = ${purchaseId}) as description`;
    expect(counts).toEqual({ tx: 11, amount: 200_000, description: null });
  });
});

describe("cards are only of their owner (NFR3.18, BR16.2)", () => {
  it("another person reads, changes and deletes no card of Ana, nor writes one in her name", async () => {
    await asBeto(async (tx) => {
      expect(await tx`select 1 from app.card where person_id = ${ana.id}`).toHaveLength(0);
      const renamed = await tx`update app.card set name = 'Invasor' where id = ${anaCard}`;
      expect(renamed.count).toBe(0);
    });
    await rlsRefused(
      asBeto(
        (tx) => tx`insert into app.card (person_id, name, closing_day)
                   values (${ana.id}, 'Falso', 10)`,
      ),
    );
    await rlsRefused(asBeto((tx) => tx`delete from app.card where id = ${anaCard}`));
    const [card] = await admin`select name from app.card where id = ${anaCard}`;
    expect(card?.name).toBe("Cartão da Ana");
  });

  it("the second member of Casa sees the purchase's opaque card id but never the card", async () => {
    await asPerson(appServer, caio.id, async (tx) => {
      expect(await tx`select 1 from app.card where id = ${anaCard}`).toHaveLength(0);
      const [purchase] = await tx`select card_id, closing_day_used
                                  from app.installment_purchase where id = ${purchaseId}`;
      expect(purchase).toEqual({ card_id: anaCard, closing_day_used: 5 });
    });
  });

  it("the owner deletes no card directly, even her own (BR16.3)", async () => {
    await rlsRefused(
      asPerson(appServer, ana.id, (tx) => tx`delete from app.card where id = ${anaCard}`),
    );
  });

  it("an active member of Casa reads its series and purchases", async () => {
    await asPerson(appServer, caio.id, async (tx) => {
      expect(await tx`select 1 from app.recurring_series where id = ${seriesId}`).toHaveLength(1);
      expect(
        await tx`select 1 from app.transaction where installment_purchase_id = ${purchaseId}`,
      ).toHaveLength(10);
    });
  });
});
