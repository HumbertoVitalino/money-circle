import { afterAll, describe, expect, it } from "vitest";
import {
  deleteOrganizerFor,
  leaveOrganizerFor,
  removeMemberFor,
} from "@/app/_server/organizer-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { eventBus } from "@/platform/events/registry";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  frozenMonthsOf,
  leftoversOf,
  type SplitCasa,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// F5, BR20.9, BR20.13, NFR9.26: the IncomeSplit reactions published through the mechanisms of U3
// (leaving, removing, deleting the organizer) and of the account deletion, against the local
// Supabase, in the person's transaction of the real registry.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

async function casaWithClosedMonth(names = ["Ana", "Beto", "Caio"]) {
  const casa = await arrangeSplitCasa(appServer, admin, names);
  const month = await currentMonth(admin);
  const past = shiftMonth(month, -1);
  await arrangeIncomes(appServer, casa, [
    { month: past, amounts: names.map((_, i) => 300_000 + i * 100_000) },
    // The current month is open: the last member did not report it.
    { month, amounts: names.slice(0, -1).map(() => 200_000) },
  ]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 90_000 });
  return { casa, month, past };
}

async function incomeCountOf(casa: SplitCasa) {
  const [row] = await admin<{ incomes: number; settings: number; snapshots: number }[]>`
    select (select count(*)::int from app.monthly_income where organizer_id = ${casa.organizerId}) as incomes,
           (select count(*)::int from app.income_sharing_settings where organizer_id = ${casa.organizerId}) as settings,
           (select count(*)::int from app.split_snapshot where organizer_id = ${casa.organizerId}) as snapshots`;
  return row!;
}

describe("MembershipEnded, IncomeSplit (U6) (BR20.9, BR20.13)", () => {
  it("leaving freezes the closed month and deletes the incomes and the preference of who left", async () => {
    const { casa, past } = await casaWithClosedMonth();
    const beto = casa.members[1]!;

    expect(await leaveOrganizerFor(beto.person.id, { organizerId: casa.organizerId })).toEqual({
      ok: true,
      value: undefined,
    });

    const frozen = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen.map((f) => [f.month, f.reason, f.total])).toEqual([[past, "left", 90_000]]);
    expect(frozen[0]!.shares.map((s) => s.membershipId)).toContain(beto.membershipId);
    expect(await leftoversOf(admin, beto.membershipId)).toEqual({ incomes: 0, settings: 0 });
  });

  it("removing by the owner freezes with the reason 'removed'", async () => {
    const { casa, past } = await casaWithClosedMonth();
    const [ana, , caio] = casa.members;

    const removed = await removeMemberFor(ana!.person.id, {
      organizerId: casa.organizerId,
      membershipId: caio!.membershipId,
    });

    expect(removed.ok).toBe(true);
    const frozen = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen.map((f) => [f.month, f.reason])).toEqual([[past, "removed"]]);
    expect(await leftoversOf(admin, caio!.membershipId)).toEqual({ incomes: 0, settings: 0 });
  });

  it("the account deletion of a member freezes with 'account-deleted'; publishing again does nothing (NFR9.26)", async () => {
    const { casa, past } = await casaWithClosedMonth();
    const beto = casa.members[1]!;
    const publishAccountDeleted = () =>
      withPersonTransaction(beto.person.id, (tx) =>
        eventBus.publish(tx, createEvent("AccountDeleted", { personId: beto.person.id })),
      );

    await publishAccountDeleted();
    const first = await frozenMonthsOf(admin, casa.organizerId);
    expect(first.map((f) => [f.month, f.reason])).toEqual([[past, "account-deleted"]]);
    expect(await leftoversOf(admin, beto.membershipId)).toEqual({ incomes: 0, settings: 0 });

    await publishAccountDeleted();
    expect(await frozenMonthsOf(admin, casa.organizerId)).toEqual(first);
  });

  it("a failing freeze undoes the exit itself", async () => {
    const { casa } = await casaWithClosedMonth();
    const beto = casa.members[1]!;
    // Publishing MembershipEnded for an active membership: the freeze refuses and the whole
    // transaction (here, nothing else) is rolled back with it.
    await expect(
      withPersonTransaction(beto.person.id, (tx) =>
        eventBus.publish(
          tx,
          createEvent("MembershipEnded", {
            organizerId: casa.organizerId,
            membershipId: beto.membershipId,
            reason: "left",
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect(await leftoversOf(admin, beto.membershipId)).toEqual({ incomes: 2, settings: 1 });
    expect(await frozenMonthsOf(admin, casa.organizerId)).toEqual([]);
  });
});

describe("OrganizerDeleted, IncomeSplit (U6) (BR20.13)", () => {
  it("deleting the organizer deletes its incomes, preferences and frozen months, after the Ledger", async () => {
    const { casa } = await casaWithClosedMonth();
    await leaveOrganizerFor(casa.members[1]!.person.id, { organizerId: casa.organizerId });
    expect((await incomeCountOf(casa)).snapshots).toBe(1);

    const deleted = await deleteOrganizerFor(casa.members[0]!.person.id, {
      organizerId: casa.organizerId,
    });

    expect(deleted).toEqual({ ok: true, value: { organizerId: casa.organizerId } });
    expect(await incomeCountOf(casa)).toEqual({ incomes: 0, settings: 0, snapshots: 0 });
    expect(await admin`select 1 from app.organizer where id = ${casa.organizerId}`).toHaveLength(0);
    // Repeating finds no organizer and answers NOT_FOUND, without error.
    expect(
      await deleteOrganizerFor(casa.members[0]!.person.id, { organizerId: casa.organizerId }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("the account deletion of the only participant deletes everything of the organizer", async () => {
    const { casa } = await casaWithClosedMonth(["Ana", "Beto"]);
    const [ana, beto] = casa.members;
    await leaveOrganizerFor(beto!.person.id, { organizerId: casa.organizerId });

    await withPersonTransaction(ana!.person.id, (tx) =>
      eventBus.publish(tx, createEvent("AccountDeleted", { personId: ana!.person.id })),
    );

    expect(await incomeCountOf(casa)).toEqual({ incomes: 0, settings: 0, snapshots: 0 });
    expect(await admin`select 1 from app.organizer where id = ${casa.organizerId}`).toHaveLength(0);
  });
});
