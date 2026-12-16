import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql } from "../support/db";
import { addOneOff, adjustSource } from "../support/income-adjustments";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  giveConsent,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U2: app.month_split with the month adjustments and the readiness of BR3.6 (D-01;
// BR3.1–BR3.3, BR3.6, AC1.3.6–AC1.3.8, NFR7.8). An adjustment recalculates the open month; a frozen
// month does not move; a member adjusted to zero is ready with 0% and share 0 and the shares add up
// to the total; everyone at zero waits with 'no-income'; zero without consent is 'no-consent'; no
// source in force is 'no-income'; one-off incomes never count; the line of a member at 0% has the
// same shape as any other.
const admin = adminSql();
const appServer = appServerSql();

interface Line {
  membershipId: string;
  reported: boolean;
  missingReason: string | null;
  proportionBasisPoints: number | null;
  shareCents: number | null;
  incomeCents: number | null;
}

let month: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;
let sources: string[];

const split = (member: SplitMember = ana, at = month) =>
  monthSplitAs(appServer, member, casa.organizerId, at);
const lineOf = (answer: Record<string, unknown>, member: SplitMember): Line =>
  (answer.members as Line[]).find((l) => l.membershipId === member.membershipId)!;
const sumOf = (answer: Record<string, unknown>, key: "shareCents" | "proportionBasisPoints") =>
  (answer.members as Line[]).reduce((sum, l) => sum + (l[key] ?? 0), 0);

beforeEach(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

describe("an adjustment recalculates the open month (AC1.3.6, BR3.1)", () => {
  beforeEach(async () => {
    sources = await arrangeIncomes(appServer, casa, month, [300_000, 300_000, 400_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 100_000, day: 1 });
  });

  it("the adjusted amount replaces the default of that month only", async () => {
    expect(lineOf(await split(), ana).shareCents).toBe(30_000);
    await adjustSource(appServer, ana, sources[0]!, month, 100_000);
    const answer = await split();
    expect(answer.status).toBe("complete");
    // 100.000 / 800.000 of 100.000.
    expect(lineOf(answer, ana)).toMatchObject({ proportionBasisPoints: 1250, shareCents: 12_500 });
    expect(sumOf(answer, "shareCents")).toBe(100_000);
    expect(sumOf(answer, "proportionBasisPoints")).toBe(10_000);
  });

  it("one-off incomes never count in the split (BR2.6)", async () => {
    await addOneOff(appServer, ana, { receivedOn: `${month}-01`, amountCents: 900_000 });
    expect(lineOf(await split(), ana)).toMatchObject({ proportionBasisPoints: 3000 });
  });

  it("'amount' visibility answers the adjusted month total", async () => {
    await admin`update app.income_sharing_settings set visibility = 'amount'
                where membership_id = ${ana.membershipId}`;
    await adjustSource(appServer, ana, sources[0]!, month, 123_456);
    expect(lineOf(await split(beto), ana).incomeCents).toBe(123_456);
  });
});

describe("a frozen month does not change (AC1.3.7, AC1.3.8, BR1.6)", () => {
  it("an adjustment after the freeze leaves the stored shares", async () => {
    const past = shiftMonth(month, -1);
    await backdateOrganizer(admin, casa.organizerId, past);
    sources = await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);

    await adjustSource(appServer, ana, sources[0]!, past, 0);
    const answer = await split(ana, past);
    expect(answer).toMatchObject({ status: "frozen", splitTotalCents: 10_000 });
    expect(lineOf(answer, ana)).toMatchObject({ proportionBasisPoints: 6000, shareCents: 6_000 });
  });
});

describe("income zero (BR3.6, D-01)", () => {
  it("a member adjusted to zero is ready with 0% and share 0; the shares add up", async () => {
    sources = await arrangeIncomes(appServer, casa, month, [300_000, 200_000, 500_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 99_999, day: 1 });
    await adjustSource(appServer, beto, sources[1]!, month, 0);
    const answer = await split();
    expect(answer.status).toBe("complete");
    expect(lineOf(answer, beto)).toMatchObject({
      reported: true,
      missingReason: null,
      proportionBasisPoints: 0,
      shareCents: 0,
    });
    expect(sumOf(answer, "shareCents")).toBe(99_999);
    expect(sumOf(answer, "proportionBasisPoints")).toBe(10_000);
  });

  it("the line of a member at 0% has the same shape as any other (NFR7.8)", async () => {
    sources = await arrangeIncomes(appServer, casa, month, [300_000, 200_000, 500_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 1_000, day: 1 });
    await adjustSource(appServer, beto, sources[1]!, month, 0);
    const answer = await split(caio);
    const keys = (line: Line) => Object.keys(line).sort();
    expect(keys(lineOf(answer, beto))).toEqual(keys(lineOf(answer, ana)));
    expect(typeof lineOf(answer, beto).proportionBasisPoints).toBe("number");
    expect(lineOf(answer, beto).incomeCents).toBeNull();
  });

  it("everyone at zero waits, with 'no-income' for everyone", async () => {
    sources = await arrangeIncomes(appServer, casa, month, [300_000, 200_000, 500_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 1_000, day: 1 });
    for (const [index, member] of [ana, beto, caio].entries()) {
      await adjustSource(appServer, member, sources[index]!, month, 0);
    }
    const answer = await split();
    expect(answer.status).toBe("missing");
    for (const line of answer.members as Line[]) {
      expect(line).toMatchObject({
        reported: false,
        missingReason: "no-income",
        proportionBasisPoints: null,
        shareCents: null,
      });
    }
  });

  it("everyone at zero and nothing split still waits (not 'no-split')", async () => {
    sources = await arrangeIncomes(appServer, casa, month, [300_000, 200_000, 500_000]);
    for (const [index, member] of [ana, beto, caio].entries()) {
      await adjustSource(appServer, member, sources[index]!, month, 0);
    }
    expect((await split()).status).toBe("missing");
  });

  it("zero without consent is 'no-consent'", async () => {
    await giveConsent(appServer, casa, ana);
    await giveConsent(appServer, casa, beto);
    await addSource(appServer, ana, { startMonth: month, amountCents: 100_000 });
    await addSource(appServer, beto, { startMonth: month, amountCents: 100_000 });
    const caioSource = await addSource(appServer, caio, { startMonth: month, amountCents: 1 });
    await adjustSource(appServer, caio, caioSource, month, 0);
    const answer = await split();
    expect(answer.status).toBe("missing");
    expect(lineOf(answer, caio)).toMatchObject({ reported: false, missingReason: "no-consent" });
    expect(lineOf(answer, ana)).toMatchObject({ reported: true, missingReason: null });
  });

  it("no source in force is 'no-income' even with others adjusted to zero", async () => {
    sources = await arrangeIncomes(appServer, casa, month, [100_000, 50_000, undefined]);
    await adjustSource(appServer, beto, sources[1]!, month, 0);
    const answer = await split();
    expect(answer.status).toBe("missing");
    expect(lineOf(answer, caio)).toMatchObject({ reported: false, missingReason: "no-income" });
    expect(lineOf(answer, beto)).toMatchObject({ reported: true, missingReason: null });
  });

  it("an adjustment in another month does not change this one", async () => {
    sources = await arrangeIncomes(
      appServer,
      casa,
      shiftMonth(month, -1),
      [100_000, 100_000, 200_000],
    );
    await adjustSource(appServer, caio, sources[2]!, shiftMonth(month, -1), 0);
    const answer = await split();
    expect(lineOf(answer, caio)).toMatchObject({ proportionBasisPoints: 5000 });
  });
});
