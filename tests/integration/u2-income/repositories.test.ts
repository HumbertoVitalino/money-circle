import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { addMonths } from "@/shared-kernel/month-ref";
import { adminSql, appServerSql, type TestPerson } from "../support/db";
import {
  arrangeSplitCasa,
  backdateOrganizer,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth } from "../support/ledger";

// Intent 261206, U2 (BR1.3, BR1.4, BR1.10, BR2.4, BR2.6, BR3.5): the repositories against the local
// Supabase, through withPersonTransaction exactly as the use cases run them. Each new operation;
// adjusting again replaces; clearing without an adjustment does not fail; the month sum with an
// adjustment, an adjustment to zero and an ended source; the end deleting the adjustments after
// it; a one-off income repeated by its key; the totals per month with one-off incomes; the splits
// an adjustment changes.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let month: string;

const as = <T>(person: TestPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);
const repo = createIncomeSourceRepository;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
  month = await currentMonth(admin);
});

afterAll(async () => {
  await closeDatabase();
});

describe("adjustments (BR1.3, BR1.4, BR1.5)", () => {
  it("adjusts, replaces, reads and clears; clearing again does not fail", async () => {
    const past = addMonths(month, -2);
    const [salary, bonus] = await as(ana.person, async (tx) => [
      await repo(tx).create({ name: "Salário", startMonth: past, amountCents: 500_000 }),
      await repo(tx).create({ name: "Bico", startMonth: past, amountCents: 100_000 }),
    ]);
    const ids = [salary!.sourceId, bonus!.sourceId];

    await as(ana.person, (tx) =>
      repo(tx).upsertAdjustments(month, [
        { sourceId: ids[0]!, amountCents: 450_000 },
        { sourceId: ids[1]!, amountCents: 0 },
      ]),
    );
    await as(ana.person, (tx) =>
      repo(tx).upsertAdjustments(month, [{ sourceId: ids[0]!, amountCents: 420_000 }]),
    );
    const adjusted = await as(ana.person, (tx) => repo(tx).adjustmentsOf(month));
    expect(adjusted.sort((a, b) => a.amountCents - b.amountCents)).toEqual([
      { sourceId: ids[1], month, amountCents: 0 },
      { sourceId: ids[0], month, amountCents: 420_000 },
    ]);
    expect(await as(ana.person, (tx) => repo(tx).adjustmentsOf(past))).toEqual([]);

    // The month sum: 420.000 + 0 this month; the defaults in the other months.
    expect(await as(ana.person, (tx) => repo(tx).monthTotals(past, month))).toEqual([
      { month: past, totalCents: 600_000 },
      { month: addMonths(month, -1), totalCents: 600_000 },
      { month, totalCents: 420_000 },
    ]);

    await as(ana.person, (tx) => repo(tx).deleteAdjustments(month, ids));
    await as(ana.person, (tx) => repo(tx).deleteAdjustments(month, ids));
    expect(await as(ana.person, (tx) => repo(tx).adjustmentsOf(month))).toEqual([]);
  });

  it("every source adjusted to zero sums zero in the month", async () => {
    const source = await as(beto.person, (tx) =>
      repo(tx).create({ name: "Salário", startMonth: month, amountCents: 300_000 }),
    );
    await as(beto.person, (tx) =>
      repo(tx).upsertAdjustments(month, [{ sourceId: source.sourceId, amountCents: 0 }]),
    );
    expect(await as(beto.person, (tx) => repo(tx).monthTotals(month, month))).toEqual([
      { month, totalCents: 0 },
    ]);
  });

  it("sourcesWithDefault answers only her sources, with the default in force", async () => {
    const past = addMonths(month, -1);
    const source = await as(ana.person, (tx) =>
      repo(tx).create({ name: "Aluguel", startMonth: past, amountCents: 80_000 }),
    );
    await as(ana.person, (tx) => repo(tx).setAmount(source.sourceId, month, 90_000));
    const [betoSource] = await as(beto.person, (tx) => repo(tx).listMine()).then((l) =>
      l.sources.map((s) => s.sourceId),
    );
    const read = await as(ana.person, (tx) =>
      repo(tx).sourcesWithDefault(past, [source.sourceId, betoSource!, randomUUID()]),
    );
    expect(read).toEqual([
      {
        source: expect.objectContaining({ sourceId: source.sourceId, startMonth: past }),
        defaultCents: 80_000,
      },
    ]);
    const now = await as(ana.person, (tx) => repo(tx).sourcesWithDefault(month, [source.sourceId]));
    expect(now[0]?.defaultCents).toBe(90_000);
    expect(await as(ana.person, (tx) => repo(tx).sourcesWithDefault(month, []))).toEqual([]);
  });

  it("ending a source deletes its adjustments after the new end (BR1.10)", async () => {
    const start = addMonths(month, -3);
    const source = await as(ana.person, (tx) =>
      repo(tx).create({ name: "Antigo", startMonth: start, amountCents: 10_000 }),
    );
    for (const at of [start, addMonths(month, -2), addMonths(month, -1)]) {
      await as(ana.person, (tx) =>
        repo(tx).upsertAdjustments(at, [{ sourceId: source.sourceId, amountCents: 1 }]),
      );
    }
    expect(
      await as(ana.person, (tx) => repo(tx).setEnd(source.sourceId, addMonths(month, -2))),
    ).toBe(true);
    const [left] = await admin<{ months: string[] }[]>`
      select array_agg(to_char(month, 'YYYY-MM') order by month) as months
      from app.income_source_adjustment where source_id = ${source.sourceId}`;
    expect(left?.months).toEqual([start, addMonths(month, -2)]);
  });

  it("another person's adjustments are not read nor deleted", async () => {
    const source = await as(ana.person, (tx) =>
      repo(tx).create({ name: "Privado", startMonth: month, amountCents: 5_000 }),
    );
    await as(ana.person, (tx) =>
      repo(tx).upsertAdjustments(month, [{ sourceId: source.sourceId, amountCents: 7 }]),
    );
    const seen = await as(beto.person, (tx) => repo(tx).adjustmentsOf(month));
    expect(seen.map((a) => a.sourceId)).not.toContain(source.sourceId);
    await as(beto.person, (tx) => repo(tx).deleteAdjustments(month, [source.sourceId]));
    const [row] = await admin<{ rows: number }[]>`
      select count(*)::int as rows from app.income_source_adjustment
      where source_id = ${source.sourceId}`;
    expect(row?.rows).toBe(1);
  });
});

