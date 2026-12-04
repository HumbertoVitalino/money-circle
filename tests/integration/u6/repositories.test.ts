import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createIncomeRepository } from "@/income-split/infrastructure/income-repository";
import { createSharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { monthBounds } from "@/shared-kernel/month-ref";
import { splitProportionally } from "@/shared-kernel/money";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { arrangeCard, currentMonth, monthsBetween, shiftMonth } from "../support/ledger";

// NFR9.27, NFR1.21, NFR1.22, NFR10.14 and BR20.7: the U6 repositories and the Ledger's split mark
// against the local Supabase, with the volumes of the NFR design inserted in bulk by the
// migration owner and VACUUM ANALYZE before measuring.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let month: string;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  ana = casa.members[0]!;
  month = await currentMonth(admin);
});

afterAll(async () => {
  await closeDatabase();
});

const as = <T>(member: SplitMember, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(member.person, work);

/** The 95th percentile of the samples, in milliseconds. */
function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

describe("income and preference repositories (NFR9.27, BR20.4, BR20.5)", () => {
  it("saving the same month twice keeps one row with the last amount and the first report", async () => {
    await as(ana, (tx) =>
      createSharingSettingsRepository(tx).create({
        membershipId: ana.membershipId,
        organizerId: casa.organizerId,
        visibility: "proportion",
      }),
    );
    const first = await as(ana, (tx) =>
      createIncomeRepository(tx).save({
        organizerId: casa.organizerId,
        membershipId: ana.membershipId,
        month,
        amountCents: 600_000,
      }),
    );
    const second = await as(ana, (tx) =>
      createIncomeRepository(tx).save({
        organizerId: casa.organizerId,
        membershipId: ana.membershipId,
        month,
        amountCents: 650_000,
      }),
    );
    expect(second).toMatchObject({ incomeId: first.incomeId, amountCents: 650_000 });
    expect(second.reportedAt).toBe(first.reportedAt);
    const own = await as(ana, (tx) =>
      createIncomeRepository(tx).findOwn(ana.membershipId, [shiftMonth(month, -1), month]),
    );
    expect(own.map((i) => [i.month, i.amountCents])).toEqual([[month, 650_000]]);
  });

  it("reads, changes and keeps the own preference; creating again changes nothing", async () => {
    const repo = (tx: PersonTx) => createSharingSettingsRepository(tx);
    expect(await as(ana, (tx) => repo(tx).updateVisibility(ana.membershipId, "amount"))).toBe(true);
    await as(ana, (tx) =>
      repo(tx).create({
        membershipId: ana.membershipId,
        organizerId: casa.organizerId,
        visibility: "proportion",
      }),
    );
    const own = await as(ana, (tx) => repo(tx).findOwn(ana.membershipId));
    expect(own).toMatchObject({ visibility: "amount", organizerId: casa.organizerId });
    expect(own?.consentAcceptedAt).toBeInstanceOf(Date);
    // Beto cannot see nor change Ana's preference.
    const beto = casa.members[1]!;
    expect(await as(beto, (tx) => repo(tx).findOwn(ana.membershipId))).toBeNull();
    expect(await as(beto, (tx) => repo(tx).updateVisibility(ana.membershipId, "proportion"))).toBe(
      false,
    );
  });
});

describe("the Ledger's split mark (BR20.7)", () => {
  it("writes and reads the mark of a transaction, a series and a purchase with its installments", async () => {
    const tx = await as(ana, (t) =>
      createTransactionRepository(t).insertIdempotent({
        transactionId: randomUUID(),
        organizerId: casa.organizerId,
        kind: "expense",
        amountCents: 12_345,
        categoryId: casa.categoryId,
        occurredOn: monthBounds(month).fromDate,
        authorMembershipId: ana.membershipId,
        idempotencyKey: randomUUID(),
        splitMode: "individual",
      }),
    );
    expect(tx?.splitMode).toBe("individual");
    const changed = await as(ana, (t) =>
      createTransactionRepository(t).setSplitMode(tx!.transactionId, "split"),
    );
    expect(changed?.splitMode).toBe("split");

    const series = await as(ana, (t) =>
      createRecurringSeriesRepository(t).insertIdempotent({
        seriesId: randomUUID(),
        organizerId: casa.organizerId,
        kind: "expense",
        amountCents: 200_000,
        categoryId: casa.categoryId,
        description: null,
        dayOfMonth: 10,
        startMonth: month,
        authorMembershipId: ana.membershipId,
        idempotencyKey: randomUUID(),
        splitMode: "individual",
      }),
    );
    expect(series?.splitMode).toBe("individual");

    const cardId = await arrangeCard(appServer, ana.person, { closingDay: 5 });
    const purchaseId = randomUUID();
    await as(ana, async (t) => {
      const purchases = createInstallmentPurchaseRepository(t);
      await purchases.insertIdempotent({
        purchaseId,
        organizerId: casa.organizerId,
        totalAmountCents: 30_000,
        installmentCount: 3,
        cardId,
        purchasedOn: monthBounds(month).fromDate,
        firstInstallmentMonth: month,
        categoryId: casa.categoryId,
        description: null,
        authorMembershipId: ana.membershipId,
        closingDayUsed: 5,
        idempotencyKey: randomUUID(),
        splitMode: "split",
      });
      await purchases.writeInstallments(purchaseId);
      expect(await purchases.setSplitMode(purchaseId, "individual")).toBe(true);
    });
    const marks = await admin`select distinct split_mode from app.transaction
                              where installment_purchase_id = ${purchaseId}`;
    expect(marks).toEqual([{ split_mode: "individual" }]);
  });

  it("sums only the split expenses of the month", async () => {
    const other = await arrangeSplitCasa(appServer, admin, ["Olga", "Paulo"]);
    const past = shiftMonth(month, -1);
    await arrangeExpense(admin, other, { month: past, amountCents: 1_000 });
    await arrangeExpense(admin, other, {
      month: past,
      amountCents: 2_000,
      splitMode: "individual",
    });
    await arrangeExpense(admin, other, { month: past, amountCents: 4_000, kind: "income" });
    await arrangeExpense(admin, other, { month, amountCents: 8_000 });
    const total = await as(other.members[1]!, (tx) =>
      createTransactionRepository(tx).sumSplitExpenses({
        organizerId: other.organizerId,
        ...monthBounds(past),
      }),
    );
    expect(total).toBe(1_000);
  });
});

describe("the database and the SharedKernel split alike (performance-design.md)", () => {
  it("app.month_split gives the same proportions and shares as splitProportionally", async () => {
    const trio = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const past = shiftMonth(month, -1);
    const amounts = [333_333, 333_333, 123_457];
    await arrangeIncomes(appServer, trio, [{ month: past, amounts }]);
    await arrangeExpense(admin, trio, { month: past, amountCents: 100_003 });
    const answer = await as(trio.members[0]!, (tx) =>
      createSplitRepository(tx).monthSplit(trio.organizerId, past),
    );
    const reported = await admin<{ membership_id: string; reported_at: string }[]>`
      select membership_id, to_char(reported_at at time zone 'UTC',
                                    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as reported_at
      from app.monthly_income where organizer_id = ${trio.organizerId} and month = ${past}`;
    const expected = splitProportionally(
      100_003,
      trio.members.map((m, index) => ({
        id: m.membershipId,
        incomeCents: amounts[index]!,
        reportedAt: reported.find((r) => r.membership_id === m.membershipId)!.reported_at,
      })),
    );
    expect(answer.status).toBe("complete");
    expect(
      answer.members.map((m) => ({
        id: m.membershipId,
        proportionBasisPoints: m.proportionBasisPoints,
        shareCents: m.shareCents,
      })),
    ).toEqual(expected);
  });
});

describe("volume (NFR1.21, NFR1.22, NFR10.14)", () => {
  let big: SplitCasa;
  const fiveYears = () => monthsBetween(shiftMonth(month, -59), month);

  beforeAll(async () => {
    big = await arrangeSplitCasa(
      appServer,
      admin,
      Array.from({ length: 10 }, (_, i) => `Pessoa ${i}`),
    );
    const ids = big.members.map((m) => m.membershipId);
    const months = fiveYears();
    await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
                select unnest(${ids}::uuid[]), ${big.organizerId}`;
    // 5 years of incomes of the 10 members.
    await admin`insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
                select ${big.organizerId}, m.id, mo.month, 100000 + (random() * 900000)::int
                from unnest(${ids}::uuid[]) as m(id), unnest(${months}::text[]) as mo(month)`;
    // 10.000 transactions in the organizer, mostly split expenses.
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             split_mode)
                select ${big.organizerId}, 'expense', 1 + (random() * 50000)::int, ${big.categoryId},
                       current_date - (g % 1800), ${ids[0]!}, gen_random_uuid(),
                       case when g % 5 = 0 then 'individual' else 'split' end
                from generate_series(1, 10000) as g`;
    // Other organizers in the table, as in production: ended members' incomes of 40 organizers.
    await admin`
      with o as (
        insert into app.organizer (name, kind)
        select 'Outro ' || g, 'shared' from generate_series(1, 40) as g
        returning id
      ), m as (
        insert into app.membership (organizer_id, role, status, ended_at)
        select o.id, 'member', 'ended', now() from o, generate_series(1, 10)
        returning id, organizer_id
      )
      insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
      select m.organizer_id, m.id, mo.month, 100000
      from m, unnest(${months}::text[]) as mo(month)`;
    await admin.unsafe("vacuum analyze app.monthly_income");
    await admin.unsafe("vacuum analyze app.income_sharing_settings");
    await admin.unsafe("vacuum analyze app.transaction");
  });

  it("reads the Divisão of a month with 10 members and 10.000 transactions in up to 400 ms (NFR1.21)", async () => {
    const reader = big.members[3]!;
    const samples: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const started = performance.now();
      const answer = await as(reader, async (tx) => {
        const series = createRecurringSeriesRepository(tx);
        if (await series.hasSeriesBehind(big.organizerId, month)) {
          await series.ensureMonth(big.organizerId, month);
        }
        await createIncomeRepository(tx).findOwn(reader.membershipId, [
          shiftMonth(month, -1),
          month,
        ]);
        await createSharingSettingsRepository(tx).findOwn(reader.membershipId);
        return createSplitRepository(tx).monthSplit(big.organizerId, month);
      });
      samples.push(performance.now() - started);
      expect(answer.status).toBe("complete");
      expect(answer.members).toHaveLength(10);
    }
    expect(p95(samples)).toBeLessThan(400);
  });

  it("saves an income in up to 300 ms (NFR1.22)", async () => {
    const writer = big.members[5]!;
    const samples: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const started = performance.now();
      await as(writer, (tx) =>
        createIncomeRepository(tx).save({
          organizerId: big.organizerId,
          membershipId: writer.membershipId,
          month,
          amountCents: 500_000 + i,
        }),
      );
      samples.push(performance.now() - started);
    }
    expect(p95(samples)).toBeLessThan(300);
  });

  it("reads the incomes and the split total by their indexes (NFR10.14)", async () => {
    const explain = async (text: string, params: unknown[]) =>
      JSON.stringify(await admin.unsafe(`explain (format json) ${text}`, params as never[]));
    const incomes = await explain(
      `select i.membership_id, i.amount_cents from app.monthly_income i
       where i.organizer_id = $1 and i.month = $2`,
      [big.organizerId, month],
    );
    expect(incomes).toContain("monthly_income_organizer_month_idx");
    const total = await explain(
      `select coalesce(sum(t.amount_cents), 0) from app.transaction t
       where t.organizer_id = $1 and t.occurred_on >= $2::date and t.occurred_on < $3::date
         and t.kind = 'expense' and t.split_mode = 'split'`,
      [big.organizerId, monthBounds(month).fromDate, monthBounds(month).toDate],
    );
    expect(total).toContain("transaction_organizer_list_idx");
    // The ORM query of getSplitExpensesTotal is the same shape.
    const orm = await withPersonTransaction(big.members[0]!.person, (tx) =>
      tx.execute(
        sql`explain (format json) select coalesce(sum(amount_cents), 0) from app.transaction
            where organizer_id = ${big.organizerId}::uuid
              and occurred_on >= ${monthBounds(month).fromDate}::date
              and occurred_on < ${monthBounds(month).toDate}::date
              and kind = 'expense' and split_mode = 'split'`,
      ),
    );
    expect(JSON.stringify(orm)).toContain("transaction_organizer_list_idx");
  });
});
