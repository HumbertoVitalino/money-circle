import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, expectDbError } from "../support/db";
import { endMembershipAs } from "../support/balance";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { occurrencesOf, shiftMonth } from "../support/ledger";
import { todaySp } from "../support/cards";
import { ensureMonthAs } from "../support/ownership";
import {
  archiveAs,
  balancesAs,
  casaPaidAs,
  createBenefitAs,
  isArchived,
  markOf,
  paidSeriesAs,
  personalPaidAs,
  rechargeAs,
  usageAs,
} from "../support/benefits";

// Intent 261206, U7 (BR1.2, BR1.6, BR1.7; NFR2.47, NFR2.48, NFR3.53): the restricted functions of
// Benefits. Archiving lets go only of her own series; restoring with another active of the kind is
// 23505; another person's benefit is P0002; the balance and the use count the organizers she left;
// a series copies the mark into the occurrences of the month.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let today: string;
let month: string;

beforeEach(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  today = await todaySp(admin);
  month = today.slice(0, 7);
});

describe("app.archive_benefit and app.restore_benefit (BR1.6, NFR2.48)", () => {
  it("archiving lets go only of her series paid with it, in the same command", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const rafaVr = await createBenefitAs(appServer, rafa.person.id, "vr");
    const anaSeries = await paidSeriesAs(appServer, casa, ana, {
      startMonth: month,
      benefitId: vr,
    });
    const rafaSeries = await paidSeriesAs(appServer, casa, rafa, {
      startMonth: month,
      benefitId: rafaVr,
    });
    const expense = await casaPaidAs(appServer, casa, ana, { benefitId: vr, occurredOn: today });
    await archiveAs(appServer, ana.person.id, vr);
    expect(await isArchived(admin, vr)).toBe(true);
    expect(await markOf(admin, "recurring_series", anaSeries)).toBeNull();
    expect(await markOf(admin, "recurring_series", rafaSeries)).toBe(rafaVr);
    // The expenses already recorded keep the mark (BR1.6).
    expect(await markOf(admin, "transaction", expense)).toBe(vr);
    // Archiving again changes nothing.
    await archiveAs(appServer, ana.person.id, vr);
    expect(await isArchived(admin, vr)).toBe(true);
  });

  it("archives with any balance, also negative (BR1.4, BR1.6)", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    await casaPaidAs(appServer, casa, ana, { benefitId: vr, occurredOn: today, amountCents: 500 });
    await archiveAs(appServer, ana.person.id, vr);
    expect(await balancesAs(appServer, ana.person.id)).toEqual([
      { benefit_id: vr, recharged: 0, spent: 500, balance: -500 },
    ]);
  });

  it("restoring with another active of the kind is 23505; without, it restores", async () => {
    const old = await createBenefitAs(appServer, ana.person.id, "vr", "VR antigo");
    await archiveAs(appServer, ana.person.id, old);
    const current = await createBenefitAs(appServer, ana.person.id, "vr", "VR novo");
    await expectDbError(archiveAs(appServer, ana.person.id, old, true), "23505");
    expect(await isArchived(admin, old)).toBe(true);
    await archiveAs(appServer, ana.person.id, current);
    await archiveAs(appServer, ana.person.id, old, true);
    expect(await isArchived(admin, old)).toBe(false);
    // Restoring one already active changes nothing.
    await archiveAs(appServer, ana.person.id, old, true);
    expect(await isArchived(admin, old)).toBe(false);
  });

  it("another person's benefit, or one that does not exist, is P0002", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    await expectDbError(archiveAs(appServer, rafa.person.id, vr), "P0002");
    await expectDbError(archiveAs(appServer, rafa.person.id, crypto.randomUUID(), true), "P0002");
  });
});

describe("app.my_benefit_balances and app.my_benefit_usage (BR1.2, BR1.7, NFR2.47)", () => {
  it("the balance is the recharges up to today minus the expenses up to today (AC6.1.1, AC6.1.2)", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    await rechargeAs(appServer, ana.person.id, vr, { amountCents: 80_000, rechargedOn: today });
    await casaPaidAs(appServer, casa, ana, {
      benefitId: vr,
      occurredOn: today,
      amountCents: 85_000,
    });
    // An expense dated in the future counts only from its date (BR1.2).
    const future = `${shiftMonth(month, 2)}-10`;
    await personalPaidAs(appServer, ana, { benefitId: vr, occurredOn: future, amountCents: 1_000 });
    expect(await balancesAs(appServer, ana.person.id)).toEqual([
      { benefit_id: vr, recharged: 80_000, spent: 85_000, balance: -5_000 },
    ]);
  });

  it("the use of the month by organizer and category, with the count", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    await casaPaidAs(appServer, casa, ana, {
      benefitId: vr,
      occurredOn: today,
      amountCents: 9_000,
    });
    await casaPaidAs(appServer, casa, ana, {
      benefitId: vr,
      occurredOn: today,
      amountCents: 1_000,
    });
    await personalPaidAs(appServer, ana, { benefitId: vr, occurredOn: today, amountCents: 6_000 });
    const rows = await usageAs(appServer, ana.person.id, vr, month);
    expect(rows).toEqual([
      { organizer_id: casa.organizerId, category_id: casa.categoryId, total: 10_000, count: 2 },
      {
        organizer_id: ana.person.space.organizerId,
        category_id: ana.person.space.expenseCategoryId,
        total: 6_000,
        count: 1,
      },
    ]);
    expect(await usageAs(appServer, ana.person.id, vr, shiftMonth(month, -1))).toEqual([]);
    await expectDbError(usageAs(appServer, ana.person.id, vr, "2026-13"), "22023");
  });

  it("after she leaves the Casa, the balance and the use still count its expenses, without names", async () => {
    const vr = await createBenefitAs(appServer, rafa.person.id, "vr");
    await casaPaidAs(appServer, casa, rafa, {
      benefitId: vr,
      occurredOn: today,
      amountCents: 4_000,
    });
    await endMembershipAs(appServer, rafa, rafa, "left");
    expect(await balancesAs(appServer, rafa.person.id)).toEqual([
      { benefit_id: vr, recharged: 0, spent: 4_000, balance: -4_000 },
    ]);
    expect(await usageAs(appServer, rafa.person.id, vr, month)).toEqual([
      { organizer_id: null, category_id: null, total: 4_000, count: 1 },
    ]);
  });
});

describe("app.ensure_series_month copies the mark (NFR3.53, BR2.4)", () => {
  it("each occurrence of a series paid with the VR carries the mark", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const start = shiftMonth(month, -2);
    const seriesId = await paidSeriesAs(appServer, casa, ana, { startMonth: start, benefitId: vr });
    await ensureMonthAs(appServer, rafa, casa.organizerId, month);
    const occurrences = await occurrencesOf(admin, seriesId);
    expect(occurrences.length).toBe(2);
    const marks = await admin<{ mark: string | null }[]>`
      select paid_with_benefit_id as mark from app.transaction where recurring_series_id = ${seriesId}`;
    expect(marks.map((m) => m.mark)).toEqual([vr, vr]);
  });

  it("after archiving, the next months are generated without the mark", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: shiftMonth(month, -1),
      benefitId: vr,
    });
    await archiveAs(appServer, ana.person.id, vr);
    expect(await ensureMonthAs(appServer, ana, casa.organizerId, month)).toBe(1);
    const marks = await admin<{ mark: string | null }[]>`
      select paid_with_benefit_id as mark from app.transaction where recurring_series_id = ${seriesId}`;
    expect(marks.map((m) => m.mark)).toEqual([null]);
  });
});