describe("one-off incomes (BR2.4–BR2.6)", () => {
  it("inserts, repeats by the key, lists by month, totals and deletes", async () => {
    const key = randomUUID();
    const input = {
      receivedOn: `${month}-01`,
      amountCents: 30_000,
      description: "Bônus",
      idempotencyKey: key,
    };
    const first = await as(beto.person, (tx) => repo(tx).insertOneOff(input));
    const again = await as(beto.person, (tx) =>
      repo(tx).insertOneOff({ ...input, amountCents: 99 }),
    );
    expect(again).toEqual(first);
    expect(first).toMatchObject({ receivedOn: `${month}-01`, amountCents: 30_000 });

    const past = addMonths(month, -1);
    await as(beto.person, (tx) =>
      repo(tx).insertOneOff({
        receivedOn: `${past}-28`,
        amountCents: 1_000,
        description: "Venda",
        idempotencyKey: randomUUID(),
      }),
    );
    expect(await as(beto.person, (tx) => repo(tx).oneOffsOf(month))).toEqual([first]);
    expect(await as(beto.person, (tx) => repo(tx).oneOffTotals(past, month))).toEqual([
      { month: past, totalCents: 1_000 },
      { month, totalCents: 30_000 },
    ]);
    expect(await as(beto.person, (tx) => repo(tx).oneOffTotals(month, past))).toEqual([]);
    // Another person neither sees nor deletes it.
    expect(await as(ana.person, (tx) => repo(tx).oneOffsOf(month))).toEqual([]);
    expect(await as(ana.person, (tx) => repo(tx).deleteOneOff(first.oneOffId))).toBe(false);
    expect(await as(beto.person, (tx) => repo(tx).deleteOneOff(first.oneOffId))).toBe(true);
    expect(await as(beto.person, (tx) => repo(tx).deleteOneOff(first.oneOffId))).toBe(false);
  });

  it("one-off incomes do not enter the month totals of the sources (BR2.6)", async () => {
    const person = beto.person;
    const before = await as(person, (tx) => repo(tx).monthTotals(month, month));
    await as(person, (tx) =>
      repo(tx).insertOneOff({
        receivedOn: `${month}-01`,
        amountCents: 777,
        description: "Extra",
        idempotencyKey: randomUUID(),
      }),
    );
    expect(await as(person, (tx) => repo(tx).monthTotals(month, month))).toEqual(before);
  });
});

describe("SplitRepository.monthTargets (BR3.5)", () => {
  it("answers the shared organizer with her consent and whether the month is frozen", async () => {
    await backdateOrganizer(admin, casa.organizerId, addMonths(month, -1));
    await giveConsent(appServer, casa, ana);
    const targets = await as(ana.person, (tx) => createSplitRepository(tx).monthTargets(month));
    expect(targets).toEqual([
      { organizerId: casa.organizerId, organizerName: "Casa", frozen: false },
    ]);
    expect(await as(beto.person, (tx) => createSplitRepository(tx).monthTargets(month))).toEqual(
      [],
    );
  });
});
