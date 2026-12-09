import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor } from "@/app/_server/personal-balance-deps";
import { servicesFor } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { addMonths, monthOf } from "@/shared-kernel/month-ref";
import { balancePortsOver } from "@/testing/balance-harness";
import type { InMemoryStore } from "@/testing/in-memory";
import {
  arrangeOwned,
  arrangeSnapshot,
  backdateExit,
  backdateJoin,
  endMembershipAs,
} from "../support/balance";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
  SQLSTATE,
} from "../support/db";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import {
  arrangeSeries,
  currentMonth,
  monthsBetween,
  occurrencesOf,
  shiftMonth,
} from "../support/ledger";
import { mirrorStore, refreshMirror } from "../support/mirror";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
} from "../support/organizers";

// Intent 261206, U4 (ADR-012; NFR9.1, NFR2.20 to NFR2.27): the stored monthly summary of the
// balance. Each invalidation trigger marks the right people from the right month, and only them;
// nobody reads or writes another person's summary; a write with an old version writes nothing; the
// current month is never stored; the privileges and the forced Row Level Security of the three
// tables. Plan Step 22 (NFR1.7, NFR1.16, NFR3.5): an invalidation only appends a mark, a write
// consumes only the marks its read saw, the freeze does not invalidate and the balance stays the
// one from the start, and two invalidations never wait on each other, not even an invitation
// accepted while a freeze holds. Then a property test with a fixed seed: after each change of a random sequence, the
// balance read with the summary is the same as the one computed from the start without it, in the
// local Supabase and in the doubles (NFR8.8).
const admin = adminSql();
const appServer = appServerSql();
const SLOW = 180_000;
const START = "2025-01";
const SEEDED = monthsBetween(START, "2025-12");

afterAll(async () => {
  await closeDatabase();
});

