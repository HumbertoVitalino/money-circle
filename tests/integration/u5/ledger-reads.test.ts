import { randomUUID } from "node:crypto";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildMonthRangeQuery,
  buildSumByOrganizerQuery,
  createTransactionRepository,
} from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, type Sql } from "../support/db";
import { explainOf } from "../support/explain";
import { arrangeNamedPerson, arrangeShared, type NamedPerson } from "../support/organizers";

// BR19.7, BR19.8, NFR1.19, NFR1.20, NFR10.12, NFR10.13: the two U5 reads of the transaction
// repository against the local Supabase, under the person's RLS, with the volume of the NFR
// design (10.000 transactions in 3 organizers over 10 years) inserted by the migration owner.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;
let casa: string;
let viagem: string;
let vazio: string;

async function expenseCategory(sqlAdmin: Sql, organizerId: string): Promise<string> {
  const id = randomUUID();
  await sqlAdmin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                 values (${id}, ${organizerId}, 'Moradia', 'expense', true, 0)`;
  return id;
}

// Intent 261206 (BR4.1): organizers hold only expenses.
async function insertRow(
  organizerId: string,
  membershipId: string,
  categoryId: string,
  row: { amountCents: number; occurredOn: string },
) {
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key)
              values (${organizerId}, 'expense', ${row.amountCents}, ${categoryId},
                      ${row.occurredOn}, ${membershipId}, ${randomUUID()})`;
}

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  const casaOrganizer = await arrangeShared(appServer, ana, "Casa");
  const viagemOrganizer = await arrangeShared(appServer, ana, "Viagem");
  vazio = (await arrangeShared(appServer, ana, "Vazio")).organizerId;
  casa = casaOrganizer.organizerId;
  viagem = viagemOrganizer.organizerId;
  // The personal space has one transaction of today; it is moved to a known date.
  await admin`update app.transaction set occurred_on = '2020-03-15'
              where organizer_id = ${ana.space.organizerId}`;
  const casaCategory = await expenseCategory(admin, casa);
  const viagemCategory = await expenseCategory(admin, viagem);
  await insertRow(casa, casaOrganizer.ownerMembershipId, casaCategory, {
    amountCents: 200_000,
    occurredOn: "2021-01-10",
  });
  await insertRow(casa, casaOrganizer.ownerMembershipId, casaCategory, {
    amountCents: 50_000,
    occurredOn: "2021-01-31",
  });
  await insertRow(viagem, viagemOrganizer.ownerMembershipId, viagemCategory, {
    amountCents: 1,
    occurredOn: "2027-06-01",
  });
});

afterAll(async () => {
  await closeDatabase();
});

const as = <T>(person: NamedPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);

describe("findMonthRange (BR19.8, NFR10.12)", () => {
  it("answers the first and the last date of the organizers, future dates included", async () => {
    const range = await as(ana, (tx) =>
      createTransactionRepository(tx).findMonthRange([ana.space.organizerId, casa, viagem, vazio]),
    );
    expect(range).toEqual({ firstDate: "2020-03-15", lastDate: "2027-06-01" });
  });

  it("answers null for an organizer without transactions and for an empty list", async () => {
    const repository = (tx: PersonTx) => createTransactionRepository(tx);
    expect(await as(ana, (tx) => repository(tx).findMonthRange([vazio]))).toBeNull();
    expect(await as(ana, (tx) => repository(tx).findMonthRange([]))).toBeNull();
  });

  it("shows nothing of another person's organizers to a non-member (U1 policies)", async () => {
    const range = await as(beto, (tx) =>
      createTransactionRepository(tx).findMonthRange([ana.space.organizerId, casa, viagem]),
    );
    expect(range).toBeNull();
  });
});

