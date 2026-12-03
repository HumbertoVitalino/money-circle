import { randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createInstallmentPurchaseRepository,
  type NewPurchase,
} from "@/ledger/infrastructure/installment-purchase-repository";
import {
  buildSeriesBehindQuery,
  createRecurringSeriesRepository,
} from "@/ledger/infrastructure/recurring-series-repository";
import {
  buildSumByKindQuery,
  buildSumByMonthQuery,
  createTransactionRepository,
} from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, expectDbError, SQLSTATE } from "../support/db";
import { arrangeCard, arrangeSeries, ensureAs } from "../support/ledger";
import { arrangeNamedPerson, arrangeShared, type NamedPerson } from "../support/organizers";

// NFR1.14, NFR1.15, NFR9.16, NFR9.18, NFR10.9: the U4 Drizzle repositories against the local
// Supabase, with the volumes of the NFR design inserted in bulk by the migration owner.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
});

afterAll(async () => {
  await closeDatabase();
});

const asAna = <T>(work: (tx: PersonTx) => Promise<T>) => withPersonTransaction(ana.id, work);

function newPurchase(cardId: string, key: string, total = 240_000): NewPurchase {
  return {
    purchaseId: randomUUID(),
    organizerId: ana.space.organizerId,
    totalAmountCents: total,
    installmentCount: 24,
    cardId,
    purchasedOn: "2026-11-10",
    firstInstallmentMonth: "2026-12",
    categoryId: ana.space.expenseCategoryId,
    description: null,
    authorMembershipId: ana.space.membershipId,
    closingDayUsed: 5,
    idempotencyKey: key,
  };
}

describe("a resend with the same key never duplicates (NFR9.16)", () => {
  it("transaction: same key with the same or other data returns null and keeps one row", async () => {
    const key = randomUUID();
    const input = {
      transactionId: randomUUID(),
      organizerId: ana.space.organizerId,
      kind: "income" as const,
      amountCents: 400_000,
      categoryId: ana.space.incomeCategoryId,
      occurredOn: "2026-11-05",
      authorMembershipId: ana.space.membershipId,
      idempotencyKey: key,
      description: "Salário de novembro",
    };
    const result = await asAna(async (tx) => {
      const transactions = createTransactionRepository(tx);
      const first = await transactions.insertIdempotent(input);
      const same = await transactions.insertIdempotent({ ...input, transactionId: randomUUID() });
      const other = await transactions.insertIdempotent({
        ...input,
        transactionId: randomUUID(),
        amountCents: 1,
      });
      const stored = await transactions.findByIdempotencyKey(ana.space.membershipId, key);
      return { first, same, other, stored };
    });
    expect(result.first).toMatchObject({ kind: "income", description: "Salário de novembro" });
    expect(result.same).toBeNull();
    expect(result.other).toBeNull();
    expect(result.stored).toMatchObject({ amountCents: 400_000, occurredOn: "2026-11-05" });
    expect(await admin`select 1 from app.transaction where idempotency_key = ${key}`).toHaveLength(
      1,
    );
  });

  it("series: the same key returns null and keeps one series", async () => {
    const key = randomUUID();
    const input = {
      seriesId: randomUUID(),
      organizerId: ana.space.organizerId,
      kind: "expense" as const,
      amountCents: 200_000,
      categoryId: ana.space.expenseCategoryId,
      description: "Aluguel",
      dayOfMonth: 10,
      startMonth: "2026-11",
      authorMembershipId: ana.space.membershipId,
      idempotencyKey: key,
    };
    const result = await asAna(async (tx) => {
      const series = createRecurringSeriesRepository(tx);
      const first = await series.insertIdempotent(input);
      const again = await series.insertIdempotent({
        ...input,
        seriesId: randomUUID(),
        amountCents: 1,
      });
      const stored = await series.findByIdempotencyKey(ana.space.membershipId, key);
      return { first, again, stored };
    });
    expect(result.first).toMatchObject({ lastMaterializedMonth: "2026-11", endMonth: null });
    expect(result.again).toBeNull();
    expect(result.stored?.amountCents).toBe(200_000);
    expect(
      await admin`select 1 from app.recurring_series where idempotency_key = ${key}`,
    ).toHaveLength(1);
  });

  it("purchase in 24x: the same key returns null and keeps 24 installments", async () => {
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    const key = randomUUID();
    const first = newPurchase(cardId, key);
    const result = await asAna(async (tx) => {
      const purchases = createInstallmentPurchaseRepository(tx);
      const inserted = await purchases.insertIdempotent(first);
      const written = await purchases.writeInstallments(first.purchaseId);
      const again = await purchases.insertIdempotent({
        ...newPurchase(cardId, key, 1_000),
      });
      return { inserted, written, again };
    });
    expect(result.inserted?.purchaseId).toBe(first.purchaseId);
    expect(result.written).toBe(24);
    expect(result.again).toBeNull();
    expect(
      await admin`select 1 from app.transaction where installment_purchase_id = ${first.purchaseId}`,
    ).toHaveLength(24);
  });
});

