import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCardRepository } from "@/cards/infrastructure/card-repository";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import { arrangePurchase } from "../support/ledger";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// BR16.2, BR16.3, NFR3.18: the card repository against the local Supabase. The card's name only
// goes back to its owner; an archived card leaves the active list and stays in its purchases.
// Intent 261206, U5: the cards moved from Account to the Cards module; without a share, the
// rules of U4 still hold through its repository (app.my_cards in place of listMine).
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let caio: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
});

afterAll(async () => {
  await closeDatabase();
});

const cardsOf = (session: PersonSession) =>
  withPersonTransaction(session, async (tx) => createCardRepository(tx).myCards());

async function createAnaCard(name: string, closingDay = 5) {
  return withPersonTransaction(ana, (tx) =>
    createCardRepository(tx).insert({ cardId: randomUUID(), personId: ana.id, name, closingDay }),
  );
}

describe("cards are only of their owner (BR16.2, NFR3.18)", () => {
  it("returns the card's name only to its owner, never through a shared purchase", async () => {
    const name = `Cartão secreto ${randomUUID().slice(0, 6)}`;
    const card = await createAnaCard(name);
    const casa = await arrangeShared(appServer, ana, "Casa");
    const categoryId = randomUUID();
    await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                values (${categoryId}, ${casa.organizerId}, 'Casa', 'expense', true, 0)`;
    await arrangeMember(admin, casa.organizerId, caio);
    const purchaseId = await arrangePurchase(appServer, ana, {
      organizerId: casa.organizerId,
      authorMembershipId: casa.ownerMembershipId,
      categoryId,
      cardId: card.cardId,
      closingDay: 5,
      totalAmountCents: 150_000,
      installmentCount: 10,
      purchasedOn: "2026-11-10",
    });

    expect((await cardsOf(ana)).map((c) => c.name)).toContain(name);
    const seenByCaio = await withPersonTransaction(caio, async (tx) => ({
      card: await createCardRepository(tx).closingDayOf(card.cardId),
      list: await createCardRepository(tx).myCards(),
      renamed: await createCardRepository(tx).update(card.cardId, {
        name: "Invasor",
        closingDay: 5,
      }),
      purchase: await createInstallmentPurchaseRepository(tx).findWithInstallments(purchaseId),
    }));
    expect(seenByCaio.card).toBeNull();
    expect(seenByCaio.list).toEqual([]);
    expect(seenByCaio.renamed).toBeNull();
    expect(seenByCaio.purchase?.purchase.cardId).toBe(card.cardId);
    expect(seenByCaio.purchase?.installments).toHaveLength(10);
    expect(JSON.stringify(seenByCaio)).not.toContain(name);
  });
});

describe("archive, restore, rename and closing day (BR16.1, BR16.3)", () => {
  it("an archived card stays archived in the list and still linked to its purchases", async () => {
    const card = await createAnaCard("Inter", 20);
    const purchaseId = await arrangePurchase(appServer, ana, {
      organizerId: ana.space.organizerId,
      authorMembershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
      cardId: card.cardId,
      closingDay: 20,
      totalAmountCents: 3_000,
      installmentCount: 3,
      purchasedOn: "2026-11-21",
    });
    const archived = await withPersonTransaction(ana, (tx) =>
      createCardRepository(tx).archive(card.cardId, new Date()),
    );
    expect(archived?.archivedAt).toBeInstanceOf(Date);
    const listed = (await cardsOf(ana)).find((c) => c.cardId === card.cardId);
    expect(listed?.archived).toBe(true);
    const [purchase] = await admin`select card_id from app.installment_purchase
                                   where id = ${purchaseId}`;
    expect(purchase?.card_id).toBe(card.cardId);

    const restored = await withPersonTransaction(ana, (tx) =>
      createCardRepository(tx).restore(card.cardId),
    );
    expect(restored?.archivedAt).toBeNull();
  });

  it("renames and changes the closing day of her own card", async () => {
    const card = await createAnaCard("Velho", 5);
    const changed = await withPersonTransaction(ana, async (tx) => {
      const cards = createCardRepository(tx);
      await cards.update(card.cardId, { name: "Novo", closingDay: 5 });
      return cards.update(card.cardId, { name: "Novo", closingDay: 31 });
    });
    expect(changed).toMatchObject({ name: "Novo", closingDay: 31, archivedAt: null });
  });
});
