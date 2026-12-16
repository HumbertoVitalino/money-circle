import { afterAll, describe, expect, it } from "vitest";
import { balanceDepsFor, type BalanceServices } from "@/app/_server/personal-balance-deps";
import { servicesFor } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import type { MonthBalanceV1 } from "@/personal-balance/contracts/personal-balance-port.v1";
import {
  arrangeCategory,
  arrangeOwned,
  arrangeSnapshot,
  backdateExit,
  setWealthAs,
} from "../support/balance";
import { adminSql, appServerSql, asPerson } from "../support/db";
import { adjustSource } from "../support/income-adjustments";
import {
  addSource,
  arrangeSplitCasa,
  backdateOrganizer,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";

// Intent 261206, U4: the examples of NFR3.26 to NFR3.30 in cents, through the ports the server
// builds (servicesFor and balanceDepsFor) over the local Supabase. Months are fixed; each test
// arranges its own people and organizers.
const admin = adminSql();
const appServer = appServerSql();
const SLOW = 120_000;

afterAll(async () => {
  await closeDatabase();
});

function as<T>(member: SplitMember, work: (b: BalanceServices) => Promise<T>): Promise<T> {
  return withPersonTransaction(member.person, (tx) =>
    work(balanceDepsFor(tx, servicesFor(tx, member.person.id))),
  );
}

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

/** Her starting wealth from `month` (the owner writes the start; the function fixes today's). */
async function wealthFrom(member: SplitMember, month: string, cents: number) {
  await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
              values (${member.person.id}, ${cents}, ${`${month}-01`}::date)`;
}

/** An expense of her Pessoal, written by the owner. */
async function personal(member: SplitMember, day: string, cents: number): Promise<string> {
  const [row] = await admin<{ id: string }[]>`
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key)
    values (${member.person.space.organizerId}, 'expense', ${cents},
            ${member.person.space.expenseCategoryId}, ${day},
            ${member.person.space.membershipId}, gen_random_uuid())
    returning id`;
  return row!.id;
}

async function closings(member: SplitMember, months: string[]): Promise<MonthBalanceV1[]> {
  return as(member, async (b) => {
    const all: MonthBalanceV1[] = [];
    for (const month of months) all.push(value(await b.personalBalance.getMonthBalance(month)));
    return all;
  });
}

/** Ana (60%) and Rafa (40%) in Casa since `month`, both with the consent. */
async function casaOfTwo(
  month: string,
): Promise<{ casa: SplitCasa; ana: SplitMember; rafa: SplitMember; anaSource: string }> {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  const [ana, rafa] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, month);
  await giveConsent(appServer, casa, ana);
  await giveConsent(appServer, casa, rafa);
  const anaSource = await addSource(appServer, ana, { startMonth: month, amountCents: 600_000 });
  await addSource(appServer, rafa, { startMonth: month, amountCents: 400_000 });
  return { casa, ana, rafa, anaSource };
}

describe("the panel closes with the balance (NFR3.26)", () => {
  it(
    "the sum by organizer = the sum by category = the month list = her expenses in the balance, to the cent",
    async () => {
      const { casa, ana, rafa } = await casaOfTwo("2026-01");
      const mercado = await arrangeCategory(admin, casa.organizerId, "Mercado");
      await wealthFrom(ana, "2026-01", 100_000);
      const owned = (input: Parameters<typeof arrangeOwned>[2]) => arrangeOwned(admin, casa, input);
      // Dividida R$ 100,01 and R$ 33,33: 60% of R$ 133,34 is R$ 80,004, so Ana R$ 80,00.
      await owned({ month: "2026-02", amountCents: 10_001, author: rafa, ownership: "split" });
      await owned({
        month: "2026-02",
        amountCents: 3_333,
        author: ana,
        ownership: "split",
        categoryId: mercado,
      });
      await owned({ month: "2026-02", amountCents: 2_000, author: ana, ownership: "author" });
      await owned({
        month: "2026-02",
        amountCents: 1_500,
        author: rafa,
        ownership: "member",
        owner: ana,
        status: "confirmed",
      });
      await owned({
        month: "2026-02",
        amountCents: 700,
        author: rafa,
        ownership: "member",
        owner: ana,
        status: "pending",
      });
      await owned({ month: "2026-02", amountCents: 900, author: rafa, ownership: "author" });
      await personal(ana, "2026-02-10", 4_000);

      const { balance, breakdown, lines, shares } = await as(ana, async (b) => ({
        balance: value(await b.personalBalance.getMonthBalance("2026-02")),
        breakdown: value(await b.personalBalance.getMyMonthBreakdown("2026-02")),
        lines: value(await b.personalBalance.getMyMonthExpenses("2026-02")),
        shares: value(await b.incomeSplit.getMyShares("2026-02", "2026-02")),
      }));
      const sum = (rows: { myShareCents?: number; myValueCents?: number }[]) =>
        rows.reduce((total, r) => total + (r.myShareCents ?? r.myValueCents ?? 0), 0);
      // Her share of the R$ 133,34 Dividida is the one app.month_split answers (60%, rounded by
      // the Divisão of U6: R$ 80,00 or R$ 80,01); the rest is 4.000 + 2.000 + 1.500.
      const split = shares.find((s) => s.organizerId === casa.organizerId);
      if (split?.status !== "complete") throw new Error(JSON.stringify(split));
      expect([8_000, 8_001]).toContain(split.shareCents);
      const expected = 7_500 + split.shareCents;
      expect(balance.myExpensesCents).toBe(expected);
      expect(sum(breakdown.byOrganizer)).toBe(expected);
      expect(sum(breakdown.byCategory)).toBe(expected);
      expect(sum(lines)).toBe(expected);
      expect(balance.partial).toEqual([]);
    },
    SLOW,
  );
});

describe("a past month changes that month and the following ones (NFR3.27)", () => {
  it(
    "an expense, an adjustment, the starting wealth and 'de quem é' each move the closings from that month on by the same amount",
    async () => {
      const { casa, ana, rafa, anaSource } = await casaOfTwo("2026-01");
      await setWealthAs(appServer, ana.person.id, 100_000);
      // The function fixes the start at the current month; the owner moves it to January.
      await admin`delete from app.starting_wealth where person_id = ${ana.person.id}`;
      await wealthFrom(ana, "2026-01", 100_000);
      const expense = await personal(ana, "2026-02-05", 10_000);
      const split = await arrangeOwned(admin, casa, {
        month: "2026-02",
        amountCents: 20_000,
        author: rafa,
        ownership: "split",
      });
      const months = ["2026-01", "2026-02", "2026-03"];
      const closing = async () => (await closings(ana, months)).map((m) => m.closingCents);
      const before = await closing();

      await admin`update app.transaction set amount_cents = 11_000 where id = ${expense}`;
      expect(await closing()).toEqual([before[0], before[1]! - 1_000, before[2]! - 1_000]);

      // February's income goes R$ 500,00 up, and with it her proportion of the Dividida: 650/1050
      // of R$ 200,00 is R$ 123,81 instead of R$ 120,00, so the month gains R$ 496,19.
      await adjustSource(appServer, ana, anaSource, "2026-02", 650_000);
      expect(await closing()).toEqual([before[0], before[1]! + 48_619, before[2]! + 48_619]);

      await setWealthAs(appServer, ana.person.id, 110_000);
      expect(await closing()).toEqual([
        before[0]! + 10_000,
        before[1]! + 58_619,
        before[2]! + 58_619,
      ]);

      // The Dividida of R$ 200,00 becomes "Só de Ana", confirmed: her R$ 123,81 become R$ 200,00.
      await admin.begin(async (tx) => {
        await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
        await tx`update app.transaction
                 set ownership = 'member', owner_membership_id = ${ana.membershipId},
                     confirmation_status = 'confirmed', confirmation_answered_at = now()
                 where id = ${split}`;
      });
      expect(await closing()).toEqual([
        before[0]! + 10_000,
        before[1]! + 51_000,
        before[2]! + 51_000,
      ]);
      // Each opening is the closing of the month before.
      const after = await closings(ana, months);
      expect(after[1]!.openingCents).toBe(after[0]!.closingCents);
      expect(after[2]!.openingCents).toBe(after[1]!.closingCents);
    },
    SLOW,
  );
});

describe("the status of the Divisão follows the fixed order (NFR3.28)", () => {
  it(
    "frozen with the stored share even while waiting, alone at 100%, waiting with and without a split expense, complete",
    async () => {
      const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
      const [ana, rafa] = casa.members as [SplitMember, SplitMember];
      await backdateOrganizer(admin, casa.organizerId, "2026-01");
      // Rafa never gives the consent: every month that is not frozen waits for him.
      await giveConsent(appServer, casa, ana);
      await addSource(appServer, ana, { startMonth: "2026-01", amountCents: 600_000 });
      await wealthFrom(ana, "2026-01", 0);
      await arrangeOwned(admin, casa, {
        month: "2026-01",
        amountCents: 10_000,
        author: rafa,
        ownership: "split",
      });
      // February has no split expense; March is frozen with Ana's stored R$ 25,00.
      await arrangeOwned(admin, casa, {
        month: "2026-03",
        amountCents: 5_000,
        author: rafa,
        ownership: "split",
      });
      await arrangeSnapshot(admin, casa, "2026-03", 5_000, [
        { member: ana, basisPoints: 5_000, shareCents: 2_500 },
        { member: rafa, basisPoints: 5_000, shareCents: 2_500 },
      ]);
      const [jan, feb, mar] = await closings(ana, ["2026-01", "2026-02", "2026-03"]);
      // Waiting with a split expense: partial, nothing of it counted yet.
      expect(jan).toMatchObject({
        myExpensesCents: 0,
        partial: [{ organizerId: casa.organizerId, month: "2026-01", reason: "split-waiting" }],
      });
      // Waiting without a split expense: not partial by itself (only the earlier January).
      expect(feb!.partial).toEqual([
        { organizerId: casa.organizerId, month: "2026-01", reason: "earlier-month-partial" },
      ]);
      // Frozen: the stored share counts, even though the split still waits for Rafa.
      expect(mar!.myExpensesCents).toBe(2_500);
      expect(mar!.partial.some((p) => p.month === "2026-03")).toBe(false);

      // Ana alone in her Solo: 100% of the split, never waiting.
      const solo = await arrangeSplitCasa(appServer, admin, ["Bia"]);
      const [bia] = solo.members as [SplitMember];
      await backdateOrganizer(admin, solo.organizerId, "2026-01");
      await wealthFrom(bia, "2026-01", 0);
      await arrangeOwned(admin, solo, {
        month: "2026-02",
        amountCents: 7_000,
        author: bia,
        ownership: "split",
      });
      const [, biaFeb] = await closings(bia, ["2026-01", "2026-02"]);
      expect(biaFeb).toMatchObject({ myExpensesCents: 7_000, partial: [] });

      // Rafa gives the consent and his income: January becomes complete (60% of R$ 100,00).
      await giveConsent(appServer, casa, rafa);
      await addSource(appServer, rafa, { startMonth: "2026-01", amountCents: 400_000 });
      const [janAfter] = await closings(ana, ["2026-01"]);
      expect(janAfter).toMatchObject({ myExpensesCents: 6_000, partial: [] });
    },
    SLOW,
  );
});

describe("the partial spreads and goes away with its cause (NFR3.29)", () => {
  it(
    "December waiting marks January and February; the missing income clears the three; a left-unsettled month stays partial",
    async () => {
      const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
      const [ana, rafa] = casa.members as [SplitMember, SplitMember];
      await backdateOrganizer(admin, casa.organizerId, "2025-12");
      await giveConsent(appServer, casa, ana);
      await giveConsent(appServer, casa, rafa);
      await addSource(appServer, ana, { startMonth: "2025-12", amountCents: 600_000 });
      await wealthFrom(ana, "2025-12", 0);
      await arrangeOwned(admin, casa, {
        month: "2025-12",
        amountCents: 10_000,
        author: ana,
        ownership: "split",
      });
      const months = ["2025-12", "2026-01", "2026-02"];
      const [dec, jan, feb] = await closings(ana, months);
      expect(dec!.partial).toEqual([
        { organizerId: casa.organizerId, month: "2025-12", reason: "split-waiting" },
      ]);
      for (const later of [jan!, feb!]) {
        expect(later.partial).toEqual([
          { organizerId: casa.organizerId, month: "2025-12", reason: "earlier-month-partial" },
        ]);
      }

      await addSource(appServer, rafa, { startMonth: "2025-12", amountCents: 400_000 });
      for (const month of await closings(ana, months)) expect(month.partial).toEqual([]);

      // Rafa leaves another organizer, Festa, without a freeze: its months stay partial for him.
      const festa = await arrangeSplitCasa(appServer, admin, ["Bia", "Rafa"]);
      const [bia, rafaInFesta] = festa.members as [SplitMember, SplitMember];
      await backdateOrganizer(admin, festa.organizerId, "2026-01");
      await arrangeOwned(admin, festa, {
        month: "2026-01",
        amountCents: 8_000,
        author: bia,
        ownership: "split",
      });
      await wealthFrom(rafaInFesta, "2026-01", 0);
      await asPerson(
        appServer,
        rafaInFesta.person.id,
        (tx) => tx`select app.end_membership(${rafaInFesta.membershipId}::uuid, 'left')`,
      );
      await backdateExit(admin, rafaInFesta.membershipId, "2026-01");
      const [rafaJan, rafaFeb] = await closings(rafaInFesta, ["2026-01", "2026-02"]);
      expect(rafaJan!.partial).toContainEqual({
        organizerId: festa.organizerId,
        month: "2026-01",
        reason: "left-unsettled",
      });
      expect(rafaFeb!.partial).toContainEqual({
        organizerId: festa.organizerId,
        month: "2026-01",
        reason: "earlier-month-partial",
      });
    },
    SLOW,
  );
});

describe("an organizer left counts only up to the exit (NFR3.30)", () => {
  it(
    "her whole expenses count from December to March, the split share only in the frozen month, nothing from April, and deleting Casa takes every month out",
    async () => {
      // Only a member who is not the owner leaves: here the one who leaves (called Ana in the test)
      // is the second member of casaOfTwo, and the owner (called Rafa) stays.
      const { casa, ana: rafa, rafa: ana } = await casaOfTwo("2025-12");
      await wealthFrom(ana, "2025-12", 0);
      for (const month of ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04"]) {
        await arrangeOwned(admin, casa, {
          month,
          amountCents: 1_000,
          author: ana,
          ownership: "author",
        });
        await arrangeOwned(admin, casa, {
          month,
          amountCents: 10_000,
          author: rafa,
          ownership: "split",
        });
      }
      // January is frozen with Ana's R$ 60,00; Ana leaves in March.
      await arrangeSnapshot(admin, casa, "2026-01", 10_000, [
        { member: ana, basisPoints: 6_000, shareCents: 6_000 },
        { member: rafa, basisPoints: 4_000, shareCents: 4_000 },
      ]);
      await asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.end_membership(${ana.membershipId}::uuid, 'left')`,
      );
      await backdateExit(admin, ana.membershipId, "2026-03");
      const months = ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04"];
      const spent = async () => (await closings(ana, months)).map((m) => m.myExpensesCents);
      expect(await spent()).toEqual([1_000, 7_000, 1_000, 1_000, 0]);
      const breakdown = await as(ana, async (b) =>
        value(await b.personalBalance.getMyMonthBreakdown("2026-02")),
      );
      expect(breakdown.byOrganizer).toContainEqual({
        organizerId: casa.organizerId,
        myShareCents: 1_000,
        left: true,
      });

      // Rafa deletes Casa: none of its months stay in Ana's balance.
      await admin.begin(async (tx) => {
        await tx`delete from app.split_snapshot_share where snapshot_id in (
                   select id from app.split_snapshot where organizer_id = ${casa.organizerId})`;
        await tx`delete from app.split_snapshot where organizer_id = ${casa.organizerId}`;
        await tx`delete from app.income_sharing_settings where organizer_id = ${casa.organizerId}`;
        await tx`delete from app.transaction where organizer_id = ${casa.organizerId}`;
        await tx`delete from app.category where organizer_id = ${casa.organizerId}`;
        await tx`delete from app.membership where organizer_id = ${casa.organizerId}`;
        await tx`delete from app.organizer where id = ${casa.organizerId}`;
      });
      expect(await spent()).toEqual([0, 0, 0, 0, 0]);
    },
    SLOW,
  );
});
