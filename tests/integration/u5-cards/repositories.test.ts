import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCardRepository } from "@/cards/infrastructure/card-repository";
import { createCardShareRepository } from "@/cards/infrastructure/card-share-repository";
import {
  CARD_CONFLICT,
  CARD_INVALID,
  CARD_NOT_FOUND,
  cardsErrorOf,
  CardsRefusedError,
  DATE_FUTURE,
  IDEMPOTENCY_MISMATCH,
} from "@/cards/infrastructure/cards-errors";
import { createInvoiceRecordRepository } from "@/cards/infrastructure/invoice-record-repository";
import {
  createInvoiceRepository,
  InvoiceShapeError,
  parseInvoice,
} from "@/cards/infrastructure/invoice-repository";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { sqlStateOf } from "@/platform/db/errors";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { monthBounds } from "@/shared-kernel/month-ref";
import { adminSql, appServerSql, type TestPerson } from "../support/db";
import {
  arrangeCardWorld,
  cardColumnsOf,
  casaCardExpenseAs,
  type CardWorld,
  shareCard,
  todaySp,
} from "../support/cards";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U5 (Step 7): the Cards repositories and the Ledger changes against the local
// Supabase, through withPersonTransaction exactly as the use cases run them, with each person's
// session: the owner, the active guest, a member without the card and a stranger. The map of
// SQLSTATE of NFR7.25 and the closed parser of contract 13 (NFR2.31).
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;
let month: string;
let today: string;

const as = <T>(person: TestPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CardsRefusedError) return error.error;
    throw error;
  }
  throw new Error("expected a refusal");
}

beforeAll(async () => {
  month = await currentMonth(admin);
  today = await todaySp(admin);
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25, cardName: "Nubank" });
});

afterAll(async () => {
  await closeDatabase();
});

describe("card repository", () => {
  it("creates, changes, archives and restores only the owner's card", async () => {
    const cardId = randomUUID();
    const created = await as(world.rafa.person, (tx) =>
      createCardRepository(tx).insert({
        cardId,
        personId: world.rafa.person.id,
        name: "Inter",
        closingDay: 10,
      }),
    );
    expect(created).toMatchObject({ cardId, name: "Inter", closingDay: 10, archivedAt: null });
    expect(
      await as(world.ana.person, (tx) =>
        createCardRepository(tx).update(cardId, { name: "Meu", closingDay: 2 }),
      ),
    ).toBeNull();
    expect(
      await as(world.rafa.person, (tx) =>
        createCardRepository(tx).update(cardId, { name: "Inter Gold", closingDay: 12 }),
      ),
    ).toMatchObject({ name: "Inter Gold", closingDay: 12 });
    const archived = await as(world.rafa.person, (tx) =>
      createCardRepository(tx).archive(cardId, new Date()),
    );
    expect(archived?.archivedAt).toBeInstanceOf(Date);
    expect(await as(world.rafa.person, (tx) => createCardRepository(tx).closingDayOf(cardId))).toBe(
      null,
    );
    expect(
      (await as(world.rafa.person, (tx) => createCardRepository(tx).restore(cardId)))?.archivedAt,
    ).toBeNull();
  });

  it("refuses another person's card id for a new card's owner (RLS)", async () => {
    const error = await refusal(
      as(world.ana.person, (tx) =>
        createCardRepository(tx).insert({
          cardId: randomUUID(),
          personId: world.rafa.person.id,
          name: "Falso",
          closingDay: 3,
        }),
      ),
    );
    // A row-level security refusal on insert is 42501: NOT_FOUND.
    expect(error).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
  });

  it("myCards: the owner's card with its current invoice, then the active share for the guest", async () => {
    const mine = await as(world.rafa.person, (tx) => createCardRepository(tx).myCards());
    const card = mine.find((c) => c.cardId === world.cardId);
    expect(card).toMatchObject({
      name: "Nubank",
      closingDay: 25,
      archived: false,
      role: "owner",
      shareStatus: null,
      partnerLabel: null,
      invoiceMonth: month,
      invoiceStatus: "open",
    });
    expect(Number.isSafeInteger(card!.invoiceTotalCents)).toBe(true);
    expect(await as(world.ana.person, (tx) => createCardRepository(tx).myCards())).toEqual([]);
  });

  it("closingDayOf answers the owner and the active guest only (NFR2.38)", async () => {
    const world2 = await arrangeCardWorld(appServer, admin, { closingDay: 7 });
    const read = (person: TestPerson) =>
      as(person, (tx) => createCardRepository(tx).closingDayOf(world2.cardId));
    expect(await read(world2.rafa.person)).toBe(7);
    expect(await read(world2.ana.person)).toBeNull();
    await shareCard(appServer, world2.rafa, world2.cardId, world2.ana);
    expect(await read(world2.ana.person)).toBe(7);
    expect(await read(world2.caio.person)).toBeNull();
  });

  it("the reactions are refused outside their event (42501, untranslated)", async () => {
    const is42501 = (error: unknown): boolean => {
      for (let current = error, depth = 0; depth < 4; depth += 1) {
        if (sqlStateOf(current) === "42501") return true;
        current = current instanceof Error ? current.cause : undefined;
      }
      return false;
    };
    await expect(
      as(world.rafa.person, (tx) => createCardRepository(tx).onAccountDeleted()),
    ).rejects.toSatisfy(is42501);
    await expect(
      as(world.rafa.person, (tx) =>
        createCardRepository(tx).onMembershipEnded(world.rafa.membershipId),
      ),
    ).rejects.toSatisfy(is42501);
    expect(await as(world.rafa.person, (tx) => createCardRepository(tx).callerPersonId())).toBe(
      world.rafa.person.id,
    );
  });
});

