import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  endAndFreeze,
  giveConsent,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson } from "../support/organizers";

// Intent 261206, U1: app.month_split reading the profile income (contract 11; BR2.1–BR2.5,
// AC1.2.1–AC1.2.6, NFR7.1, NFR7.6). The states complete, missing (with its reasons), no split and
// frozen; the visibility "proportion" never answers a value and "amount" answers only the month
// total; the income of a member without consent is never summed; the leftover cents go to the
// earliest consent, then to the smallest membership id.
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

const split = (member: SplitMember = ana, at = month) =>
  monthSplitAs(appServer, member, casa.organizerId, at);
const lineOf = (answer: Record<string, unknown>, member: SplitMember): Line =>
  (answer.members as Line[]).find((l) => l.membershipId === member.membershipId)!;

beforeEach(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

describe("complete (AC1.2.1, BR2.4)", () => {
  it("shares and proportions follow the profile incomes; two sources add up", async () => {
    await arrangeIncomes(appServer, casa, month, [300_000, 200_000, 500_000]);
    await addSource(appServer, ana, { startMonth: month, amountCents: 200_000, name: "Bico" });
    await arrangeExpense(admin, casa, { month, amountCents: 100_000, day: 1 });
    await arrangeExpense(admin, casa, {
      month,
      amountCents: 99_999,
      splitMode: "individual",
      day: 1,
    });

    const answer = await split();
    expect(answer.status).toBe("complete");
    expect(answer.splitTotalCents).toBe(100_000);
    expect(lineOf(answer, ana)).toMatchObject({
      reported: true,
      missingReason: null,
      proportionBasisPoints: 4167,
      shareCents: 41_667,
    });
    // Ana and Caio tie at R$ 5.000,00: both take a leftover cent; Beto, the smallest, none.
    expect(lineOf(answer, beto)).toMatchObject({ proportionBasisPoints: 1666, shareCents: 16_666 });
    expect(lineOf(answer, caio)).toMatchObject({ proportionBasisPoints: 4167, shareCents: 41_667 });
    const lines = answer.members as Line[];
    expect(lines.reduce((sum, l) => sum + l.shareCents!, 0)).toBe(100_000);
    expect(lines.reduce((sum, l) => sum + l.proportionBasisPoints!, 0)).toBe(10_000);
  });

  it("a source ended before the month, or started after it, does not count", async () => {
    await arrangeIncomes(appServer, casa, month, [100_000, 100_000, 100_000]);
    const past = shiftMonth(month, -3);
    await addSource(appServer, ana, {
      startMonth: past,
      endMonth: shiftMonth(month, -1),
      amountCents: 900_000,
    });
    await arrangeExpense(admin, casa, { month, amountCents: 3_000, day: 1 });
    const answer = await split();
    expect((answer.members as Line[]).map((l) => l.shareCents)).toEqual([1_000, 1_000, 1_000]);
    const before = await split(ana, shiftMonth(month, -1));
    expect(lineOf(before, beto)).toMatchObject({ reported: false, missingReason: "no-income" });
  });
});

describe("missing (AC1.2.2, AC1.2.3, BR2.2, BR2.3)", () => {
  it("names what is missing of each member, without proportions nor shares", async () => {
    await giveConsent(appServer, casa, ana);
    await giveConsent(appServer, casa, beto);
    await addSource(appServer, ana, { startMonth: month, amountCents: 100_000 });
    await addSource(appServer, caio, { startMonth: month, amountCents: 100_000 });
    await arrangeExpense(admin, casa, { month, amountCents: 10_000, day: 1 });

    const answer = await split(beto);
    expect(answer.status).toBe("missing");
    expect(lineOf(answer, ana)).toMatchObject({ reported: true, missingReason: null });
    expect(lineOf(answer, beto)).toMatchObject({ reported: false, missingReason: "no-income" });
    expect(lineOf(answer, caio)).toMatchObject({ reported: false, missingReason: "no-consent" });
    for (const line of answer.members as Line[]) {
      expect(line.proportionBasisPoints).toBeNull();
      expect(line.shareCents).toBeNull();
    }
  });

  it("a member without income and without consent is missing the income first", async () => {
    await arrangeIncomes(appServer, casa, month, [100_000, 100_000, undefined]);
    await admin`delete from app.income_sharing_settings where membership_id = ${caio.membershipId}`;
    const answer = await split();
    expect(lineOf(answer, caio)).toMatchObject({ reported: false, missingReason: "no-income" });
  });
});

describe("no split (BR2.3)", () => {
  it("everyone ready and nothing split: proportions without shares", async () => {
    await arrangeIncomes(appServer, casa, month, [100_000, 100_000, 200_000]);
    await arrangeExpense(admin, casa, {
      month,
      amountCents: 5_000,
      splitMode: "individual",
      day: 1,
    });
    const answer = await split();
    expect(answer).toMatchObject({ status: "no-split", splitTotalCents: 0 });
    expect(lineOf(answer, caio)).toMatchObject({ proportionBasisPoints: 5000, shareCents: null });
  });
});

describe("frozen (BR2.6)", () => {
  it("answers the stored shares; a later income change does not move them", async () => {
    const past = shiftMonth(month, -1);
    await admin`update app.organizer set created_at = (${`${past}-15`}::date)::timestamptz
                where id = ${casa.organizerId}`;
    const [anaSource] = await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);

    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`update app.income_source_amount set amount_cents = 1 where source_id = ${anaSource!}`;
    });
    const answer = await split(ana, past);
    expect(answer).toMatchObject({ status: "frozen", reason: "left", splitTotalCents: 10_000 });
    expect(lineOf(answer, ana)).toMatchObject({ proportionBasisPoints: 6000, shareCents: 6_000 });
    expect(lineOf(answer, ana).incomeCents).toBeNull();
  });
});

