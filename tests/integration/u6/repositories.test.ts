import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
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

// NFR9.27, NFR1.21, NFR10.14 and BR20.7: the U6 repositories and the Ledger's ownership against
// the local Supabase, with the volumes of the NFR design inserted in bulk by the migration owner
// and VACUUM ANALYZE before measuring. The write of an income (NFR1.22) became the write of a
// profile source, measured in tests/integration/u1-income/performance.test.ts (intent 261206).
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

// Since intent 261206 (U1) the income is the person's profile income: its repository has its own
// tests (tests/integration/u1-income/repositories.test.ts); here the preference of the organizer.
describe("preference repository (NFR9.27, BR20.5; intent 261206 BR3.1, BR3.2)", () => {
  it("reads, changes and keeps the own preference; giving the consent again changes nothing", async () => {
    const repo = (tx: PersonTx) => createSharingSettingsRepository(tx);
    const consent = () =>
      as(ana, (tx) =>
        repo(tx).giveConsent({ membershipId: ana.membershipId, organizerId: casa.organizerId }),
      );
    expect(await consent()).toBe(true);
    expect(await as(ana, (tx) => repo(tx).updateVisibility(ana.membershipId, "amount"))).toBe(true);
    expect(await consent()).toBe(false);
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

// Intent 261206, U3: "de quem é" replaced the split mark; the full cases are in
// tests/integration/u3-ownership/repositories.test.ts.
const AUTHOR = { ownership: "author", ownerMembershipId: null } as const;
const SPLIT = { ownership: "split", ownerMembershipId: null } as const;

describe("the Ledger's ownership (intent 261206 U3; BR20.7)", () => {
  it("writes and reads the ownership of a transaction, a series and a purchase with its installments", async () => {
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
        ownership: AUTHOR,
      }),
    );
    expect(tx?.ownership).toBe("author");
    const changed = await as(ana, (t) =>
      createTransactionRepository(t).setOwnership(tx!.transactionId, SPLIT),
    );
    expect(changed?.ownership).toBe("split");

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
        ownership: AUTHOR,
      }),
    );
    expect(series?.ownership).toBe("author");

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
        ownership: SPLIT,
      });
      await purchases.writeInstallments(purchaseId);
      expect(await purchases.setOwnership(purchaseId, AUTHOR)).toBe(true);
    });
    const marks = await admin`select distinct ownership from app.transaction
                              where installment_purchase_id = ${purchaseId}`;
    expect(marks).toEqual([{ ownership: "author" }]);
  });

  it("sums only the split expenses of the month", async () => {
    const other = await arrangeSplitCasa(appServer, admin, ["Olga", "Paulo"]);
    const past = shiftMonth(month, -1);
    await arrangeExpense(admin, other, { month: past, amountCents: 1_000 });
    await arrangeExpense(admin, other, {
      month: past,
      amountCents: 2_000,
      ownership: "author",
    });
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
    await arrangeIncomes(appServer, trio, past, amounts);
    await arrangeExpense(admin, trio, { month: past, amountCents: 100_003 });
    const answer = await as(trio.members[0]!, (tx) =>
      createSplitRepository(tx).monthSplit(trio.organizerId, past),
    );
    const consents = await admin<{ membership_id: string; consent_accepted_at: string }[]>`
      select membership_id, to_char(consent_accepted_at at time zone 'UTC',
                                    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as consent_accepted_at
      from app.income_sharing_settings where organizer_id = ${trio.organizerId}`;
    const expected = splitProportionally(
      100_003,
      trio.members.map((m, index) => ({
        id: m.membershipId,
        incomeCents: amounts[index]!,
        consentAcceptedAt: consents.find((r) => r.membership_id === m.membershipId)!
          .consent_accepted_at,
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
    const people = big.members.map((m) => m.person.id);
    const months = fiveYears();
    await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
                select unnest(${ids}::uuid[]), ${big.organizerId}`;
    // Intent 261206: two profile sources of each of the 10 members since 5 years ago, with a
    // change of the amount every year.
    await admin`
      with s as (
        insert into app.income_source (person_id, name, start_month)
        select p.id, 'Fonte ' || g, ${`${months[0]}-01`}::date
        from unnest(${people}::uuid[]) as p(id), generate_series(1, 2) as g
        returning id, start_month
      )
      insert into app.income_source_amount (source_id, from_month, amount_cents)
      select s.id, (s.start_month + make_interval(years => y))::date,
             100000 + (random() * 900000)::int
      from s, generate_series(0, 4) as y`;
    // 10.000 transactions in the organizer, mostly split expenses.
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             ownership)
                select ${big.organizerId}, 'expense', 1 + (random() * 50000)::int, ${big.categoryId},
                       current_date - (g % 1800), ${ids[0]!}, gen_random_uuid(),
                       case when g % 5 = 0 then 'author' else 'split' end
                from generate_series(1, 10000) as g`;
    await admin.unsafe("vacuum analyze app.income_source");
    await admin.unsafe("vacuum analyze app.income_source_amount");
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
        await createIncomeSourceRepository(tx).monthTotals(month, month);
        await createSharingSettingsRepository(tx).findOwn(reader.membershipId);
        return createSplitRepository(tx).monthSplit(big.organizerId, month);
      });
      samples.push(performance.now() - started);
      expect(answer.status).toBe("complete");
      expect(answer.members).toHaveLength(10);
    }
    expect(p95(samples)).toBeLessThan(400);
  });

  it("reads the split total by its index (NFR10.14)", async () => {
    const explain = async (text: string, params: unknown[]) =>
      JSON.stringify(await admin.unsafe(`explain (format json) ${text}`, params as never[]));
    const total = await explain(
      `select coalesce(sum(t.amount_cents), 0) from app.transaction t
       where t.organizer_id = $1 and t.occurred_on >= $2::date and t.occurred_on < $3::date
         and t.kind = 'expense' and t.ownership = 'split'`,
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
              and kind = 'expense' and ownership = 'split'`,
      ),
    );
    expect(JSON.stringify(orm)).toContain("transaction_organizer_list_idx");
  });
});