describe("deleting a purchase leaves no installment behind (NFR9.18)", () => {
  it("deletes the purchase with every installment, and the database refuses an orphan", async () => {
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    const purchase = newPurchase(cardId, randomUUID());
    await asAna(async (tx) => {
      const purchases = createInstallmentPurchaseRepository(tx);
      await purchases.insertIdempotent(purchase);
      await purchases.writeInstallments(purchase.purchaseId);
    });
    await expectDbError(
      admin`delete from app.installment_purchase where id = ${purchase.purchaseId}`,
      SQLSTATE.foreignKeyViolation,
    );
    const deleted = await asAna((tx) =>
      createInstallmentPurchaseRepository(tx).delete(purchase.purchaseId),
    );
    expect(deleted).toBe(true);
    expect(
      await admin`select 1 from app.transaction where installment_purchase_id = ${purchase.purchaseId}`,
    ).toHaveLength(0);
    expect(
      await asAna((tx) => createInstallmentPurchaseRepository(tx).delete(purchase.purchaseId)),
    ).toBe(false);
  });
});

describe("volume: 10.000 transactions (NFR1.14, NFR1.15, NFR10.9)", () => {
  const MONTH_DATES = Array.from(
    { length: 28 },
    (_, i) => `2025-03-${String(i + 1).padStart(2, "0")}`,
  );
  // Three years of history (2023 to 2025) around March 2025.
  const OTHER_DATES = Array.from({ length: 36 }, (_, i) => {
    const year = 2023 + Math.floor(i / 12);
    return `${year}-${String((i % 12) + 1).padStart(2, "0")}`;
  })
    .filter((month) => month !== "2025-03")
    .flatMap((month) =>
      Array.from({ length: 28 }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
    );
  const period = () => ({
    organizerId: ana.space.organizerId,
    fromDate: "2025-03-01",
    toDate: "2025-04-01",
  });
  const sixMonths = () => ({
    organizerId: ana.space.organizerId,
    fromDate: "2025-02-01",
    toDate: "2025-08-01",
  });

  beforeAll(async () => {
    const seed = async (count: number, dates: string[], kind: "expense" | "income") => {
      const category =
        kind === "expense" ? ana.space.expenseCategoryId : ana.space.incomeCategoryId;
      await admin`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key, created_at)
        select ${ana.space.organizerId}, ${kind}, 100, ${category},
               (${dates}::date[])[1 + (g % ${dates.length})],
               ${ana.space.membershipId}, gen_random_uuid(), now() - (g || ' seconds')::interval
        from generate_series(1, ${count}) as g`;
    };
    // March 2025: 900 expenses and 100 incomes (1.000 in the month); 9.000 in the other months.
    await seed(900, MONTH_DATES, "expense");
    await seed(100, MONTH_DATES, "income");
    await seed(9_000, OTHER_DATES, "expense");
    // Marks in March: a series from January and a 24x purchase of March.
    await arrangeSeries(admin, {
      organizerId: ana.space.organizerId,
      authorMembershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
      startMonth: "2025-01",
      amountCents: 1_000,
    });
    await ensureAs(appServer, ana, ana.space.organizerId, "2025-07");
    const cardId = await arrangeCard(appServer, ana, { closingDay: 31 });
    await asAna(async (tx) => {
      const purchases = createInstallmentPurchaseRepository(tx);
      const purchase = {
        ...newPurchase(cardId, randomUUID()),
        purchasedOn: "2025-03-02",
        closingDayUsed: 31,
      };
      await purchases.insertIdempotent(purchase);
      await purchases.writeInstallments(purchase.purchaseId);
    });
    // Another organizer with its own history and series, as in a database with many people.
    const casa = await arrangeShared(appServer, ana, "Casa");
    const categoryId = randomUUID();
    await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                values (${categoryId}, ${casa.organizerId}, 'Moradia', 'expense', true, 0)`;
    await admin`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key)
      select ${casa.organizerId}, 'expense', 100, ${categoryId},
             (${OTHER_DATES}::date[])[1 + (g % ${OTHER_DATES.length})],
             ${casa.ownerMembershipId}, gen_random_uuid()
      from generate_series(1, 30000) as g`;
    await admin`
      insert into app.recurring_series (organizer_id, kind, amount_cents, category_id, day_of_month,
                                        start_month, last_materialized_month, author_membership_id)
      select ${casa.organizerId}, 'expense', 100, ${categoryId}, 1, '2025-01', '2025-01',
             ${casa.ownerMembershipId}
      from generate_series(1, 2000)`;
    await admin.unsafe("vacuum analyze app.transaction");
    await admin.unsafe("vacuum analyze app.recurring_series");
    await admin.unsafe("vacuum analyze app.installment_purchase");
  });

  async function median(work: () => Promise<unknown>): Promise<number> {
    await work(); // warm the connection and the plan cache
    const timings: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const started = performance.now();
      await work();
      timings.push(performance.now() - started);
    }
    return timings.sort((x, y) => x - y)[2]!;
  }

  it("sums the month by kind in up to 100 ms", async () => {
    const totals = await asAna((tx) => createTransactionRepository(tx).sumByKind(period()));
    // 900 × 100 + the March occurrence (1.000) + the first installment (10.000); 100 × 100.
    expect(totals).toEqual({ expenseCents: 90_000 + 1_000 + 10_000, incomeCents: 10_000 });
    expect(
      await median(() => asAna((tx) => createTransactionRepository(tx).sumByKind(period()))),
    ).toBeLessThan(100);
  });

  it("sums six months in one grouped query in up to 300 ms", async () => {
    const rows = await asAna((tx) => createTransactionRepository(tx).sumByMonth(sixMonths()));
    expect(rows.map((r) => r.month)).toEqual([
      "2025-02",
      "2025-03",
      "2025-04",
      "2025-05",
      "2025-06",
      "2025-07",
    ]);
    expect(
      await median(() => asAna((tx) => createTransactionRepository(tx).sumByMonth(sixMonths()))),
    ).toBeLessThan(300);
  });

  it("lists the month with the marks in up to 300 ms", async () => {
    const page = await asAna((tx) =>
      createTransactionRepository(tx).listBetween({ ...period(), position: null, limit: 1_100 }),
    );
    expect(page.length).toBeGreaterThanOrEqual(1_002);
    expect(page.filter((r) => r.recurringSeriesId !== null)).toHaveLength(1);
    expect(
      page
        .filter((r) => r.installmentNumber !== null)
        .map((r) => [r.installmentNumber, r.installmentCount]),
    ).toEqual([[1, 24]]);
    expect(
      await median(() =>
        asAna((tx) =>
          createTransactionRepository(tx).listBetween({ ...period(), position: null, limit: 51 }),
        ),
      ),
    ).toBeLessThan(300);
  });

  it("answers the totals and the ensure check through their indexes", async () => {
    const plans = await asAna(async (tx) => {
      const explain = async (query: { toSQL(): { sql: string; params: unknown[] } }) =>
        JSON.stringify(await tx.execute(explainOf(query.toSQL())));
      return {
        month: await explain(buildSumByKindQuery(tx, period())),
        months: await explain(buildSumByMonthQuery(tx, sixMonths())),
        behind: await explain(buildSeriesBehindQuery(tx, ana.space.organizerId, "2025-08")),
      };
    });
    expect(plans.month).toContain("transaction_organizer_list_idx");
    expect(plans.months).toContain("transaction_organizer_list_idx");
    expect(plans.behind).toContain("recurring_series_organizer_last_idx");
    for (const plan of Object.values(plans)) expect(plan).not.toContain('"Seq Scan"');
  });
});

/** EXPLAIN of a drizzle query with its parameters inlined (test-only, trusted values). */
function explainOf(query: { sql: string; params: unknown[] }): SQL {
  const text = query.sql.replace(/\$(\d+)/g, (_, index: string) => {
    const value = query.params[Number(index) - 1];
    return typeof value === "number" ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
  });
  return sql.raw(`explain (format json) ${text}`);
}