describe("card share repository", () => {
  it("invites, lists the invitation, answers it, and ends the share", async () => {
    const w = await arrangeCardWorld(appServer, admin);
    const eligible = await as(w.rafa.person, (tx) =>
      createCardShareRepository(tx).eligibleGuests(w.cardId),
    );
    expect(eligible.map((g) => g.personId).sort()).toEqual(
      [w.ana.person.id, w.caio.person.id].sort(),
    );
    expect(Object.keys(eligible[0]!).sort()).toEqual(["displayName", "organizerName", "personId"]);
    await as(w.rafa.person, (tx) =>
      createCardShareRepository(tx).invite(w.cardId, w.ana.person.id),
    );
    const invites = await as(w.ana.person, (tx) => createCardShareRepository(tx).myInvites());
    expect(invites).toEqual([{ cardId: w.cardId, cardName: "Nubank", ownerLabel: "Rafa" }]);
    await as(w.ana.person, (tx) => createCardShareRepository(tx).answer(w.cardId, true));
    expect(await as(w.ana.person, (tx) => createCardShareRepository(tx).myInvites())).toEqual([]);
    await as(w.ana.person, (tx) => createCardShareRepository(tx).end(w.cardId));
    const [share] = await admin<{ status: string; end_reason: string }[]>`
      select status, end_reason from app.card_share where card_id = ${w.cardId}`;
    expect(share).toEqual({ status: "ended", end_reason: "guest-left" });
  });

  it("translates the refusals: NOT_FOUND, CONFLICT", async () => {
    const w = await arrangeCardWorld(appServer, admin);
    const stranger = await arrangeCardWorld(appServer, admin);
    expect(
      await refusal(
        as(w.rafa.person, (tx) =>
          createCardShareRepository(tx).invite(w.cardId, stranger.ana.person.id),
        ),
      ),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
    await as(w.rafa.person, (tx) =>
      createCardShareRepository(tx).invite(w.cardId, w.ana.person.id),
    );
    expect(
      await refusal(
        as(w.rafa.person, (tx) => createCardShareRepository(tx).invite(w.cardId, w.caio.person.id)),
      ),
    ).toEqual({ code: "CONFLICT", reason: CARD_CONFLICT });
    expect(
      await refusal(
        as(w.caio.person, (tx) => createCardShareRepository(tx).answer(w.cardId, true)),
      ),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
    await as(w.rafa.person, (tx) => createCardShareRepository(tx).cancel(w.cardId));
    expect(
      await refusal(as(w.ana.person, (tx) => createCardShareRepository(tx).answer(w.cardId, true))),
    ).toEqual({ code: "CONFLICT", reason: CARD_CONFLICT });
    expect(
      await refusal(
        as(w.ana.person, (tx) => createCardShareRepository(tx).eligibleGuests(w.cardId)),
      ),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
  });

  it("a refusal leaves the person's transaction usable (savepoint)", async () => {
    const w = await arrangeCardWorld(appServer, admin);
    const after = await as(w.caio.person, async (tx) => {
      await refusal(createCardShareRepository(tx).cancel(w.cardId));
      return createCardShareRepository(tx).myInvites();
    });
    expect(after).toEqual([]);
  });
});

describe("invoice and record repositories", () => {
  it("reads the invoice through the closed parser, for the owner and the active guest", async () => {
    const w = await arrangeCardWorld(appServer, admin, { closingDay: 28 });
    await shareCard(appServer, w.rafa, w.cardId, w.ana);
    await casaCardExpenseAs(appServer, w.casa, w.ana, {
      cardId: w.cardId,
      occurredOn: `${month}-02`,
      amountCents: 12_345,
      ownership: "split",
    });
    const owner = await as(w.rafa.person, (tx) =>
      createInvoiceRepository(tx).read(w.cardId, month),
    );
    expect(owner.totalCents).toBe(12_345);
    expect(owner.visibleItems).toHaveLength(1);
    expect(owner.visibleItems[0]).toMatchObject({ amountCents: 12_345, organizerKind: "shared" });
    const guest = await as(w.ana.person, (tx) => createInvoiceRepository(tx).read(w.cardId, month));
    expect(guest.totalCents).toBe(12_345);
    expect(
      await refusal(as(w.caio.person, (tx) => createInvoiceRepository(tx).read(w.cardId, month))),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
    expect(
      await refusal(
        as(w.rafa.person, (tx) => createInvoiceRepository(tx).read(w.cardId, "2026-13")),
      ),
    ).toEqual({ code: "VALIDATION", reason: CARD_INVALID });
  });

  it("records and deletes payments and transfers; repeats by the key; translates 22023", async () => {
    const w = await arrangeCardWorld(appServer, admin);
    await shareCard(appServer, w.rafa, w.cardId, w.ana);
    const key = randomUUID();
    const input = {
      cardId: w.cardId,
      invoiceMonth: month,
      amountCents: 500,
      on: today,
      idempotencyKey: key,
    };
    const first = await as(w.rafa.person, (tx) =>
      createInvoiceRecordRepository(tx).recordPayment(input),
    );
    expect(first).toMatchObject({ replayed: false, overCents: 500 });
    const again = await as(w.rafa.person, (tx) =>
      createInvoiceRecordRepository(tx).recordPayment(input),
    );
    expect(again).toEqual({ ...first, replayed: true });
    expect(
      await refusal(
        as(w.rafa.person, (tx) =>
          createInvoiceRecordRepository(tx).recordPayment({ ...input, amountCents: 501 }),
        ),
      ),
    ).toEqual({
      code: "VALIDATION",
      reason: IDEMPOTENCY_MISMATCH,
      fields: [{ field: "idempotencyKey", reason: IDEMPOTENCY_MISMATCH }],
    });
    const tomorrow = monthBounds(shiftMonth(month, 1)).fromDate;
    expect(
      await refusal(
        as(w.rafa.person, (tx) =>
          createInvoiceRecordRepository(tx).recordPayment({
            ...input,
            idempotencyKey: randomUUID(),
            on: tomorrow,
          }),
        ),
      ),
    ).toMatchObject({ code: "VALIDATION", reason: DATE_FUTURE });
    expect(
      await refusal(
        as(w.ana.person, (tx) =>
          createInvoiceRecordRepository(tx).recordPayment({
            ...input,
            idempotencyKey: randomUUID(),
          }),
        ),
      ),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
    const transfer = await as(w.ana.person, (tx) =>
      createInvoiceRecordRepository(tx).recordTransfer({ ...input, idempotencyKey: randomUUID() }),
    );
    expect(transfer.replayed).toBe(false);
    expect(
      await refusal(
        as(w.rafa.person, (tx) =>
          createInvoiceRecordRepository(tx).deleteTransfer(transfer.recordId),
        ),
      ),
    ).toEqual({ code: "NOT_FOUND", reason: CARD_NOT_FOUND });
    await as(w.ana.person, (tx) =>
      createInvoiceRecordRepository(tx).deleteTransfer(transfer.recordId),
    );
    await as(w.rafa.person, (tx) =>
      createInvoiceRecordRepository(tx).deletePayment(first.recordId),
    );
    const [left] = await admin<{ n: number }[]>`
      select (select count(*) from app.invoice_payment where card_id = ${w.cardId})::int
           + (select count(*) from app.invoice_transfer where card_id = ${w.cardId})::int as n`;
    expect(left!.n).toBe(0);
  });

  it("the parser refuses any other shape", () => {
    const valid = {
      totalCents: 100,
      visibleItems: [],
      notVisibleSumCents: 100,
      guestShareCents: 0,
      guestSharePartial: false,
      waitingOrganizers: [],
      paidCents: 0,
      transferredCents: 0,
      status: "open",
      payments: [],
      transfers: [],
    };
    expect(parseInvoice(valid).totalCents).toBe(100);
    expect(() => parseInvoice({ ...valid, ownerEmail: "x@y" })).toThrow(InvoiceShapeError);
    expect(() => parseInvoice({ ...valid, status: "closed" })).toThrow(InvoiceShapeError);
    expect(() => parseInvoice({ ...valid, totalCents: 1.5 })).toThrow(InvoiceShapeError);
    expect(() => parseInvoice({ ...valid, waitingOrganizers: [{ organizerId: "o" }] })).toThrow(
      InvoiceShapeError,
    );
    expect(() => parseInvoice(null)).toThrow(InvoiceShapeError);
  });

  it("maps every SQLSTATE of NFR7.25 and leaves the others untranslated", () => {
    const pg = (code: string, message = "") => Object.assign(new Error(message), { code });
    expect(cardsErrorOf(pg("42501"))?.code).toBe("NOT_FOUND");
    expect(cardsErrorOf(pg("P0002"))?.code).toBe("NOT_FOUND");
    expect(cardsErrorOf(pg("23505"))?.code).toBe("CONFLICT");
    expect(cardsErrorOf(pg("22023", "date.future"))?.reason).toBe(DATE_FUTURE);
    expect(cardsErrorOf(pg("22023", "x: invalid month"))?.reason).toBe(CARD_INVALID);
    expect(cardsErrorOf(pg("P0003"))).toBeNull();
    expect(cardsErrorOf(new Error("plain"))).toBeNull();
  });
});

describe("ledger repositories with the card (BR3.1, BR3.4; NFR2.37)", () => {
  it("writes a purchase without installments on a shared card; the trigger fills the month", async () => {
    const w = await arrangeCardWorld(appServer, admin, { closingDay: 5 });
    await shareCard(appServer, w.rafa, w.cardId, w.ana);
    const id = randomUUID();
    const row = await as(w.ana.person, (tx) =>
      createTransactionRepository(tx).insertIdempotent({
        transactionId: id,
        organizerId: w.casa.organizerId,
        kind: "expense",
        amountCents: 4_000,
        categoryId: w.casa.categoryId,
        occurredOn: `${month}-20`,
        authorMembershipId: w.ana.membershipId,
        idempotencyKey: randomUUID(),
        ownership: { ownership: "split", ownerMembershipId: null },
        cardId: w.cardId,
      }),
    );
    const next = shiftMonth(month, 1);
    expect(row).toMatchObject({ cardId: w.cardId, invoiceMonth: next });
    expect(await cardColumnsOf(admin, id)).toMatchObject({ counting_month: `${next}-01` });
    // The month readers count it in the invoice month.
    const totals = await as(w.ana.person, async (tx) => ({
      now: await createTransactionRepository(tx).sumByKind({
        organizerId: w.casa.organizerId,
        ...monthBounds(month),
      }),
      next: await createTransactionRepository(tx).sumByKind({
        organizerId: w.casa.organizerId,
        ...monthBounds(next),
      }),
      list: await createTransactionRepository(tx).listBetween({
        organizerId: w.casa.organizerId,
        ...monthBounds(next),
        position: null,
        limit: 10,
      }),
    }));
    expect(totals.now.expenseCents).toBe(0);
    expect(totals.next.expenseCents).toBe(4_000);
    expect(totals.list.map((r) => r.transactionId)).toEqual([id]);
    // Taking the card out clears the month (F9).
    await as(w.ana.person, (tx) =>
      createTransactionRepository(tx).update(id, {
        amountCents: 4_000,
        categoryId: w.casa.categoryId,
        occurredOn: `${month}-20`,
        description: null,
        cardId: null,
      }),
    );
    expect(await cardColumnsOf(admin, id)).toEqual({
      card_id: null,
      closing_day_used: null,
      invoice_month: null,
      counting_month: `${month}-01`,
    });
  });

  it("refuses a card the author does not use (NOT_FOUND through the Ledger map)", async () => {
    const w = await arrangeCardWorld(appServer, admin);
    await expect(
      as(w.caio.person, (tx) =>
        createTransactionRepository(tx).insertIdempotent({
          transactionId: randomUUID(),
          organizerId: w.casa.organizerId,
          kind: "expense",
          amountCents: 100,
          categoryId: w.casa.categoryId,
          occurredOn: `${month}-01`,
          authorMembershipId: w.caio.membershipId,
          idempotencyKey: randomUUID(),
          ownership: { ownership: "split", ownerMembershipId: null },
          cardId: w.cardId,
        }),
      ),
    ).rejects.toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("a purchase in installments on the guest's shared card: the closing day is the trigger's", async () => {
    const w = await arrangeCardWorld(appServer, admin, { closingDay: 11 });
    await shareCard(appServer, w.rafa, w.cardId, w.ana);
    const purchaseId = randomUUID();
    await as(w.ana.person, async (tx) => {
      const repo = createInstallmentPurchaseRepository(tx);
      const created = await repo.insertIdempotent({
        purchaseId,
        organizerId: w.casa.organizerId,
        totalAmountCents: 3_000,
        installmentCount: 3,
        cardId: w.cardId,
        purchasedOn: `${month}-01`,
        firstInstallmentMonth: month,
        categoryId: w.casa.categoryId,
        description: null,
        authorMembershipId: w.ana.membershipId,
        closingDayUsed: 99,
        idempotencyKey: randomUUID(),
        ownership: { ownership: "split", ownerMembershipId: null },
      });
      expect(created?.closingDayUsed).toBe(11);
      expect(await repo.writeInstallments(purchaseId)).toBe(3);
    });
    const [row] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.transaction
      where installment_purchase_id = ${purchaseId} and card_id = ${w.cardId} and closing_day_used = 11`;
    expect(row!.n).toBe(3);
  });

  it("the export carries the card's name only for who reads the card (NFR2.37)", async () => {
    const w = await arrangeCardWorld(appServer, admin, { cardName: "Visa" });
    await shareCard(appServer, w.rafa, w.cardId, w.ana);
    await casaCardExpenseAs(appServer, w.casa, w.ana, {
      cardId: w.cardId,
      occurredOn: `${month}-01`,
      ownership: "split",
    });
    const exportAs = (person: TestPerson) =>
      as(person, (tx) =>
        createTransactionRepository(tx).listForExport({
          organizerIds: [w.casa.organizerId],
          ...{
            fromDate: monthBounds(month).fromDate,
            toDate: monthBounds(shiftMonth(month, 1)).toDate,
          },
        }),
      );
    expect((await exportAs(w.rafa.person)).map((r) => r.cardName)).toEqual(["Visa"]);
    expect((await exportAs(w.caio.person)).map((r) => r.cardName)).toEqual([null]);
  });
});
