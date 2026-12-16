import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { MembershipEndedV1 } from "@/platform/events/events.v1";
import { ANA, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { answerConfirmation } from "./answer-confirmation";
import { onMembershipEnded } from "./on-membership-ended";
import { recordTransaction } from "./record-transaction";

// Intent 261206, U3 (BR6.1, BR6.2; Q2; NFR3.18): the Ledger's reaction to MembershipEnded, over
// the in-memory stand-in of app.refuse_pending_on_exit.
async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const caio = w.membershipOf(w.casa, CAIO);
  const record = async (extra: Record<string, unknown> = {}) => {
    const recorded = await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 10_000,
        categoryId: w.category(w.casa, "Moradia"),
        idempotencyKey: randomUUID(),
        ownership: { ownership: "member", ownerMembershipId: caio },
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!recorded.ok) throw new Error(`setup failed: ${recorded.error.reason}`);
    return recorded.value;
  };
  const event: MembershipEndedV1 = {
    type: "MembershipEnded",
    eventId: randomUUID(),
    occurredAt: "2026-03-20T15:00:00.000Z",
    organizerId: w.casa,
    membershipId: caio,
    reason: "left",
  } as MembershipEndedV1;
  const end = () => {
    const membership = w.store.memberships.find((m) => m.id === caio)!;
    membership.status = "ended";
  };
  return { w, caio, record, event, end };
}

describe("onMembershipEnded (intent 261206 U3)", () => {
  it("refuses the pending expenses and the confirmed series of the person who left; confirmed rows stay hers (BR6.1, BR6.2, Q2)", async () => {
    const { w, record, event, end } = await world();
    const pending = await record();
    const confirmed = await record();
    await answerConfirmation(
      {
        organizerId: w.casa,
        transactionId: confirmed.transactionId,
        answer: "confirmed",
        revision: 0,
      },
      w.depsFor(CAIO).deps,
    );
    const authorOnly = await record({
      ownership: { ownership: "author", ownerMembershipId: null },
    });
    end();
    const onRefused = vi.fn();
    await onMembershipEnded(event, { transactions: w.depsFor(ANA).repos.transactions, onRefused });
    expect(onRefused).toHaveBeenCalledWith(1);
    const statusOf = (id: string) =>
      w.store.transactions.find((t) => t.transactionId === id)!.confirmationStatus;
    expect(statusOf(pending.transactionId)).toBe("refused");
    expect(statusOf(confirmed.transactionId)).toBe("confirmed");
    expect(statusOf(authorOnly.transactionId)).toBeNull();
  });

  it("repeating the reaction does nothing", async () => {
    const { w, record, event, end } = await world();
    await record();
    end();
    const onRefused = vi.fn();
    const deps = { transactions: w.depsFor(ANA).repos.transactions, onRefused };
    await onMembershipEnded(event, deps);
    await onMembershipEnded(event, deps);
    expect(onRefused.mock.calls).toEqual([[1], [0]]);
  });

  it("fails, so the whole exit rolls back, when the membership is still active (NFR2.17, NFR3.18)", async () => {
    const { w, record, event } = await world();
    await record();
    await expect(
      onMembershipEnded(event, { transactions: w.depsFor(ANA).repos.transactions }),
    ).rejects.toThrow();
    expect(w.store.transactions[0]!.confirmationStatus).toBe("pending");
  });
});
