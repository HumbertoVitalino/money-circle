import { describe, expect, it } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import {
  createInMemoryStore,
  inMemoryBalanceSummary,
  inMemoryStartingWealth,
} from "@/testing/in-memory";
import { onAccountDeletedPersonalBalance } from "./on-account-deleted";

// Intent 261206, U4 (BR8.4, contract 15, ADR-012): the PersonalBalance reaction to AccountDeleted
// deletes the person's stored summary and then her starting wealth, only inside the account
// deletion (app.account_deleting).
const ANA = "1a2b3c4d-1111-4a5b-8c7d-9e0f1a2b3c4d";
const BETO = "2a2b3c4d-2222-4a5b-8c7d-9e0f1a2b3c4d";

function storeWithWealth() {
  const store = createInMemoryStore();
  store.startingWealth.push(
    { personId: ANA, amountCents: 100_000, startMonth: "2026-09" },
    { personId: BETO, amountCents: 5_000, startMonth: "2026-10" },
  );
  for (const personId of [ANA, BETO]) {
    store.balanceSummary.push({
      personId,
      month: "2026-09",
      incomeCents: 0,
      myExpensesCents: 0,
      closingCents: 100_000,
      organizers: [],
    });
    store.balanceDirtySeq += 1;
    store.balanceDirtyLog.push({ seq: store.balanceDirtySeq, personId, fromMonth: "2026-10" });
  }
  return store;
}

function depsOf(store: ReturnType<typeof createInMemoryStore>, deleting: boolean) {
  const options = { accountDeleting: () => deleting };
  return {
    summary: inMemoryBalanceSummary(store, ANA, options),
    wealth: inMemoryStartingWealth(store, ANA, options),
  };
}

describe("onAccountDeletedPersonalBalance (BR8.4)", () => {
  it("deletes only her summary and starting wealth, and finds nothing when published again", async () => {
    const store = storeWithWealth();
    const deps = depsOf(store, true);
    const event = createEvent("AccountDeleted", { personId: ANA });
    await onAccountDeletedPersonalBalance(event, deps);
    await onAccountDeletedPersonalBalance(event, deps);
    expect(store.startingWealth.map((w) => w.personId)).toEqual([BETO]);
    expect(store.balanceSummary.map((s) => s.personId)).toEqual([BETO]);
    expect(store.balanceDirtyLog.map((d) => d.personId)).toEqual([BETO]);
  });

  it("is refused outside the account deletion, and everything stays (42501)", async () => {
    const store = storeWithWealth();
    await expect(
      onAccountDeletedPersonalBalance(
        createEvent("AccountDeleted", { personId: ANA }),
        depsOf(store, false),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect(store.startingWealth).toHaveLength(2);
    expect(store.balanceSummary).toHaveLength(2);
  });

  it("deletes the summary before the starting wealth", async () => {
    const calls: string[] = [];
    await onAccountDeletedPersonalBalance(createEvent("AccountDeleted", { personId: ANA }), {
      summary: { deleteOnAccountDeletion: async () => void calls.push("summary") },
      wealth: { deleteOnAccountDeletion: async () => void calls.push("wealth") },
    });
    expect(calls).toEqual(["summary", "wealth"]);
  });

  it("passes a failure of the deletion on, so the whole account deletion is undone (NFR3.33)", async () => {
    const failure = new Error("connection lost");
    await expect(
      onAccountDeletedPersonalBalance(createEvent("AccountDeleted", { personId: ANA }), {
        summary: {
          deleteOnAccountDeletion: async () => {
            throw failure;
          },
        },
        wealth: { deleteOnAccountDeletion: async () => undefined },
      }),
    ).rejects.toBe(failure);
  });
});
