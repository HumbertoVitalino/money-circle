import { describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  endAndFreeze,
  frozenMonthsOf,
  giveConsent,
  reportIncome,
  upsertIncome,
} from "../support/income-split";
import { currentMonth, monthsBetween, shiftMonth } from "../support/ledger";
import { arrangeMember, arrangeNamedPerson } from "../support/organizers";

// BR20.9, Q1, Q2, NFR9.28, NFR1.23, NFR10.15: the freeze of the closed months when a
// member leaves, against the local Supabase: closed months frozen, a month left open by a new
// member not frozen, a second exit that changes nothing, the trigger that refuses an income in a
// frozen month, an income written while a member leaves, and the volume of 10 members and 24
// months in up to 1 s with a fixed number of statements.
const admin = adminSql();
const appServer = appServerSql();
const otherConnection = appServerSql();
const OBJECT_NOT_IN_PREREQUISITE_STATE = "55000";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("closed months (BR20.9, Q1, Q2)", () => {
  it("freezes only the closed months; a month opened by a new member stays open", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [ana, beto, caio] = casa.members;
    const month = await currentMonth(admin);
    const [m1, m2, m3] = [shiftMonth(month, -3), shiftMonth(month, -2), shiftMonth(month, -1)];
    await arrangeIncomes(appServer, casa, [
      { month: m1, amounts: [500_000, 300_000, 200_000] },
      { month: m2, amounts: [500_000, 300_000, 200_000] },
      // Caio did not report m3: it is not closed.
      { month: m3, amounts: [500_000, 300_000] },
    ]);
    await arrangeExpense(admin, casa, { month: m1, amountCents: 100_000 });
    await arrangeExpense(admin, casa, { month: m2, amountCents: 50_000 });
    // Davi joined and reported only m2: m1 is not closed anymore for today's members (Q2).
    const davi = await arrangeNamedPerson(appServer, admin, "d", "Davi");
    const daviMember = {
      person: davi,
      membershipId: await arrangeMember(admin, casa.organizerId, davi),
    };
    await giveConsent(appServer, casa, daviMember);
    await reportIncome(appServer, casa, daviMember, m2, 100_000);

    expect(await endAndFreeze(appServer, beto!, beto!)).toBe(1);

    const frozen = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen.map((f) => [f.month, f.reason, f.total])).toEqual([[m2, "left", 50_000]]);
    expect(frozen[0]!.shares.map((s) => s.membershipId).sort()).toEqual(
      [ana!.membershipId, beto!.membershipId, caio!.membershipId, daviMember.membershipId].sort(),
    );
    expect(frozen[0]!.shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(50_000);
  });

  it("a second exit leaves the frozen month as it is", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [, beto, caio] = casa.members;
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await arrangeIncomes(appServer, casa, [{ month: past, amounts: [500_000, 300_000, 200_000] }]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 77_777 });

    expect(await endAndFreeze(appServer, beto!, beto!)).toBe(1);
    const first = await frozenMonthsOf(admin, casa.organizerId);
    expect(await endAndFreeze(appServer, caio!, caio!)).toBe(0);
    const second = await frozenMonthsOf(admin, casa.organizerId);

    expect(second).toEqual(first);
    expect(second[0]!.reason).toBe("left");
  });
});

describe("the frozen-month trigger (plan adjustment 3, BR20.11)", () => {
  it("refuses a new income and a change in a frozen month", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [ana, beto, caio] = casa.members;
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await arrangeIncomes(appServer, casa, [{ month: past, amounts: [500_000, 300_000, 200_000] }]);
    await endAndFreeze(appServer, beto!, beto!);

    await expectDbError(
      reportIncome(appServer, casa, ana!, past, 999_999),
      OBJECT_NOT_IN_PREREQUISITE_STATE,
    );
    await expectDbError(
      asPerson(
        appServer,
        caio!.person.id,
        (tx) => tx`update app.monthly_income set amount_cents = 1
                   where membership_id = ${caio!.membershipId} and month = ${past}`,
      ),
      OBJECT_NOT_IN_PREREQUISITE_STATE,
    );
    // The current month is open and still accepts the income.
    await reportIncome(appServer, casa, ana!, month, 510_000);
  });
});

