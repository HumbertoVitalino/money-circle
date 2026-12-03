import { describe, expect, it, vi } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { ANA, CAIO, createSplitWorld, DAVI, type SplitWorld } from "@/testing/income-split-harness";
import { saveIncome } from "./manage-income";
import { onMembershipEnded } from "./on-membership-ended";

// F5, BR20.9, BR20.13, NFR9.26: the IncomeSplit reaction to MembershipEnded, over the in-memory
// stand-in of app.freeze_split_on_exit.

async function closedOctober(w: SplitWorld) {
  for (const person of [ANA, CAIO, DAVI]) {
    await saveIncome(
      { organizerId: w.casa, month: "2026-10", amountCents: 300_000, acceptConsent: true },
      w.splitDeps(person),
    );
  }
  // November is open: Davi did not report it.
  for (const person of [ANA, CAIO]) {
    await saveIncome(
      { organizerId: w.casa, month: "2026-11", amountCents: 300_000 },
      w.splitDeps(person),
    );
  }
}

const ended = (organizerId: string, membershipId: string) =>
  createEvent("MembershipEnded", { organizerId, membershipId, reason: "left" });

describe("onMembershipEnded (BR20.9, BR20.13)", () => {
  it("freezes the closed months, then deletes the membership's incomes and preference", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    await closedOctober(w);
    const caio = w.endMembership(w.casa, CAIO);
    const onFrozen = vi.fn();

    await onMembershipEnded(ended(w.casa, caio), {
      split: w.splitDeps(ANA).split,
      onFrozen,
    });

    expect(onFrozen).toHaveBeenCalledWith(1);
    expect(w.store.snapshots).toMatchObject([
      { month: "2026-10", reason: "left", reasonMembershipId: caio },
    ]);
    expect(w.store.snapshots[0]!.shares).toHaveLength(3);
    expect(w.store.incomes.some((i) => i.membershipId === caio)).toBe(false);
    expect(w.store.incomeSettings.some((s) => s.membershipId === caio)).toBe(false);
  });

  it("repeating it does nothing and the first freeze stays (NFR9.26)", async () => {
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

  it("fails, undoing the exit, when the membership is still active", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    const davi = w.membershipOf(w.casa, DAVI);
    await expect(
      onMembershipEnded(ended(w.casa, davi), { split: w.splitDeps(ANA).split }),
    ).rejects.toMatchObject({ code: "42501" });
  });
});
