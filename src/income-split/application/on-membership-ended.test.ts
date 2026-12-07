import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { ANA, CAIO, createSplitWorld, DAVI, type SplitWorld } from "@/testing/income-split-harness";
import { giveConsent } from "./manage-income";
import { onMembershipEnded } from "./on-membership-ended";

// Intent 261206, U1 (F10, BR2.7, BR2.8): the IncomeSplit reaction to MembershipEnded, over the
// in-memory stand-in of app.freeze_split_on_exit with the profile incomes and the end mark.

/** October ready for everyone; November waits for Davi's income (his source ends in October). */
async function closedOctober(w: SplitWorld) {
  w.addSource(ANA, { startMonth: "2026-10", amountCents: 300_000 });
  w.addSource(CAIO, { startMonth: "2026-10", amountCents: 300_000 });
  w.addSource(DAVI, { startMonth: "2026-10", amountCents: 300_000, endMonth: "2026-10" });
  for (const person of [ANA, CAIO, DAVI]) {
    await giveConsent({ organizerId: w.casa }, w.splitDeps(person));
  }
  for (const occurredOn of ["2026-10-05", "2026-11-05"]) {
    const recorded = await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 30_001,
        categoryId: w.category(w.casa, "Moradia"),
        idempotencyKey: randomUUID(),
        occurredOn,
      },
      w.depsFor(ANA).deps,
    );
    if (!recorded.ok) throw new Error(`setup failed: ${recorded.error.reason}`);
  }
}

const ended = (organizerId: string, membershipId: string) =>
  createEvent("MembershipEnded", { organizerId, membershipId, reason: "left" });

describe("onMembershipEnded (BR2.7)", () => {
  it("freezes the ready months with the leaving member's income, then deletes her consent", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    await closedOctober(w);
    const caio = w.endMembership(w.casa, CAIO);
    const onFrozen = vi.fn();

    await onMembershipEnded(ended(w.casa, caio), { split: w.splitDeps(ANA).split, onFrozen });

    expect(onFrozen).toHaveBeenCalledWith(1);
    expect(w.store.snapshots).toMatchObject([
      { month: "2026-10", reason: "left", reasonMembershipId: caio, splitTotalCents: 30_001 },
    ]);
    expect(w.store.snapshots[0]!.shares).toHaveLength(3);
    expect(w.store.snapshots[0]!.shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(30_001);
    expect(w.store.incomeSettings.some((s) => s.membershipId === caio)).toBe(false);
    // The profile income belongs to PersonalIncome: the freeze never deletes it.
    expect(w.store.incomeSources.filter((s) => s.personId === CAIO)).toHaveLength(1);
  });

  it("repeating it does nothing and the first freeze stays", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    await closedOctober(w);
    const caio = w.endMembership(w.casa, CAIO);
    const deps = { split: w.splitDeps(ANA).split, onFrozen: vi.fn() };
    await onMembershipEnded(ended(w.casa, caio), deps);
    const first = structuredClone(w.store.snapshots);

    await onMembershipEnded(ended(w.casa, caio), deps);

    expect(deps.onFrozen).toHaveBeenLastCalledWith(0);
    expect(w.store.snapshots).toEqual(first);
  });

  it("fails, undoing the exit, when the membership is still active or ended without its mark", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    await closedOctober(w);
    const davi = w.membershipOf(w.casa, DAVI);
    await expect(
      onMembershipEnded(ended(w.casa, davi), { split: w.splitDeps(ANA).split }),
    ).rejects.toMatchObject({ code: "42501" });
    const caio = w.endMembership(w.casa, CAIO);
    delete w.store.endMarks[caio];
    await expect(
      onMembershipEnded(ended(w.casa, caio), { split: w.splitDeps(ANA).split }),
    ).rejects.toMatchObject({ code: "42501" });
    expect(w.store.snapshots).toEqual([]);
  });
});
