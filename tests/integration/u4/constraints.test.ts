import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, expectDbError, SQLSTATE } from "../support/db";
import { arrangeCard, arrangeSeries } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// entities.md, NFR10.9: the restrictions U4 adds to transaction and the new tables, checked by
// the database itself (written by the migration owner, so only the constraints answer).
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let seriesId: string;
let purchaseId: string;
let cardId: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  seriesId = await arrangeSeries(admin, {
    organizerId: ana.space.organizerId,
    authorMembershipId: ana.space.membershipId,
    categoryId: ana.space.expenseCategoryId,
    startMonth: "2026-01",
  });
  cardId = await arrangeCard(appServer, ana);
  purchaseId = randomUUID();
  await admin`insert into app.installment_purchase (id, organizer_id, total_amount_cents,
                installment_count, card_id, purchased_on, first_installment_month, category_id,
                author_membership_id, closing_day_used, idempotency_key)
              values (${purchaseId}, ${ana.space.organizerId}, 1000, 2, ${cardId}, '2026-01-10',
                      '2026-02', ${ana.space.expenseCategoryId}, ${ana.space.membershipId}, 5,
                      ${randomUUID()})`;
});

type Columns = Record<string, unknown>;

function insertTransaction(columns: Columns) {
  const row: Columns = {
    organizer_id: ana.space.organizerId,
    kind: "expense",
    amount_cents: 100,
    category_id: ana.space.expenseCategoryId,
    occurred_on: "2026-01-10",
    author_membership_id: ana.space.membershipId,
    idempotency_key: randomUUID(),
    ...columns,
  };
  // Intent 261206, U5 (NFR2.34 (3)): an installment row is written only with the mark of
  // app.write_installments, which the migration owner sets here as that function does, so the
  // constraints are the ones that answer.
  return admin.begin(async (tx) => {
    await tx`select set_config('app.installments_write', 'on', true)`;
    await tx`insert into app.transaction ${tx(row)}`;
  });
}

function insertSeries(columns: Columns) {
  const row: Columns = {
    organizer_id: ana.space.organizerId,
    kind: "expense",
    amount_cents: 100,
    category_id: ana.space.expenseCategoryId,
    day_of_month: 10,
    start_month: "2026-01",
    last_materialized_month: "2026-01",
    author_membership_id: ana.space.membershipId,
    ...columns,
  };
  return admin`insert into app.recurring_series ${admin(row)}`;
}

function insertPurchase(columns: Columns) {
  const row: Columns = {
    organizer_id: ana.space.organizerId,
    total_amount_cents: 1000,
    installment_count: 2,
    card_id: cardId,
    purchased_on: "2026-01-10",
    first_installment_month: "2026-02",
    category_id: ana.space.expenseCategoryId,
    author_membership_id: ana.space.membershipId,
    closing_day_used: 5,
    idempotency_key: randomUUID(),
    ...columns,
  };
  return admin`insert into app.installment_purchase ${admin(row)}`;
}

const check = (promise: Promise<unknown>) => expectDbError(promise, SQLSTATE.checkViolation);

describe("transaction (entities.md, NFR9.16)", () => {
  it("accepts an empty key only for an occurrence or an installment", async () => {
    await check(insertTransaction({ idempotency_key: null }));
    await insertTransaction({
      idempotency_key: null,
      recurring_series_id: seriesId,
      occurrence_month: "2026-02",
    });
    await insertTransaction({
      idempotency_key: null,
      installment_purchase_id: purchaseId,
      installment_number: 1,
    });
  });

  it("keeps series and month together, purchase and number together, and never both", async () => {
    await check(insertTransaction({ recurring_series_id: seriesId }));
    await check(insertTransaction({ occurrence_month: "2026-03" }));
    await check(insertTransaction({ installment_purchase_id: purchaseId }));
    await check(insertTransaction({ installment_number: 2 }));
    await check(
      insertTransaction({
        recurring_series_id: seriesId,
        occurrence_month: "2026-04",
        installment_purchase_id: purchaseId,
        installment_number: 2,
      }),
    );
  });

  it("refuses an installment number outside 1 to 24 and a malformed month", async () => {
    for (const number of [0, 25]) {
      await check(
        insertTransaction({ installment_purchase_id: purchaseId, installment_number: number }),
      );
    }
    await check(insertTransaction({ recurring_series_id: seriesId, occurrence_month: "2026-13" }));
  });

  it("allows one occurrence per series and month, and one row per installment number", async () => {
    await insertTransaction({ recurring_series_id: seriesId, occurrence_month: "2026-05" });
    await expectDbError(
      insertTransaction({ recurring_series_id: seriesId, occurrence_month: "2026-05" }),
      SQLSTATE.uniqueViolation,
    );
    await insertTransaction({ installment_purchase_id: purchaseId, installment_number: 2 });
    await expectDbError(
      insertTransaction({ installment_purchase_id: purchaseId, installment_number: 2 }),
      SQLSTATE.uniqueViolation,
    );
  });

  it("refuses a series or a purchase of another organizer", async () => {
    const other = await arrangeNamedPerson(appServer, admin, "o", "Outra");
    await expectDbError(
      insertTransaction({
        organizer_id: other.space.organizerId,
        category_id: other.space.expenseCategoryId,
        author_membership_id: other.space.membershipId,
        recurring_series_id: seriesId,
        occurrence_month: "2026-06",
      }),
      SQLSTATE.foreignKeyViolation,
    );
  });
});

