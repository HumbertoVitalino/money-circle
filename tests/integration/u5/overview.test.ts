import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { servicesFor } from "@/app/_server/use-cases";
import { readMonthOverview } from "@/monthly-overview/application/month-overview";
import { createMonthlyOverviewPort } from "@/monthly-overview/application/monthly-overview-port";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import * as schema from "@/platform/db/schema";
import { adminSql, appServerSql } from "../support/db";
import { arrangeSeries, currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, arrangeShared, type NamedPerson } from "../support/organizers";

// NFR1.18, NFR1.19, NFR3.23, NFR10.11, NFR10.13: the summary of T7 and the balances of the
// switcher against the local Supabase, composed as the server does (servicesFor in the person's
// transaction), with the volumes of the NFR design and the statements of each read counted.
const admin = adminSql();
const appServer = appServerSql();
const opened: postgres.Sql[] = [];

afterAll(async () => {
  await Promise.all(opened.map((client) => client.end({ timeout: 5 })));
  await closeDatabase();
});

/** A pool like the app's, as app_server, that writes down every statement it sends. */
function countingDatabase() {
  const statements: string[] = [];
  const client = postgres(process.env.DATABASE_URL!, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    debug: (_connection, query) => statements.push(query),
  });
  opened.push(client);
  return { database: { db: drizzle(client, { schema }) }, statements };
}

function overviewOf(tx: PersonTx, personId: string, organizerId: string, month: string) {
  const services = servicesFor(tx, personId);
  return readMonthOverview(
    { ledger: services.ledger, categories: services.categories },
    organizerId,
    month,
  );
}

function balancesOf(tx: PersonTx, personId: string, organizerIds: string[], month: string) {
  const services = servicesFor(tx, personId);
  return createMonthlyOverviewPort({
    organizers: services.organizers,
    ledger: services.ledger,
  }).getMonthBalances(organizerIds, month);
}

async function median(work: () => Promise<unknown>): Promise<number> {
  await work(); // warm the connection, the plan cache and the ensure of the month
  const timings: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    const started = performance.now();
    await work();
    timings.push(performance.now() - started);
  }
  return timings.sort((x, y) => x - y)[2]!;
}

async function category(organizerId: string, name: string, kind = "expense"): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${id}, ${organizerId}, ${name}, ${kind}, true, 0)`;
  return id;
}

let month: string;
let ana: NamedPerson;
let beto: NamedPerson;

beforeAll(async () => {
  month = await currentMonth(admin);
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
});

describe("isolation with two people (NFR3.23, BR19.12)", () => {
  it("answers NOT_FOUND to the summary and no balance for another person's organizer", async () => {
    const summary = await withPersonTransaction(beto.id, (tx) =>
      overviewOf(tx, beto.id, ana.space.organizerId, month),
    );
    expect(summary).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    const balances = await withPersonTransaction(beto.id, (tx) =>
      balancesOf(tx, beto.id, [ana.space.organizerId, beto.space.organizerId], month),
    );
    // Only Beto's own Pessoal, with its one transaction of today (R$ 50,00).
    expect(balances).toEqual({
      ok: true,
      value: [{ organizerId: beto.space.organizerId, balanceCents: -5_000 }],
    });
  });

  it("gives Ana her own summary with the transaction of today", async () => {
    const summary = await withPersonTransaction(ana.id, (tx) =>
      overviewOf(tx, ana.id, ana.space.organizerId, month),
    );
    expect(summary).toMatchObject({
      ok: true,
      value: {
        summary: { expenseCents: 5_000, balanceCents: -5_000 },
        categories: [{ name: "Alimentação", totalCents: 5_000, percent: 100 }],
        months: [{ month, incomeCents: 0, expenseCents: 5_000 }],
      },
    });
  });
});

describe("summary with 10.000 transactions and 30 series (NFR1.18, NFR10.11)", () => {
  let owner: NamedPerson;

  beforeAll(async () => {
    owner = await arrangeNamedPerson(appServer, admin, "c", "Carla");
    const organizerId = owner.space.organizerId;
    const categories = [
      owner.space.expenseCategoryId,
      await category(organizerId, "Moradia"),
      await category(organizerId, "Mercado"),
      await category(organizerId, "Lazer"),
      await category(organizerId, "Outras"),
    ];
    const thisMonth = Array.from(
      { length: 28 },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    );
    const otherMonths = Array.from({ length: 119 }, (_, i) => `${shiftMonth(month, -(i + 1))}-15`);
    const seed = async (count: number, dates: string[]) =>
      admin`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key)
        select ${organizerId}, 'expense', 100 + (g % 7), (${categories}::uuid[])[1 + (g % 5)],
               (${dates}::date[])[1 + (g % ${dates.length})], ${owner.space.membershipId},
               gen_random_uuid()
        from generate_series(1, ${count}) as g`;
    await seed(1_000, thisMonth);
    await seed(9_000, otherMonths);
    for (let i = 0; i < 30; i += 1) {
      await arrangeSeries(admin, {
        organizerId,
        authorMembershipId: owner.space.membershipId,
        categoryId: categories[i % 5]!,
        amountCents: 1_000,
        startMonth: shiftMonth(month, -3),
      });
    }
    await admin.unsafe("vacuum analyze app.transaction");
    await admin.unsafe("vacuum analyze app.recurring_series");
  });

  it("brings the totals, the exact bars and the 6 months in up to 600 ms", async () => {
    const read = () =>
      withPersonTransaction(owner.id, (tx) =>
        overviewOf(tx, owner.id, owner.space.organizerId, month),
      );
    const elapsed = await median(read);
    logTiming("overview-ms", elapsed);
    const overview = await read();
    expect(overview.ok).toBe(true);
    if (!overview.ok) return;
    expect(overview.value.categories.reduce((t, c) => t + c.percent, 0)).toBe(100);
    expect(overview.value.categories.map((c) => c.name)).toContain("Outras");
    expect(overview.value.months).toHaveLength(6);
    // The ensure of the window wrote the occurrences of the 30 series up to this month.
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.transaction
      where organizer_id = ${owner.space.organizerId} and recurring_series_id is not null
        and occurrence_month = ${month}`;
    expect(row!.count).toBe(30);
    expect(elapsed).toBeLessThan(600);
  });

  it("sends the same number of statements for 10.000 transactions as for one (NFR10.11)", async () => {
    const counted = async (person: NamedPerson) => {
      const { database, statements } = countingDatabase();
      await withPersonTransaction(
        person.id,
        (tx) => overviewOf(tx, person.id, person.space.organizerId, month),
        { database },
      );
      return statements.length;
    };
    const big = await counted(owner);
    const small = await counted(ana);
    logTiming("overview-statements", big);
    expect(big).toBe(small);
    // Aggregates only: never one statement per transaction or per category.
    expect(big).toBeLessThanOrEqual(40);
  });
});

