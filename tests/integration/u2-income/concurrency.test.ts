import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import { upsertAdjustment } from "../support/income-adjustments";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  frozenMonthsOf,
  lockProfile,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U2 (BR1.7, BR1.8, BR2.4, NFR3.9, NFR3.10): a save of three lines of R4 running at
// the same time as a freeze enters whole before or whole after it, never in part, in both
// orders; two one-off incomes with the same key at the same time write one row.
const admin = adminSql();
const appServer = appServerSql();
const second = appServerSql();

let month: string;
let past: string;
let casa: SplitCasa;
let ana: SplitMember;
let caio: SplitMember;
let anaSources: string[];

function gate(): { wait: Promise<void>; open: () => void } {
  let open = () => {};
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The save of R4: the lock once, then the three lines (as the use case does). */
function saveThree(sql: Sql, cents: number, locked?: () => void, release?: Promise<void>) {
  return asPerson(sql, ana.person.id, async (tx) => {
    await lockProfile(tx, ana.person.id);
    locked?.();
    for (const source of anaSources) await upsertAdjustment(tx, source, past, cents);
    await release;
  });
}

function leave(sql: Sql, frozen?: () => void, release?: Promise<void>): Promise<number> {
  return asPerson(sql, caio.person.id, async (tx) => {
    await tx`select app.end_membership(${caio.membershipId}::uuid, 'left')`;
    const [row] = await tx<{ frozen: number }[]>`
      select app.freeze_split_on_exit(${caio.membershipId}::uuid, 'left') as frozen`;
    frozen?.();
    await release;
    return row!.frozen;
  });
}

const sharesOf = async () =>
  (await frozenMonthsOf(admin, casa.organizerId))[0]!.shares.map((s) => s.shareCents);

beforeEach(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Caio"]);
  [ana, caio] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  // Ana: three sources of 100,00 (300,00); Caio: 300,00.
  anaSources = await arrangeIncomes(appServer, casa, past, [100_000, 300_000]);
  anaSources.splice(1);
  for (const name of ["Bico", "Aluguel"]) {
    anaSources.push(
      await addSource(appServer, ana, { startMonth: past, amountCents: 100_000, name }),
    );
  }
  await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
});

afterAll(async () => {
  await closeDatabase();
});

describe("a save of three lines during a freeze (BR1.8, NFR3.9)", () => {
  it("the freeze first: the save waits and lands after it, the shares from before", async () => {
    const frozen = gate();
    const release = gate();
    const freezing = leave(appServer, frozen.open, release.wait);
    await frozen.wait;
    const saving = saveThree(second, 300_000);
    await sleep(300);
    release.open();
    expect(await freezing).toBe(1);
    await saving;
    // Before: 300,00 against 300,00.
    expect(await sharesOf()).toEqual([5_000, 5_000]);
  });

  it("the save first: the freeze waits and sees all three lines", async () => {
    const locked = gate();
    const release = gate();
    const saving = saveThree(second, 300_000, locked.open, release.wait);
    await locked.wait;
    const freezing = leave(appServer);
    await sleep(300);
    release.open();
    await saving;
    expect(await freezing).toBe(1);
    // After: 900,00 against 300,00 — never a mix such as 500,00 against 300,00.
    expect(await sharesOf()).toEqual([7_500, 2_500]);
  });
});

describe("two one-off incomes with the same key at the same time (BR2.4, NFR3.10)", () => {
  it("write one row and both answer it", async () => {
    const key = randomUUID();
    const input = {
      receivedOn: `${month}-01`,
      amountCents: 12_345,
      description: "Bônus",
      idempotencyKey: key,
    };
    const [one, two] = await Promise.all([
      withPersonTransaction(ana.person, (tx) =>
        createIncomeSourceRepository(tx).insertOneOff(input),
      ),
      withPersonTransaction(ana.person, (tx) =>
        createIncomeSourceRepository(tx).insertOneOff(input),
      ),
    ]);
    expect(one).toEqual(two);
    const [row] = await admin<{ rows: number }[]>`
      select count(*)::int as rows from app.income_one_off
      where person_id = ${ana.person.id} and idempotency_key = ${key}`;
    expect(row?.rows).toBe(1);
  });
});
