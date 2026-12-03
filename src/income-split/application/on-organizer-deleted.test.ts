import { describe, expect, it } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { ANA, CAIO, createSplitWorld, DAVI } from "@/testing/income-split-harness";
import { saveIncome } from "./manage-income";
import { onOrganizerDeleted } from "./on-organizer-deleted";

// F5, BR20.13, NFR9.26: the IncomeSplit reaction to OrganizerDeleted, over the in-memory
// stand-in of app.delete_organizer_income_split.

async function filled() {
  const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
  for (const person of [ANA, CAIO, DAVI]) {
    await saveIncome(
      { organizerId: w.casa, month: "2026-10", amountCents: 100_000, acceptConsent: true },
      w.splitDeps(person),
    );
  }
  const davi = w.endMembership(w.casa, DAVI);
  await w.splitDeps(ANA).split.freezeOnExit(davi, "left");
  return w;
}

const deleted = (organizerId: string) =>
  createEvent("OrganizerDeleted", { organizerId, reason: "deleted-by-owner" });

describe("onOrganizerDeleted (BR20.13)", () => {
  it("deletes the incomes, preferences and frozen months of the organizer; repeating finds nothing", async () => {
    const w = await filled();
    expect(w.store.snapshots).toHaveLength(1);

    await onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(ANA).split });
    await onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(ANA).split });

    expect(w.store.incomes).toEqual([]);
    expect(w.store.incomeSettings).toEqual([]);
    expect(w.store.snapshots).toEqual([]);
  });

  it("refuses a member who is not the owner, deleting nothing", async () => {
    const w = await filled();
    await expect(
      onOrganizerDeleted(deleted(w.casa), { split: w.splitDeps(CAIO).split }),
    ).rejects.toMatchObject({ code: "42501" });
    expect(w.store.incomes).toHaveLength(2);
    expect(w.store.snapshots).toHaveLength(1);
  });

  it("leaves other organizers as they are", async () => {
    const w = await filled();
    await onOrganizerDeleted(deleted(w.pessoal), { split: w.splitDeps(ANA).split });
    expect(w.store.incomes).toHaveLength(2);
  });
});