describe("balances of 20 organizers (NFR1.19, NFR10.13)", () => {
  let dora: NamedPerson;
  let organizerIds: string[];

  beforeAll(async () => {
    dora = await arrangeNamedPerson(appServer, admin, "d", "Dora");
    organizerIds = [dora.space.organizerId];
    for (let i = 1; i < 20; i += 1) {
      const shared = await arrangeShared(appServer, dora, `Grupo ${String(i).padStart(2, "0")}`);
      const categoryId = await category(shared.organizerId, "Moradia");
      await admin`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key)
        select ${shared.organizerId}, 'expense', 100, ${categoryId},
               (${`${month}-01`}::date) + (g % 25), ${shared.ownerMembershipId}, gen_random_uuid()
        from generate_series(1, 500) as g`;
      organizerIds.push(shared.organizerId);
    }
    await admin.unsafe("vacuum analyze app.transaction");
  });

  it("answers the 20 balances in up to 300 ms", async () => {
    const read = () =>
      withPersonTransaction(dora.id, (tx) => balancesOf(tx, dora.id, organizerIds, month));
    const elapsed = await median(read);
    logTiming("balances-ms", elapsed);
    const balances = await read();
    expect(balances.ok && balances.value).toHaveLength(20);
    expect(balances.ok && balances.value[1]).toEqual({
      organizerId: organizerIds[1],
      balanceCents: -50_000,
    });
    expect(elapsed).toBeLessThan(300);
  });

  it("sums all of them in a single grouped query, plus cheap checks per organizer", async () => {
    const { database, statements } = countingDatabase();
    await withPersonTransaction(dora.id, (tx) => balancesOf(tx, dora.id, organizerIds, month), {
      database,
    });
    expect(statements.filter((s) => /\bsum\(/i.test(s))).toHaveLength(1);
    expect(statements.filter((s) => /group by/i.test(s))).toHaveLength(1);
    // One cheap ensure check per organizer, the memberships read once, the session settings.
    logTiming("balances-statements", statements.length);
    expect(statements.length).toBeLessThanOrEqual(organizerIds.length + 8);
  });
});

/** Writes a measured value in the test output, so the run records it. */
function logTiming(label: string, value: number) {
  console.info(`${label}: ${Math.round(value)}`);
}