describe("recurring_series (BR15.x, NFR10.9)", () => {
  it.each([
    ["amount_cents", 0],
    ["amount_cents", 1_000_000_000],
    ["day_of_month", 0],
    ["day_of_month", 32],
    ["start_month", "2026-1"],
    ["description", "x".repeat(141)],
    ["kind", "other"],
  ])("refuses %s = %s", async (column, value) => {
    await check(insertSeries({ [column]: value }));
  });

  it("refuses an end month that is not after the start", async () => {
    await check(insertSeries({ end_month: "2026-01" }));
    await insertSeries({ end_month: "2026-02" });
  });

  it("refuses a key repeated by the same author, and an income series (intent 261206 BR4.1)", async () => {
    const key = randomUUID();
    await insertSeries({ idempotency_key: key });
    await expectDbError(insertSeries({ idempotency_key: key }), SQLSTATE.uniqueViolation);
    await check(insertSeries({ kind: "income" }));
  });
});

describe("installment_purchase (BR17.x, NFR10.9)", () => {
  it.each([
    ["installment_count", 1],
    ["installment_count", 25],
    ["total_amount_cents", 1],
    ["total_amount_cents", 1_000_000_000],
    ["first_installment_month", "2026-00"],
    ["kind", "income"],
  ])("refuses %s = %s", async (column, value) => {
    await check(insertPurchase({ [column]: value }));
  });

  it("keeps the closing day check; since U5 the card trigger writes the card's closing day", async () => {
    // Intent 261206, U5 (NFR2.34): the value sent is overwritten before the check.
    for (const sent of [0, 32]) {
      const id = randomUUID();
      await insertPurchase({ id, closing_day_used: sent });
      const [row] = await admin<{ closing: number }[]>`
        select closing_day_used as closing from app.installment_purchase where id = ${id}`;
      expect(row!.closing).toBe(5);
    }
    const [check] = await admin<{ def: string }[]>`
      select pg_get_constraintdef(oid) as def from pg_constraint
      where conrelid = 'app.installment_purchase'::regclass
        and pg_get_constraintdef(oid) like '%closing_day_used%'`;
    expect(check!.def).toMatch(/closing_day_used >= 1.*closing_day_used <= 31/);
  });

  it("refuses less than one cent per installment and a repeated key", async () => {
    await check(insertPurchase({ total_amount_cents: 23, installment_count: 24 }));
    await insertPurchase({ total_amount_cents: 24, installment_count: 24 });
    const key = randomUUID();
    await insertPurchase({ idempotency_key: key });
    await expectDbError(insertPurchase({ idempotency_key: key }), SQLSTATE.uniqueViolation);
  });
});

describe("card (BR16.1)", () => {
  it.each([
    ["name", ""],
    ["name", " Nubank"],
    ["name", "x".repeat(41)],
    ["closing_day", 0],
    ["closing_day", 32],
  ])("refuses %s = %j", async (column, value) => {
    await check(
      admin`insert into app.card ${admin({ person_id: ana.id, name: "Inter", closing_day: 20, [column]: value })}`,
    );
  });

  it("accepts a trimmed name of 40 characters and the days 1 and 31", async () => {
    await admin`insert into app.card (person_id, name, closing_day)
                values (${ana.id}, ${"x".repeat(40)}, 1), (${ana.id}, 'Inter', 31)`;
    const rows = await admin`select 1 from app.card where person_id = ${ana.id}`;
    expect(rows.length).toBeGreaterThanOrEqual(3);
  });
});
