import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { ANA, CAIO, createSplitWorld, DAVI } from "@/testing/income-split-harness";
import { giveConsent } from "./manage-income";
import { onOrganizerDeleted } from "./on-organizer-deleted";

// F5, BR20.13, NFR9.26 (intent 261206 U1: no income per membership left to delete): the
// IncomeSplit reaction to OrganizerDeleted, over the in-memory app.delete_organizer_income_split.

async function filled() {
  const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
  for (const person of [ANA, CAIO, DAVI]) {
    w.addSource(person, { startMonth: "2026-10", amountCents: 100_000 });
    await giveConsent({ organizerId: w.casa }, w.splitDeps(person));
  }
  const recorded = await recordTransaction(
    {
      organizerId: w.casa,
      amountCents: 9_000,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      occurredOn: "2026-10-05",
    },
    w.depsFor(ANA).deps,
  );
  if (!recorded.ok) throw new Error("setup failed");
  const davi = w.endMembership(w.casa, DAVI);
  await w.splitDeps(ANA).split.freezeOnExit(davi, "left");
  return w;
}

const deleted = (organizerId: string) =>
  createEvent("OrganizerDeleted", { organizerId, reason: "deleted-by-owner" });

describe("onOrganizerDeleted (BR20.13)", () => {
  it("deletes the consents, preferences and frozen months of the organizer; repeating finds nothing", async () => {
    const w = await filled();
    expect(w.store.snapshots.length).toBeGreaterThan(0);

    await onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(ANA).split });
    await onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(ANA).split });

    expect(w.store.incomeSettings).toEqual([]);
    expect(w.store.snapshots).toEqual([]);
    // The profile incomes are the people's, not the organizer's.
    expect(w.store.incomeSources).toHaveLength(3);
  });

  it("refuses a member who is not the owner, deleting nothing", async () => {
    const w = await filled();
    await expect(
      onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(CAIO).split }),
    ).rejects.toMatchObject({ code: "42501" });
    expect(w.store.incomeSettings).toHaveLength(2);
    expect(w.store.snapshots.length).toBeGreaterThan(0);
  });

  it("leaves other organizers as they are", async () => {
    const w = await filled();
    await onOrganizerDeleted(deleted(w.pessoal), { split: w.splitDeps(ANA).split });
    expect(w.store.incomeSettings).toHaveLength(2);
  });
});