// --- The invalidation, table by table ------------------------------------------------------

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let bia: SplitMember;
let elis: SplitMember;
let davi: { id: string; personalOrganizerId: string; soloId: string; soloMembership: string };
let people: Record<string, string>;
let anaSource: string;
let rafaSource: string;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa", "Bia", "Elis"]);
  [ana, rafa, bia, elis] = casa.members as [SplitMember, SplitMember, SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, START);
  for (const member of casa.members) await backdateJoin(admin, member.membershipId, START);
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  anaSource = await addSource(appServer, ana, { startMonth: START, amountCents: 500_000 });
  rafaSource = await addSource(appServer, rafa, { startMonth: START, amountCents: 300_000 });
  // Elis left Casa in March 2025.
  await endMembershipAs(appServer, elis, elis, "left");
  await backdateExit(admin, elis.membershipId, "2025-03");
  const daviPerson = await arrangeNamedPerson(appServer, admin, "d", "Davi");
  const solo = await arrangeShared(appServer, daviPerson, "Solo");
  davi = {
    id: daviPerson.id,
    personalOrganizerId: daviPerson.space.organizerId,
    soloId: solo.organizerId,
    soloMembership: solo.ownerMembershipId,
  };
  people = {
    Ana: ana.person.id,
    Rafa: rafa.person.id,
    Bia: bia.person.id,
    Elis: elis.person.id,
    Davi: davi.id,
  };
  for (const personId of Object.values(people)) {
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${personId}, 1000, ${`${START}-01`}::date)`;
  }
}, SLOW);

/** Every person with January to December 2025 stored and no mark. */
async function seed() {
  const ids = Object.values(people);
  await admin`delete from app.balance_month_summary where person_id = any(${ids}::uuid[])`;
  await admin`delete from app.balance_dirty_log where person_id = any(${ids}::uuid[])`;
  await admin`insert into app.balance_month_summary
                (person_id, month, income_cents, my_expenses_cents, closing_cents)
              select p, m::date, 0, 0, 1000
              from unnest(${ids}::uuid[]) as p,
                   generate_series(${`${START}-01`}::date, '2025-12-01'::date, interval '1 month') m`;
}

/**
 * The first month invalidated of each person, from her marks ("untouched" without a mark, "start"
 * from her start). An invalidation only appends marks (plan Step 22): the stored months stay.
 */
async function invalidated(): Promise<Record<string, string>> {
  const ids = Object.values(people);
  const rows = await admin<
    { person_id: string; everything: boolean | null; from: string | null; stored: number }[]
  >`
    select p as person_id,
           (select bool_or(l.from_month is null) from app.balance_dirty_log l
            where l.person_id = p) as everything,
           (select to_char(min(l.from_month), 'YYYY-MM') from app.balance_dirty_log l
            where l.person_id = p) as "from",
           (select count(*)::int from app.balance_month_summary s where s.person_id = p) as stored
    from unnest(${ids}::uuid[]) as p`;
  const result: Record<string, string> = {};
  for (const [name, id] of Object.entries(people)) {
    const row = rows.find((r) => r.person_id === id)!;
    expect(row.stored, `${name}: an invalidation deletes no stored month`).toBe(SEEDED.length);
    result[name] =
      row.everything === null
        ? "untouched"
        : row.everything || row.from! <= START
          ? "start"
          : row.from!;
  }
  return result;
}

const UNTOUCHED = {
  Ana: "untouched",
  Rafa: "untouched",
  Bia: "untouched",
  Elis: "untouched",
  Davi: "untouched",
};

describe("the invalidation, in the same command as the change (NFR9.1)", () => {
  it("app.transaction insert: everyone with a window in the month, from that month", async () => {
    await seed();
    await arrangeOwned(admin, casa, {
      month: "2025-06",
      amountCents: 1_000,
      author: ana,
      ownership: "split",
    });
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-06",
      Rafa: "2025-06",
      Bia: "2025-06",
    });
  });

  it("app.transaction insert before an exit also reaches who left (window up to the exit)", async () => {
    await seed();
    await arrangeOwned(admin, casa, {
      month: "2025-02",
      amountCents: 1_000,
      author: rafa,
      ownership: "split",
    });
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-02",
      Rafa: "2025-02",
      Bia: "2025-02",
      Elis: "2025-02",
    });
  });

  it("app.transaction update: the old and the new month; the description alone changes nothing", async () => {
    const id = await arrangeOwned(admin, casa, {
      month: "2025-06",
      amountCents: 2_000,
      author: bia,
      ownership: "split",
    });
    await seed();
    await admin`update app.transaction set description = 'Outra' where id = ${id}`;
    expect(await invalidated()).toEqual(UNTOUCHED);
    await admin`update app.transaction set occurred_on = '2025-04-10' where id = ${id}`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-04",
      Rafa: "2025-04",
      Bia: "2025-04",
    });
  });

  it("app.transaction delete: from its month", async () => {
    const id = await arrangeOwned(admin, casa, {
      month: "2025-09",
      amountCents: 3_000,
      author: ana,
      ownership: "author",
    });
    await seed();
    await admin`delete from app.transaction where id = ${id}`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-09",
      Rafa: "2025-09",
      Bia: "2025-09",
    });
  });

  it("app.card closing day: the organizers of its purchases, from the first installment", async () => {
    const cardId = randomUUID();
    const purchaseId = randomUUID();
    await admin`insert into app.card (id, person_id, name, closing_day) values (${cardId}, ${ana.person.id}, 'Cartão', 5)`;
    await admin`insert into app.installment_purchase (id, organizer_id, total_amount_cents, installment_count,
                  card_id, purchased_on, first_installment_month, category_id, author_membership_id,
                  closing_day_used, idempotency_key, ownership)
                values (${purchaseId}, ${casa.organizerId}, 2000, 2, ${cardId}, '2025-05-01', '2025-05',
                        ${casa.categoryId}, ${ana.membershipId}, 5, ${randomUUID()}, 'split')`;
    // Intent 261206, U5 (NFR2.34 (3)): an installment row is written only with the mark of
    // app.write_installments, which the migration owner sets here as that function does.
    await admin.begin(async (tx) => {
      await tx`select set_config('app.installments_write', 'on', true)`;
      for (const [number, day] of [
        [1, "2025-05-10"],
        [2, "2025-06-10"],
      ] as const) {
        await tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                   author_membership_id, installment_purchase_id, installment_number, ownership)
                 values (${casa.organizerId}, 'expense', 1000, ${casa.categoryId}, ${day},
                         ${ana.membershipId}, ${purchaseId}, ${number}, 'split')`;
      }
    });
    await seed();
    await admin`update app.card set name = 'Cartão 2' where id = ${cardId}`;
    expect(await invalidated()).toEqual(UNTOUCHED);
    await admin`update app.card set closing_day = 20 where id = ${cardId}`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-05",
      Rafa: "2025-05",
      Bia: "2025-05",
    });
  });

  it("app.income_source: the person and her partners in shared organizers, from its start", async () => {
    await seed();
    await addSource(appServer, bia, { startMonth: "2025-07", amountCents: 100_000 });
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-07",
      Rafa: "2025-07",
      Bia: "2025-07",
    });
  });

  it("app.income_source_amount: from the month of the new amount", async () => {
    await seed();
    await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                values (${anaSource}, '2025-08-01', 550000)`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-08",
      Rafa: "2025-08",
      Bia: "2025-08",
    });
  });

  it("app.income_source_adjustment: from the month adjusted", async () => {
    await seed();
    await admin`insert into app.income_source_adjustment (source_id, month, amount_cents)
                values (${rafaSource}, '2025-09-01', 0)`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-09",
      Rafa: "2025-09",
      Bia: "2025-09",
    });
  });

  it("app.income_one_off: from the month received", async () => {
    await seed();
    await admin`insert into app.income_one_off (person_id, received_on, amount_cents, description, idempotency_key)
                values (${bia.person.id}, '2025-10-05', 5000, 'Bônus', ${randomUUID()})`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-10",
      Rafa: "2025-10",
      Bia: "2025-10",
    });
  });

  it("app.split_snapshot and its shares: the organizer's people, from the frozen month", async () => {
    await seed();
    await arrangeSnapshot(admin, casa, "2025-11", 0, [
      { member: ana, basisPoints: 6_000, shareCents: 0 },
      { member: rafa, basisPoints: 4_000, shareCents: 0 },
    ]);
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-11",
      Rafa: "2025-11",
      Bia: "2025-11",
    });
    await seed();
    await admin`update app.split_snapshot_share set share_cents = 1
                where membership_id = ${rafa.membershipId}`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "2025-11",
      Rafa: "2025-11",
      Bia: "2025-11",
    });
  });

  it("app.income_sharing_settings: the organizer's people and who left, from the start", async () => {
    await seed();
    await admin`delete from app.income_sharing_settings where membership_id = ${bia.membershipId}`;
    expect(await invalidated()).toEqual({
      ...UNTOUCHED,
      Ana: "start",
      Rafa: "start",
      Bia: "start",
      Elis: "start",
    });
    await giveConsent(appServer, casa, bia);
  });

  it("app.starting_wealth: only the person herself, from the start", async () => {
    await seed();
    await admin`update app.starting_wealth set amount_cents = 2000 where person_id = ${ana.person.id}`;
    expect(await invalidated()).toEqual({ ...UNTOUCHED, Ana: "start" });
  });

  it("a change only of a month after the current one touches nothing stored", async () => {
    await seed();
    const next = addMonths(monthOf(new Date()), 1);
    await arrangeOwned(admin, casa, {
      month: next,
      amountCents: 1_000,
      author: ana,
      ownership: "split",
    });
    expect(await invalidated()).toEqual(UNTOUCHED);
  });

  it("app.organizer deleted: its members, from the start (the memberships go first)", async () => {
    await seed();
    await asPerson(
      appServer,
      davi.id,
      (tx) => tx`select app.delete_organizer(${davi.soloId}::uuid)`,
    );
    expect(await invalidated()).toEqual({ ...UNTOUCHED, Davi: "start" });
  });

  it("app.membership: who, when or the status, from the start; last_used_at changes nothing", async () => {
    await seed();
    await admin`update app.membership set last_used_at = now() where id = ${ana.membershipId}`;
    expect(await invalidated()).toEqual(UNTOUCHED);
    await arrangeMember(admin, casa.organizerId, { id: davi.id } as never);
    expect(await invalidated()).toEqual({
      Ana: "start",
      Rafa: "start",
      Bia: "start",
      Elis: "start",
      Davi: "start",
    });
  });

  it("app.membership_exit: the organizer's people and the person, from the start", async () => {
    await seed();
    await admin`delete from app.membership_exit where membership_id = ${elis.membershipId}`;
    expect(await invalidated()).toEqual({
      Ana: "start",
      Rafa: "start",
      Bia: "start",
      Elis: "start",
      Davi: "start",
    });
  });
});

// --- The read, the write and the privileges ----------------------------------------------------

type SummaryJson = { fromMonth: string | null; version: string; months: { month: string }[] };

function readAs(personId: string, to: string): Promise<SummaryJson> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<
      { summary: SummaryJson }[]
    >`select app.my_balance_summary(${to}) as summary`;
    return row!.summary;
  });
}

function saveAs(personId: string, version: string, months: unknown[]): Promise<boolean> {
  // Cast through text: a parameter postgres.js sees as jsonb would be encoded a second time.
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ saved: boolean }[]>`
      select app.save_my_balance_summary(${version}::text,
                                         ${JSON.stringify(months)}::text::jsonb) as saved`;
    return row!.saved;
  });
}

const monthEntry = (month: string, organizerId: string) => ({
  month,
  incomeCents: "100",
  myExpensesCents: "40",
  closingCents: "-9007199254740990",
  organizers: [{ organizerId, myShareCents: "40", splitStatus: "complete", left: false }],
});

describe("the read and the write of the summary (contract 5)", () => {
  it("nobody reads another person's summary: the tables and the read answer only her rows", async () => {
    await seed();
    const own = await readAs(rafa.person.id, "2026-01");
    expect(own.months.map((m) => m.month)).toEqual(SEEDED);
    await asPerson(appServer, rafa.person.id, async (tx) => {
      const [counts] = await tx<{ summary: number; dirty: number; others: number }[]>`
        select (select count(*)::int from app.balance_month_summary) as summary,
               (select count(*)::int from app.balance_dirty_log) as dirty,
               (select count(*)::int from app.balance_month_summary
                where person_id <> ${rafa.person.id}) as others`;
      expect(counts).toEqual({ summary: 12, dirty: 0, others: 0 });
    });
  });

  it("nobody writes the tables directly, not even her own rows (42501)", async () => {
    for (const statement of [
      (tx: Parameters<Parameters<typeof asPerson>[2]>[0]) =>
        tx`insert into app.balance_month_summary (person_id, month, income_cents, my_expenses_cents, closing_cents)
           values (${rafa.person.id}, '2024-01-01', 0, 0, 0)`,
      (tx: Parameters<Parameters<typeof asPerson>[2]>[0]) =>
        tx`update app.balance_month_summary set closing_cents = 0 where person_id = ${rafa.person.id}`,
      (tx: Parameters<Parameters<typeof asPerson>[2]>[0]) =>
        tx`delete from app.balance_dirty_log where person_id = ${rafa.person.id}`,
      (tx: Parameters<Parameters<typeof asPerson>[2]>[0]) =>
        tx`insert into app.balance_dirty_log (person_id, from_month) values (${rafa.person.id}, null)`,
      (tx: Parameters<Parameters<typeof asPerson>[2]>[0]) =>
        tx`insert into app.balance_month_organizer (person_id, month, organizer_id, my_share_cents, split_status, "left")
           values (${rafa.person.id}, '2025-01-01', ${casa.organizerId}, 0, 'none', false)`,
    ]) {
      await expectDbError(
        asPerson(appServer, rafa.person.id, statement),
        SQLSTATE.insufficientPrivilege,
      );
    }
  });

  it("a write with an old version writes nothing and answers false", async () => {
    await seed();
    await admin`delete from app.balance_month_summary where person_id = ${ana.person.id} and month >= '2025-06-01'`;
    const before = await readAs(ana.person.id, "2026-01");
    await arrangeOwned(admin, casa, {
      month: "2025-08",
      amountCents: 500,
      author: ana,
      ownership: "split",
    });
    // The write reaches August, the month of the change its read did not see.
    expect(
      await saveAs(ana.person.id, before.version, [
        monthEntry("2025-06", casa.organizerId),
        monthEntry("2025-07", casa.organizerId),
        monthEntry("2025-08", casa.organizerId),
      ]),
    ).toBe(false);
    const after = await readAs(ana.person.id, "2026-01");
    expect(after.months.map((m) => m.month)).toEqual(SEEDED.slice(0, 5));
    expect(after.fromMonth).toBe("2025-08");
    expect(after.version).not.toBe(before.version);
    // With the version of a read that saw the change it writes, consumes the mark and marks the
    // month after the last one written (the months after it were invalidated by the change).
    expect(
      await saveAs(ana.person.id, after.version, [
        monthEntry("2025-06", casa.organizerId),
        monthEntry("2025-07", casa.organizerId),
        monthEntry("2025-08", casa.organizerId),
      ]),
    ).toBe(true);
    const saved = await readAs(ana.person.id, "2026-01");
    expect(saved.months.map((m) => m.month)).toEqual(SEEDED.slice(0, 8));
    expect(saved.fromMonth).toBe("2025-09");
    const marks = await admin<{ from: string | null }[]>`
      select to_char(from_month, 'YYYY-MM') as "from" from app.balance_dirty_log
      where person_id = ${ana.person.id}`;
    expect(marks).toEqual([{ from: "2025-09" }]);
  });

  it("a mark of a transaction still open at the read is never consumed by the write (plan Step 22)", async () => {
    await seed();
    const holding = await admin.reserve();
    try {
      await holding.unsafe("begin");
      await holding`select set_config('app.ledger_confirmation_write', 'on', true)`;
      await holding`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                                 occurred_on, author_membership_id, idempotency_key,
                                                 ownership)
                    values (${casa.organizerId}, 'expense', 700, ${casa.categoryId}, '2025-04-10',
                            ${ana.membershipId}, ${randomUUID()}, 'split')`;
      // Ana reads and writes while the change is not committed: she does not see it.
      const read = await readAs(ana.person.id, "2026-01");
      expect(read.fromMonth).toBeNull();
      expect(read.months.map((m) => m.month)).toEqual(SEEDED);
      expect(
        await saveAs(ana.person.id, read.version, [monthEntry("2025-12", casa.organizerId)]),
      ).toBe(true);
      await holding.unsafe("commit");
    } finally {
      await holding.unsafe("rollback").catch(() => undefined);
      holding.release();
    }
    // The mark of the change stays: the months from April on are computed again.
    const after = await readAs(ana.person.id, "2026-01");
    expect(after.fromMonth).toBe("2025-04");
    expect(after.months.map((m) => m.month)).toEqual(SEEDED.slice(0, 3));
  });

  it("a write in a transaction that itself marked the person writes nothing (plan Step 22)", async () => {
    await seed();
    const saved = await asPerson(appServer, ana.person.id, async (tx) => {
      const [read] = await tx<{ summary: SummaryJson }[]>`
        select app.my_balance_summary('2026-01') as summary`;
      await tx`select * from app.set_my_starting_wealth(1500)`;
      const [row] = await tx<{ saved: boolean }[]>`
        select app.save_my_balance_summary(${read!.summary.version}::text,
                                           ${JSON.stringify([monthEntry("2025-12", casa.organizerId)])}::text::jsonb)
               as saved`;
      return row!.saved;
    });
    expect(saved).toBe(false);
    const after = await readAs(ana.person.id, "2026-01");
    expect(after.months).toEqual([]);
  });

  it("a mark of the same transaction from a month after the ones written keeps them, and stays (20261208220000)", async () => {
    await seed();
    await admin`delete from app.balance_month_summary where person_id = ${ana.person.id} and month >= '2025-06-01'`;
    const current = await currentMonth(admin);
    // A series of Casa up to date until last month: its occurrence of the current month is
    // written inside Ana's transaction, after her read, as the panel's share inputs do.
    await arrangeSeries(admin, {
      organizerId: casa.organizerId,
      authorMembershipId: ana.membershipId,
      categoryId: casa.categoryId,
      startMonth: shiftMonth(current, -1),
      lastMaterializedMonth: shiftMonth(current, -1),
    });
    const saved = await asPerson(appServer, ana.person.id, async (tx) => {
      const [read] = await tx<{ summary: SummaryJson }[]>`
        select app.my_balance_summary(${current}) as summary`;
      const [ensured] = await tx<{ count: number }[]>`
        select app.ensure_series_month(${casa.organizerId}::uuid, ${current}) as count`;
      expect(ensured!.count).toBe(1);
      const [row] = await tx<{ saved: boolean }[]>`
        select app.save_my_balance_summary(${read!.summary.version}::text,
                                           ${JSON.stringify([monthEntry("2025-06", casa.organizerId)])}::text::jsonb)
               as saved`;
      return row!.saved;
    });
    expect(saved).toBe(true);
    const after = await readAs(ana.person.id, current);
    expect(after.months.map((m) => m.month)).toEqual(SEEDED.slice(0, 6));
    const marks = await admin<{ from: string | null }[]>`
      select to_char(from_month, 'YYYY-MM') as "from" from app.balance_dirty_log
      where person_id = ${ana.person.id}`;
    expect(marks).toEqual([{ from: current }]);
    // The next write, in another transaction, consumes it: the current month is never stored.
    expect(
      await saveAs(ana.person.id, after.version, [monthEntry("2025-07", casa.organizerId)]),
    ).toBe(true);
    const left = await admin<{ n: number }[]>`
      select count(*)::int as n from app.balance_dirty_log where person_id = ${ana.person.id}`;
    expect(left[0]!.n).toBe(0);
  });

  it("a mark committed after the read refuses only a write that reaches it (20261208220000)", async () => {
    await seed();
    await admin`delete from app.balance_month_summary where person_id = ${ana.person.id} and month >= '2025-06-01'`;
    const before = await readAs(ana.person.id, "2026-01");
    await arrangeOwned(admin, casa, {
      month: "2025-08",
      amountCents: 500,
      author: ana,
      ownership: "split",
    });
    // June and July come before the change of August: written, and the mark stays.
    expect(
      await saveAs(ana.person.id, before.version, [
        monthEntry("2025-06", casa.organizerId),
        monthEntry("2025-07", casa.organizerId),
      ]),
    ).toBe(true);
    const after = await readAs(ana.person.id, "2026-01");
    expect(after.months.map((m) => m.month)).toEqual(SEEDED.slice(0, 7));
    expect(after.fromMonth).toBe("2025-08");
    // August itself is reached by the mark the read did not see: nothing is written.
    expect(
      await saveAs(ana.person.id, before.version, [monthEntry("2025-08", casa.organizerId)]),
    ).toBe(false);
    expect((await readAs(ana.person.id, "2026-01")).months).toHaveLength(7);
  });

  it("never stores the current month, a later one or one before the start", async () => {
    await admin`delete from app.balance_month_summary where person_id = ${bia.person.id}`;
    const current = monthOf(new Date());
    const { version } = await readAs(bia.person.id, current);
    expect(
      await saveAs(bia.person.id, version, [
        monthEntry("2024-12", casa.organizerId),
        monthEntry(START, casa.organizerId),
        monthEntry(current, casa.organizerId),
        monthEntry(addMonths(current, 1), casa.organizerId),
      ]),
    ).toBe(true);
    const [row] = await admin<{ months: string[] }[]>`
      select array_agg(to_char(month, 'YYYY-MM') order by month) as months
      from app.balance_month_summary where person_id = ${bia.person.id}`;
    expect(row!.months).toEqual([START]);
    // The amounts keep every cent (text in the JSON, bigint in the table).
    const [stored] = await admin<{ closing: string }[]>`
      select closing_cents::text as closing from app.balance_month_summary
      where person_id = ${bia.person.id} and month = ${`${START}-01`}::date`;
    expect(stored!.closing).toBe("-9007199254740990");
  });

  it("without a starting wealth nothing is stored; malformed months and no session are refused", async () => {
    const someone = await arrangeNamedPerson(appServer, admin, "w", "Wal");
    const { version: hers } = await readAs(someone.id, START);
    expect(await saveAs(someone.id, hers, [monthEntry(START, casa.organizerId)])).toBe(false);
    const { version } = await readAs(rafa.person.id, START);
    await expectDbError(saveAs(rafa.person.id, version, [{ month: "2025-1" }]), "22023");
    await expectDbError(
      saveAs(rafa.person.id, version, [
        { ...monthEntry(START, casa.organizerId), incomeCents: 1.5 },
      ]),
      "22023",
    );
    // The version is only a snapshot of a read (plan Step 22).
    for (const wrong of ["0", "9:3:", "3:9:12", "x:y:"]) {
      await expectDbError(saveAs(rafa.person.id, wrong, []), "22023");
    }
    await expectDbError(readAs(rafa.person.id, "2025-13"), "22023");
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select app.my_balance_summary('2025-01')`),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select app.save_my_balance_summary('1:1:', '[]'::jsonb)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("the deletion of contract 15 is refused outside an account deletion (42501)", async () => {
    await expectDbError(
      asPerson(
        appServer,
        rafa.person.id,
        (tx) => tx`select app.delete_my_balance_summary_on_account_deletion()`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

const CALLABLE = [
  "app.my_balance_summary(text)",
  "app.save_my_balance_summary(text, jsonb)",
  "app.delete_my_balance_summary_on_account_deletion()",
  // Recreated by the migration of plan Step 22, with the privileges of U6 kept.
  "app.freeze_split_on_exit(uuid, text)",
  "app.withdraw_income_consent(uuid)",
];
const INTERNAL = [
  "private.invalidate_balance(uuid[], date)",
  "private.balance_people_of(uuid, date)",
  "private.invalidate_balance_organizer(uuid, date, uuid[])",
  "private.invalidate_balance_partners(uuid, date)",
  "private.balance_on_transaction()",
  "private.balance_on_card()",
  "private.balance_on_income_source()",
  "private.balance_on_income_source_month()",
  "private.balance_on_income_one_off()",
  "private.balance_on_organizer_rows()",
  "private.balance_on_membership()",
  "private.balance_on_split_snapshot_share()",
  "private.balance_on_organizer_delete()",
  "private.balance_on_starting_wealth()",
];
const TABLES = [
  "app.balance_month_summary",
  "app.balance_month_organizer",
  "app.balance_dirty_log",
];

async function canExecute(role: string, signature: string): Promise<boolean> {
  if (role === "public") {
    const [row] = await admin<{ granted: boolean }[]>`
      select exists (
        select 1
        from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.oid = ${signature}::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE'
      ) as granted`;
    return row!.granted;
  }
  const [row] = await admin<{ allowed: boolean }[]>`
    select has_function_privilege(${role}, ${signature}, 'execute') as allowed`;
  return row!.allowed;
}

describe("the privileges of the summary (NFR2.20 to NFR2.27)", () => {
  it.each([...CALLABLE, ...INTERNAL])(
    "%s is security definer, with an empty search_path, owned by postgres",
    async (signature) => {
      const [row] = await admin<{ definer: boolean; config: string[]; owner: string }[]>`
        select prosecdef as definer, proconfig as config, proowner::regrole::text as owner
        from pg_proc where oid = ${signature}::regprocedure`;
      expect(row).toEqual({ definer: true, config: ['search_path=""'], owner: "postgres" });
    },
  );

  it.each(CALLABLE)("%s is executable by authenticated only", async (signature) => {
    expect(await canExecute("authenticated", signature)).toBe(true);
    for (const role of ["public", "anon", "service_role", "app_server"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it.each(INTERNAL)("%s is executable by no client role", async (signature) => {
    for (const role of ["public", "anon", "authenticated", "service_role", "app_server"]) {
      expect(await canExecute(role, signature), role).toBe(false);
    }
  });

  it.each(TABLES)("%s has forced RLS and only SELECT for authenticated", async (table) => {
    const [rls] = await admin<{ enabled: boolean; forced: boolean }[]>`
      select relrowsecurity as enabled, relforcerowsecurity as forced
      from pg_class where oid = ${table}::regclass`;
    expect(rls).toEqual({ enabled: true, forced: true });
    for (const privilege of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
      for (const role of ["anon", "authenticated", "service_role", "app_server"]) {
        const [row] = await admin<{ allowed: boolean }[]>`
          select has_table_privilege(${role}, ${table}, ${privilege}) as allowed`;
        expect(row!.allowed, `${role} ${privilege}`).toBe(
          role === "authenticated" && privilege === "SELECT",
        );
      }
    }
  });

  it("app.balance_dirty_log replaced app.balance_dirty, and no client role uses its sequence", async () => {
    const [row] = await admin<{ old: string | null }[]>`
      select to_regclass('app.balance_dirty')::text as old`;
    expect(row!.old).toBeNull();
    for (const role of ["anon", "authenticated", "service_role", "app_server"]) {
      const [use] = await admin<{ allowed: boolean }[]>`
        select has_sequence_privilege(${role}, 'app.balance_dirty_log_id_seq', 'USAGE,UPDATE,SELECT')
          as allowed`;
      expect(use!.allowed, role).toBe(false);
    }
  });
});

// --- The freeze without invalidation and the marks without waiting (plan Step 22) -------------

/** The balance of `month` through the server's composition, with or without the summary. */
function balanceFromDatabase(member: SplitMember, month: string, withoutSummary: boolean) {
  return withPersonTransaction(member.person, (tx) => {
    const services = servicesFor(tx, member.person.id);
    return balanceDepsFor(tx, services, { withoutSummary }).personalBalance.getMonthBalance(month);
  });
}

/** The marks of each person, as `from_month` ("YYYY-MM", or null from her start). */
async function marksOf(members: SplitMember[]): Promise<(string | null)[][]> {
  const rows = await admin<{ person_id: string; from: string | null }[]>`
    select person_id, to_char(from_month, 'YYYY-MM') as "from" from app.balance_dirty_log
    where person_id = any(${members.map((m) => m.person.id)}::uuid[])
    order by id`;
  return members.map((m) => rows.filter((r) => r.person_id === m.person.id).map((r) => r.from));
}

/** A Casa with incomes, consent, split expenses in two past months and a starting wealth each. */
async function readyCasa(names: string[], months: string[]): Promise<SplitCasa> {
  const ready = await arrangeSplitCasa(appServer, admin, names);
  await backdateOrganizer(admin, ready.organizerId, months[0]!);
  await arrangeIncomes(
    appServer,
    ready,
    months[0]!,
    ready.members.map((_, index) => 100_000 * (index + 1)),
  );
  for (const [index, month] of months.entries()) {
    await arrangeExpense(admin, ready, { month, amountCents: 9_000 + 1_000 * index });
  }
  for (const member of ready.members) {
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${member.person.id}, 20000, ${`${months[0]}-01`}::date)`;
  }
  return ready;
}

/** The balance with the summary is the one computed from the start, now and in a past month. */
async function expectSameAsFromStart(members: SplitMember[], months: string[]) {
  for (const member of members) {
    for (const month of months) {
      expect(
        await balanceFromDatabase(member, month, false),
        `${member.person.name} ${month}`,
      ).toEqual(await balanceFromDatabase(member, month, true));
    }
  }
}

describe("the freeze does not invalidate (plan Step 22; NFR1.7, NFR1.16, NFR9.1)", () => {
  let current: string;
  let past: string[];
  let fcasa: SplitCasa;
  let gil: SplitMember;
  let ivo: SplitMember;
  let lu: SplitMember;

  beforeAll(async () => {
    current = monthOf(new Date());
    past = [addMonths(current, -2), addMonths(current, -1)];
    fcasa = await readyCasa(["Gil", "Ivo", "Lu"], past);
    [gil, ivo, lu] = fcasa.members as [SplitMember, SplitMember, SplitMember];
  }, SLOW);

  it("with the freeze mark on, the three tables do not invalidate; with it off, they do", async () => {
    await admin`delete from app.balance_dirty_log
                where person_id = any(${fcasa.members.map((m) => m.person.id)}::uuid[])`;
    const holding = await admin.reserve();
    try {
      await holding.unsafe("begin");
      const count = async () => {
        const [row] = await holding<{ count: number }[]>`
          select count(*)::int as count from app.balance_dirty_log
          where person_id = any(${fcasa.members.map((m) => m.person.id)}::uuid[])`;
        return row!.count;
      };
      const freezeMonth = async (month: string) => {
        const id = randomUUID();
        await holding`insert into app.split_snapshot (id, organizer_id, month, split_total_cents,
                                                       reason_membership_id, reason)
                      values (${id}, ${fcasa.organizerId}, ${month}, 0, ${gil.membershipId},
                              'consent-withdrawn')`;
        await holding`insert into app.split_snapshot_share (snapshot_id, membership_id,
                                                             proportion_basis_points, share_cents)
                      values (${id}, ${gil.membershipId}, 10000, 0)`;
        await holding`update app.income_sharing_settings set visibility = 'amount'
                      where membership_id = ${gil.membershipId}`;
      };
      await holding`select set_config('app.balance_freezing', 'on', true)`;
      await freezeMonth(past[0]!);
      expect(await count()).toBe(0);
      await holding`select set_config('app.balance_freezing', '', true)`;
      await freezeMonth(past[1]!);
      // Gil, Ivo and Lu, from the frozen month; then from the start (the consent row).
      expect(await count()).toBe(6);
    } finally {
      await holding.unsafe("rollback").catch(() => undefined);
      holding.release();
    }
  });

  it("an exit: app.end_membership marks everyone from the start, the freeze adds nothing, and the balance follows it", async () => {
    await expectSameAsFromStart([gil, ivo, lu], [current]);
    expect(await marksOf([gil, ivo, lu])).toEqual([[], [], []]);
    expect(await endAndFreeze(appServer, ivo, ivo, "left")).toBe(2);
    expect(await marksOf([gil, ivo, lu])).toEqual([[null], [null], [null]]);
    await expectSameAsFromStart([gil, ivo, lu], [current, past[1]!]);
  });

  it("a consent withdrawal: app.withdraw_income_consent marks everyone from the start before freezing", async () => {
    await arrangeExpense(admin, fcasa, { month: current, amountCents: 4_000 });
    await expectSameAsFromStart([gil, lu], [current]);
    // A mark of the current month stays until a past month is written: the current month is
    // never stored, so it hides nothing.
    expect(await marksOf([gil, lu])).toEqual([[current], [current]]);
    const [row] = await asPerson(
      appServer,
      lu.person.id,
      (tx) => tx<{ frozen: number }[]>`
        select app.withdraw_income_consent(${fcasa.organizerId}::uuid) as frozen`,
    );
    expect(row!.frozen).toBe(1);
    expect(await marksOf([gil, lu])).toEqual([
      [current, null],
      [current, null],
    ]);
    await expectSameAsFromStart([gil, ivo, lu], [current, past[0]!]);
  });

  it("a direct call of the freeze with consent-withdrawn still invalidates through the triggers", async () => {
    await expectSameAsFromStart([gil, lu], [current]);
    expect(await marksOf([gil, lu])).toEqual([[], []]);
    await asPerson(
      appServer,
      gil.person.id,
      (tx) => tx`select app.freeze_split_on_exit(${gil.membershipId}::uuid, 'consent-withdrawn')`,
    );
    expect(await marksOf([gil, lu])).toEqual([[null], [null]]);
    await expectSameAsFromStart([gil, lu], [current]);
  });
});

describe("invalidations never wait on each other (plan Step 22; NFR3.5)", () => {
  const second = appServerSql();
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it("two changes that mark the same people at the same time both go through", async () => {
    const holding = await admin.reserve();
    try {
      await holding.unsafe("begin");
      await holding`select set_config('app.ledger_confirmation_write', 'on', true)`;
      await holding`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                                 occurred_on, author_membership_id, idempotency_key,
                                                 ownership)
                    values (${casa.organizerId}, 'expense', 800, ${casa.categoryId}, '2025-05-10',
                            ${ana.membershipId}, ${randomUUID()}, 'split')`;
      const other = arrangeOwned(admin, casa, {
        month: "2025-06",
        amountCents: 900,
        author: rafa,
        ownership: "split",
      });
      const outcome = await Promise.race([
        other.then(() => "done"),
        sleep(5_000).then(() => "blocked"),
      ]);
      expect(outcome).toBe("done");
      await holding.unsafe("commit");
    } finally {
      await holding.unsafe("rollback").catch(() => undefined);
      holding.release();
    }
  });

  it("accepting an invitation does not wait for a freeze holding its transaction, with a stored summary", async () => {
    const current = monthOf(new Date());
    const months = [addMonths(current, -2), addMonths(current, -1)];
    const held = await readyCasa(["Rosa", "Tito"], months);
    const [rosa, tito] = held.members as [SplitMember, SplitMember];
    await expectSameAsFromStart([rosa, tito], [current]);
    const work = await arrangeShared(appServer, tito.person, "Trabalho");
    const invitation = await arrangeInvitation(admin, {
      organizerId: work.organizerId,
      invitedByMembershipId: work.ownerMembershipId,
      email: rosa.person.email,
    });

    let frozen = () => {};
    const frozenGate = new Promise<void>((resolve) => {
      frozen = resolve;
    });
    let release = () => {};
    const releaseGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const freezing = asPerson(appServer, tito.person.id, async (tx) => {
      await tx`select app.end_membership(${tito.membershipId}::uuid, 'left')`;
      const [row] = await tx<{ frozen: number }[]>`
        select app.freeze_split_on_exit(${tito.membershipId}::uuid, 'left') as frozen`;
      frozen();
      await releaseGate;
      return row!.frozen;
    });
    await frozenGate;
    const accepting = asPerson(
      second,
      rosa.person.id,
      (tx) => tx`select app.accept_invitation(${invitation.tokenHash})`,
    );
    const outcome = await Promise.race([
      accepting.then(() => "done"),
      sleep(5_000).then(() => "blocked"),
    ]);
    release();
    expect(outcome).toBe("done");
    expect(await freezing).toBe(2);
    await accepting;
    await expectSameAsFromStart([rosa, tito], [current, months[1]!]);
  });
});

// --- Property: with the summary, the same balance as from the start ----------------------------

/** A small generator with a fixed seed (mulberry32), so every run draws the same sequence. */
function seeded(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!,
  };
}

describe("the visit after the first one reads the stored summary (ADR-012; NFR1.32, NFR1.40)", () => {
  // Gil, with a year of history in Casa; each visit is one panel computation in its own person
  // transaction, as the composition runs it, recording the months the share inputs are read for.
  let vcasa: SplitCasa;
  let gil: SplitMember;
  let current: string;
  let from: string;

  beforeAll(async () => {
    current = await currentMonth(admin);
    from = shiftMonth(current, -12);
    vcasa = await arrangeSplitCasa(appServer, admin, ["Gil", "Hana"]);
    gil = vcasa.members[0]!;
    await backdateOrganizer(admin, vcasa.organizerId, from);
    for (const member of vcasa.members) {
      await backdateJoin(admin, member.membershipId, from);
      await giveConsent(appServer, vcasa, member);
      await addSource(appServer, member, { startMonth: from, amountCents: 400_000 });
    }
    for (const month of [from, shiftMonth(current, -6), shiftMonth(current, -1)]) {
      await arrangeOwned(admin, vcasa, {
        month,
        amountCents: 12_345,
        author: gil,
        ownership: "split",
      });
    }
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${gil.person.id}, 250000, ${`${from}-01`}::date)`;
  }, SLOW);

  async function visit(withoutSummary = false) {
    const ranges: [string, string][] = [];
    const balance = await withPersonTransaction(gil.person, (tx) => {
      const services = servicesFor(tx, gil.person.id);
      const ledger = {
        ...services.ledger,
        getMyShareInputs: (a: string, b: string) => {
          ranges.push([a, b]);
          return services.ledger.getMyShareInputs(a, b);
        },
      };
      return balanceDepsFor(
        tx,
        { ...services, ledger },
        { withoutSummary },
      ).personalBalance.getMonthBalance(current);
    });
    return { balance, ranges };
  }

  async function storedMonths(): Promise<string[]> {
    const rows = await admin<{ month: string }[]>`
      select to_char(month, 'YYYY-MM') as month from app.balance_month_summary
      where person_id = ${gil.person.id} order by month`;
    return rows.map((r) => r.month);
  }

  async function reset() {
    await admin`delete from app.balance_month_summary where person_id = ${gil.person.id}`;
    await admin`delete from app.balance_dirty_log where person_id = ${gil.person.id}`;
  }

  it("with nothing to materialise: the first visit stores the past months, the second reads them", async () => {
    await reset();
    const first = await visit();
    expect(first.ranges).toEqual([[from, current]]);
    expect(await storedMonths()).toEqual(monthsBetween(from, shiftMonth(current, -1)));
    const second = await visit();
    expect(second.ranges).toEqual([[current, current]]);
    expect(second.balance).toEqual(first.balance);
    expect(second.balance).toEqual((await visit(true)).balance);
  });

  it("a series behind in the current month, materialised by the first visit, does not keep it from storing", async () => {
    await reset();
    // A series of Casa up to date until last month: the first visit writes its occurrence of the
    // current month (contract 2), in its own transaction, which marks Gil from the current month.
    const series = await arrangeSeries(admin, {
      organizerId: vcasa.organizerId,
      authorMembershipId: gil.membershipId,
      categoryId: vcasa.categoryId,
      amountCents: 9_000,
      startMonth: shiftMonth(current, -1),
      lastMaterializedMonth: shiftMonth(current, -1),
    });
    const first = await visit();
    expect((await occurrencesOf(admin, series)).map((o) => o.month)).toContain(current);
    expect(first.ranges).toEqual([[from, current]]);
    expect(await storedMonths()).toEqual(monthsBetween(from, shiftMonth(current, -1)));
    // The second visit computes only the current month, and answers the same as from the start.
    const second = await visit();
    expect(second.ranges).toEqual([[current, current]]);
    expect(second.balance).toEqual(first.balance);
    expect(second.balance).toEqual((await visit(true)).balance);
  });
});

describe("property: the balance with the summary is the one computed from the start (ADR-012)", () => {
  const FROM = "2025-10";
  const STEPS = 24;
  let pcasa: SplitCasa;
  let members: SplitMember[];
  let caio: SplitMember;
  let readers: SplitMember[];
  let store: InMemoryStore;
  let organizerIds: string[];
  let sources: Map<string, string>;
  const expenses: string[] = [];

  beforeAll(async () => {
    pcasa = await arrangeSplitCasa(appServer, admin, ["Lia", "Teo", "Nina"]);
    members = pcasa.members;
    await backdateOrganizer(admin, pcasa.organizerId, FROM);
    for (const member of members) await backdateJoin(admin, member.membershipId, FROM);
    for (const member of members) await giveConsent(appServer, pcasa, member);
    sources = new Map();
    for (const [index, member] of members.entries()) {
      // Nina's income starts in November: October waits for her (a partial month).
      const startMonth = index === 2 ? "2025-11" : FROM;
      sources.set(
        member.person.id,
        await addSource(appServer, member, { startMonth, amountCents: 200_000 * (index + 1) }),
      );
      await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                  values (${member.person.id}, ${50_000 * index}, ${`${FROM}-01`}::date)`;
    }
    // Caio is not in Casa yet: he joins at a random step (an entry).
    const caioPerson = await arrangeNamedPerson(appServer, admin, "c", "Caio");
    caio = { person: caioPerson, membershipId: "" };
    sources.set(
      caioPerson.id,
      await addSource(appServer, caio, { startMonth: FROM, amountCents: 150_000 }),
    );
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${caioPerson.id}, 7000, ${`${FROM}-01`}::date)`;
    readers = [...members, caio];
    organizerIds = [pcasa.organizerId, ...readers.map((m) => m.person.space.organizerId)];
    store = await mirrorStore(
      admin,
      readers.map((m) => m.person.id),
      organizerIds,
    );
  }, SLOW);

  async function fromDatabase(member: SplitMember, month: string, withoutSummary: boolean) {
    return withPersonTransaction(member.person, (tx) => {
      const services = servicesFor(tx, member.person.id);
      return balanceDepsFor(tx, services, { withoutSummary }).personalBalance.getMonthBalance(
        month,
      );
    });
  }

  it("after each change of a random sequence (seed 20261207), in the database and in the doubles", async () => {
    const random = seeded(20_261_207);
    const current = monthOf(new Date());
    const months = monthsBetween(FROM, current);
    const frozen = new Set<string>();
    let ninaLeft = false;
    let caioJoined = false;
    const ops = [
      "join",
      "expense",
      "expense",
      "expense",
      "move",
      "delete",
      "amount",
      "adjustment",
      "one-off",
      "wealth",
      "freeze",
      "personal",
      "leave",
    ] as const;

    for (let step = 0; step < STEPS; step += 1) {
      // An entry and an exit always happen, by step 8 and by step 16 at the latest.
      const drawn = random.pick(ops);
      const op = step === 8 && !caioJoined ? "join" : step === 16 && !ninaLeft ? "leave" : drawn;
      const month = random.pick(months);
      const active = [...(ninaLeft ? members.slice(0, 2) : members), ...(caioJoined ? [caio] : [])];
      const member = random.pick(active);
      if (op === "expense") {
        const ownership = random.pick(["split", "author", "member"] as const);
        expenses.push(
          await arrangeOwned(admin, pcasa, {
            month,
            amountCents: random.int(100, 90_000),
            author: member,
            ownership,
            ...(ownership === "member"
              ? {
                  owner: random.pick(active),
                  status: random.pick(["pending", "confirmed", "refused"] as const),
                }
              : {}),
          }),
        );
      } else if (op === "move" && expenses.length > 0) {
        await admin`update app.transaction set occurred_on = ${`${month}-12`}::date
                      where id = ${random.pick(expenses)}`;
      } else if (op === "delete" && expenses.length > 0) {
        const id = expenses.splice(random.int(0, expenses.length - 1), 1)[0]!;
        await admin`delete from app.transaction where id = ${id}`;
      } else if (op === "amount") {
        await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                      values (${sources.get(member.person.id)!}, ${`${month}-01`}::date, ${random.int(0, 900_000)})
                      on conflict (source_id, from_month) do update set amount_cents = excluded.amount_cents`;
      } else if (op === "adjustment") {
        await admin`insert into app.income_source_adjustment (source_id, month, amount_cents)
                      values (${sources.get(member.person.id)!}, ${`${month}-01`}::date, ${random.int(0, 900_000)})
                      on conflict (source_id, month) do update set amount_cents = excluded.amount_cents`;
      } else if (op === "one-off") {
        await admin`insert into app.income_one_off (person_id, received_on, amount_cents, description, idempotency_key)
                      values (${member.person.id}, ${`${month}-03`}::date, ${random.int(1, 90_000)}, 'Extra', ${randomUUID()})`;
      } else if (op === "wealth") {
        await admin`update app.starting_wealth set amount_cents = ${random.int(0, 9_000_000)}
                      where person_id = ${member.person.id}`;
      } else if (op === "freeze" && !frozen.has(month) && month !== current) {
        frozen.add(month);
        const total = random.int(0, 50_000);
        const first = Math.floor(total / 2);
        await arrangeSnapshot(admin, pcasa, month, total, [
          { member: members[0]!, basisPoints: 5_000, shareCents: first },
          { member: members[1]!, basisPoints: 5_000, shareCents: total - first },
        ]);
      } else if (op === "personal") {
        await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                                   occurred_on, author_membership_id, idempotency_key)
                      values (${member.person.space.organizerId}, 'expense', ${random.int(1, 50_000)},
                              ${member.person.space.expenseCategoryId}, ${`${month}-08`}::date,
                              ${member.person.space.membershipId}, ${randomUUID()})`;
      } else if (op === "leave" && !ninaLeft) {
        ninaLeft = true;
        await endMembershipAs(appServer, members[2]!, members[2]!, "left");
      } else if (op === "join" && !caioJoined) {
        caioJoined = true;
        caio.membershipId = await arrangeMember(admin, pcasa.organizerId, caio.person);
        await giveConsent(appServer, pcasa, caio);
      }

      await refreshMirror(
        store,
        admin,
        readers.map((m) => m.person.id),
        organizerIds,
      );
      for (const reader of readers) {
        for (const target of [current, random.pick(months)]) {
          const withSummary = await fromDatabase(reader, target, false);
          const fromStart = await fromDatabase(reader, target, true);
          expect(withSummary, `step ${step} ${op} ${reader.person.name} ${target}`).toEqual(
            fromStart,
          );
          const memory = balancePortsOver(store, reader.person.id);
          const memoryFromStart = balancePortsOver(store, reader.person.id, {
            withoutSummary: true,
          });
          expect(await memory.personalBalance.getMonthBalance(target)).toEqual(fromStart);
          expect(await memoryFromStart.personalBalance.getMonthBalance(target)).toEqual(fromStart);
        }
      }
    }

    // The summary was really used: past months are stored on both sides.
    const [stored] = await admin<{ count: number }[]>`
        select count(*)::int as count from app.balance_month_summary
        where person_id = any(${readers.map((m) => m.person.id)}::uuid[])`;
    expect(stored!.count).toBeGreaterThan(0);
    expect(store.balanceSummary.length).toBeGreaterThan(0);
    // The sequence of this seed went through an entry and an exit.
    expect({ caioJoined, ninaLeft }).toEqual({ caioJoined: true, ninaLeft: true });
  }, 600_000);
});