describe("an income written while a member leaves (NFR9.28)", () => {
  it("a change waiting for the freeze's lock is refused; the frozen month keeps the old income", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const [ana, beto] = casa.members;
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await arrangeIncomes(appServer, casa, [{ month: past, amounts: [600_000, 400_000] }]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 1_000 });

    const frozenHeld = deferred();
    const release = deferred();
    const leaving = asPerson(appServer, beto!.person.id, async (tx) => {
      await tx`select app.end_membership(${beto!.membershipId}::uuid, 'left')`;
      await tx`select app.freeze_split_on_exit(${beto!.membershipId}::uuid, 'left')`;
      frozenHeld.resolve();
      await release.promise;
    });
    await frozenHeld.promise;
    const writing = asPerson(otherConnection, ana!.person.id, (tx) =>
      upsertIncome(tx, casa, ana!, past, 900_000),
    );
    await pause(300);
    release.resolve();
    await leaving;

    await expectDbError(writing, OBJECT_NOT_IN_PREREQUISITE_STATE);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen!.shares.map((s) => s.basisPoints)).toEqual([6_000, 4_000]);
  });

  it("a freeze waiting for the income's lock includes the new income", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const [ana, beto] = casa.members;
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await arrangeIncomes(appServer, casa, [{ month: past, amounts: [600_000, 400_000] }]);

    const written = deferred();
    const release = deferred();
    const writing = asPerson(appServer, ana!.person.id, async (tx) => {
      await upsertIncome(tx, casa, ana!, past, 400_000);
      written.resolve();
      await release.promise;
    });
    await written.promise;
    const leaving = endAndFreeze(otherConnection, beto!, beto!);
    await pause(300);
    release.resolve();
    await writing;

    expect(await leaving).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen!.shares.map((s) => s.basisPoints)).toEqual([5_000, 5_000]);
  });
});

describe("volume (NFR1.23, NFR10.15)", () => {
  it("freezes 24 closed months of 10 members in up to 1 s, in a fixed number of statements", async () => {
    const names = Array.from({ length: 10 }, (_, i) => `Membro ${i}`);
    const casa = await arrangeSplitCasa(appServer, admin, names);
    const month = await currentMonth(admin);
    const months = monthsBetween(shiftMonth(month, -23), month);
    const ids = casa.members.map((m) => m.membershipId);
    await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
                select unnest(${ids}::uuid[]), ${casa.organizerId}`;
    await admin`insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
                select ${casa.organizerId}, m.id, mo.month, 100000 + (random() * 900000)::int
                from unnest(${ids}::uuid[]) as m(id),
                     unnest(${months}::text[]) as mo(month)`;
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             split_mode)
                select ${casa.organizerId}, 'expense', 1 + (random() * 50000)::int, ${casa.categoryId},
                       (${`${months[0]}-01`}::date + (g % 700)), ${ids[0]!}, gen_random_uuid(), 'split'
                from generate_series(1, 2000) as g`;
    await admin.unsafe("vacuum analyze app.monthly_income");
    await admin.unsafe("vacuum analyze app.transaction");
    const leaver = casa.members[9]!;

    const ms = await asPerson(appServer, leaver.person.id, async (tx) => {
      await tx`select app.end_membership(${leaver.membershipId}::uuid, 'left')`;
      const started = performance.now();
      // The reaction sends this one statement; the function writes everything inside it.
      await tx`select app.freeze_split_on_exit(${leaver.membershipId}::uuid, 'left')`;
      return performance.now() - started;
    });

    expect(ms).toBeLessThan(1_000);
    const frozen = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen).toHaveLength(24);
    for (const f of frozen) {
      expect(f.shares).toHaveLength(10);
      expect(f.shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(f.total);
    }
    // The function writes the frozen months with two batch inserts, never in a loop.
    const [definition] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc where proname = 'freeze_split_on_exit'`;
    const body = definition!.body.toLowerCase();
    expect(body.match(/insert into app\.split_snapshot\b/g)).toHaveLength(1);
    expect(body.match(/insert into app\.split_snapshot_share\b/g)).toHaveLength(1);
    expect(body).not.toMatch(/\bloop\b/);
  });
});