describe("sumByOrganizer (BR19.7, NFR10.13)", () => {
  it("sums the expenses per organizer of the period, leaving out the ones without rows", async () => {
    const sums = await as(ana, (tx) =>
      createTransactionRepository(tx).sumByOrganizer(
        [ana.space.organizerId, casa, viagem, vazio],
        "2021-01-01",
        "2021-02-01",
      ),
    );
    expect(sums).toEqual([{ organizerId: casa, expenseCents: 250_000, outsideTotalCents: 0 }]);
  });

  it("answers an empty list for no organizer and nothing to a non-member", async () => {
    expect(
      await as(ana, (tx) =>
        createTransactionRepository(tx).sumByOrganizer([], "2021-01-01", "2021-02-01"),
      ),
    ).toEqual([]);
    expect(
      await as(beto, (tx) =>
        createTransactionRepository(tx).sumByOrganizer([casa], "2021-01-01", "2021-02-01"),
      ),
    ).toEqual([]);
  });
});

describe("volume: 10.000 transactions in 3 organizers over 10 years", () => {
  const MONTHS = Array.from({ length: 120 }, (_, i) => {
    const year = 2016 + Math.floor(i / 12);
    return `${year}-${String((i % 12) + 1).padStart(2, "0")}`;
  });
  const DATES = MONTHS.flatMap((month) =>
    [1, 10, 20].map((day) => `${month}-${String(day).padStart(2, "0")}`),
  );
  let organizers: string[];
  let vera: NamedPerson;
  const june2020 = { fromDate: "2020-06-01", toDate: "2020-07-01" };

  beforeAll(async () => {
    const owner = await arrangeNamedPerson(appServer, admin, "v", "Vera");
    vera = owner;
    const second = await arrangeShared(appServer, owner, "Casa");
    const third = await arrangeShared(appServer, owner, "Sítio");
    const spaces = [
      { organizerId: owner.space.organizerId, membershipId: owner.space.membershipId },
      { organizerId: second.organizerId, membershipId: second.ownerMembershipId },
      { organizerId: third.organizerId, membershipId: third.ownerMembershipId },
    ];
    organizers = spaces.map((s) => s.organizerId);
    for (const [index, space] of spaces.entries()) {
      const categoryId =
        index === 0
          ? owner.space.expenseCategoryId
          : await expenseCategory(admin, space.organizerId);
      const count = index === 0 ? 3_334 : 3_333;
      await admin`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key)
        select ${space.organizerId}, 'expense', 100, ${categoryId},
               (${DATES}::date[])[1 + (g % ${DATES.length})],
               ${space.membershipId}, gen_random_uuid()
        from generate_series(1, ${count}) as g`;
    }
    await admin.unsafe("vacuum analyze app.transaction");
  });

  it("finds 10 years of range and the month totals of the 3 organizers", async () => {
    const result = await as(vera, async (tx) => {
      const repository = createTransactionRepository(tx);
      return {
        range: await repository.findMonthRange(organizers),
        sums: await repository.sumByOrganizer(organizers, june2020.fromDate, june2020.toDate),
      };
    });
    // The personal space's own transaction of today is the newest one.
    expect(result.range?.firstDate).toBe("2016-01-01");
    expect(result.range && result.range.lastDate >= "2025-12-20").toBe(true);
    expect(result.sums.map((s) => s.organizerId).sort()).toEqual([...organizers].sort());
    const [rows] = await admin<{ total: number }[]>`
      select coalesce(sum(amount_cents), 0)::int as total from app.transaction
      where organizer_id = any(${organizers}::uuid[])
        and occurred_on >= ${june2020.fromDate} and occurred_on < ${june2020.toDate}`;
    expect(result.sums.reduce((total, s) => total + s.expenseCents, 0)).toBe(rows!.total);
  });

  // Intent 261206, U5 (Step 6): both reads go by the counting month, through its index.
  it("answers both reads through transaction_counting_month_list_idx, never a sequential scan", async () => {
    const plans = await as(vera, async (tx) => {
      const explain = async (query: { sql: string; params: unknown[] }) =>
        JSON.stringify(await tx.execute(explainOf(query)));
      return {
        range: await explain(new PgDialect().sqlToQuery(buildMonthRangeQuery(organizers))),
        sums: await explain(
          buildSumByOrganizerQuery(tx, { organizerIds: organizers, ...june2020 }).toSQL(),
        ),
      };
    });
    expect(plans.range).toContain("transaction_counting_month_list_idx");
    expect(plans.sums).toContain("transaction_counting_month_list_idx");
    for (const plan of Object.values(plans)) expect(plan).not.toContain('"Seq Scan"');
  });
});