describe("visibility (BR2.5, AC1.2.4, NFR7.1)", () => {
  it("'amount' answers only the month total; 'proportion' answers no value", async () => {
    await giveConsent(appServer, casa, ana, "amount");
    await giveConsent(appServer, casa, beto);
    await giveConsent(appServer, casa, caio);
    await addSource(appServer, ana, { startMonth: month, amountCents: 300_000, name: "Salário" });
    await addSource(appServer, ana, { startMonth: month, amountCents: 50_000, name: "Bico" });
    await addSource(appServer, beto, { startMonth: month, amountCents: 200_000 });
    await addSource(appServer, caio, { startMonth: month, amountCents: 100_000 });

    const answer = await split(beto);
    expect(lineOf(answer, ana).incomeCents).toBe(350_000);
    expect(lineOf(answer, beto).incomeCents).toBeNull();
    expect(lineOf(answer, caio).incomeCents).toBeNull();
    const text = JSON.stringify(answer);
    for (const forbidden of ["Salário", "Bico", "300000", "50000", "200000", "100000"]) {
      expect(text).not.toMatch(new RegExp(`\\b${forbidden}\\b`));
    }
    expect(Object.keys(lineOf(answer, ana)).sort()).toEqual([
      "incomeCents",
      "label",
      "membershipId",
      "missingReason",
      "proportionBasisPoints",
      "reported",
      "shareCents",
    ]);
  });

  it("the income of a member without consent is never summed nor shown", async () => {
    await giveConsent(appServer, casa, ana);
    await giveConsent(appServer, casa, beto);
    await addSource(appServer, ana, { startMonth: month, amountCents: 100_000 });
    await addSource(appServer, beto, { startMonth: month, amountCents: 100_000 });
    await addSource(appServer, caio, { startMonth: month, amountCents: 800_000 });
    await arrangeExpense(admin, casa, { month, amountCents: 1_000, day: 1 });
    const answer = await split();
    expect(answer.status).toBe("missing");
    for (const line of answer.members as Line[]) {
      expect(line.incomeCents).toBeNull();
      expect(line.shareCents).toBeNull();
    }
  });
});

describe("leftover cents (BR2.4, NFR7.6)", () => {
  it("equal incomes: the earliest consent first, then the smallest membership id", async () => {
    await arrangeIncomes(appServer, casa, month, [100_000, 100_000, 100_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 100, day: 1 });
    await admin`update app.income_sharing_settings set consent_accepted_at = '2026-01-01T00:00:00Z'
                where organizer_id = ${casa.organizerId}`;
    await admin`update app.income_sharing_settings set consent_accepted_at = '2025-01-01T00:00:00Z'
                where membership_id = ${caio.membershipId}`;
    let answer = await split();
    expect(lineOf(answer, caio).shareCents).toBe(34);

    await admin`update app.income_sharing_settings set consent_accepted_at = '2026-01-01T00:00:00Z'
                where organizer_id = ${casa.organizerId}`;
    answer = await split();
    const smallest = [ana, beto, caio].map((m) => m.membershipId).sort()[0]!;
    for (const line of answer.members as Line[]) {
      expect(line.shareCents).toBe(line.membershipId === smallest ? 34 : 33);
    }
  });
});

describe("refusals (BR5.2)", () => {
  it("a non-member is refused with 42501 and a malformed month with 22023", async () => {
    const outsider = await arrangeNamedPerson(appServer, admin, "x", "Xavier");
    await expectDbError(
      asPerson(
        appServer,
        outsider.id,
        (tx) => tx`select app.month_split(${casa.organizerId}::uuid, ${month})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.month_split(${casa.organizerId}::uuid, '2026-13')`,
      ),
      "22023",
    );
  });
});
