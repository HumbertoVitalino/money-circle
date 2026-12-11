import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ANA, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { answerConfirmation } from "./answer-confirmation";
import { decideRefused } from "./decide-refused";
import { deleteTransaction } from "./delete-transaction";
import { recordTransaction } from "./record-transaction";

// Intent 261206, U3 (BR4.1, BR4.3, BR4.4, BR5.3; NFR3.15): what the author decides about an
// expense the named person refused.
async function world(extra: Record<string, unknown> = {}) {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const caio = w.membershipOf(w.casa, CAIO);
  const recorded = await recordTransaction(
    {
      organizerId: w.casa,
      amountCents: 200_000,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      ownership: { ownership: "member", ownerMembershipId: caio },
      ...extra,
    },
    w.depsFor(ANA).deps,
  );
  if (!recorded.ok) throw new Error(`setup failed: ${recorded.error.reason}`);
  const tx = recorded.value;
  return { w, tx };
}

async function refuse(w: Awaited<ReturnType<typeof world>>["w"], transactionId: string) {
  const answered = await answerConfirmation(
    { organizerId: w.casa, transactionId, answer: "refused", revision: 0 },
    w.depsFor(CAIO).deps,
  );
  if (!answered.ok) throw new Error(`setup failed: ${answered.error.reason}`);
}

const decide = (
  w: Awaited<ReturnType<typeof world>>["w"],
  personId: string,
  input: { transactionId: string; decision: unknown; scope?: "only" | "forward" },
) => decideRefused({ organizerId: w.casa, ...input }, w.depsFor(personId).deps);

describe("decideRefused (intent 261206 U3)", () => {
  it("Fica só minha: the expense becomes the author's and leaves the refused list (BR4.1)", async () => {
    const { w, tx } = await world();
    await refuse(w, tx.transactionId);
    expect(
      await decide(w, ANA, { transactionId: tx.transactionId, decision: "author" }),
    ).toMatchObject({ ok: true, value: { ownership: { kind: "author" } } });
    expect(await w.depsFor(ANA).ledger.listMyRefusedExpenses()).toMatchObject({
      ok: true,
      value: [],
    });
  });

  it("Dividir: the expense is split again, without the named person (BR4.1)", async () => {
    const { w, tx } = await world();
    await refuse(w, tx.transactionId);
    expect(
      await decide(w, ANA, { transactionId: tx.transactionId, decision: "split" }),
    ).toMatchObject({ ok: true, value: { ownership: { kind: "split" } } });
    expect(w.store.transactions[0]).toMatchObject({
      ownerMembershipId: null,
      confirmationStatus: null,
    });
  });

  it("Apagar is the delete of today", async () => {
    const { w, tx } = await world();
    await refuse(w, tx.transactionId);
    expect(
      (
        await deleteTransaction(
          { organizerId: w.casa, transactionId: tx.transactionId },
          w.depsFor(ANA).deps,
        )
      ).ok,
    ).toBe(true);
    expect(w.store.transactions).toHaveLength(0);
  });

  it("refuses a decision out of the list (VALIDATION)", async () => {
    const { w, tx } = await world();
    await refuse(w, tx.transactionId);
    for (const decision of ["delete", "member", null]) {
      expect(await decide(w, ANA, { transactionId: tx.transactionId, decision })).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", reason: "refused.decisionInvalid" },
      });
    }
  });

  it("answers NOT_FOUND to anyone but the author (BR4.3)", async () => {
    const { w, tx } = await world();
    await refuse(w, tx.transactionId);
    expect(
      await decide(w, CAIO, { transactionId: tx.transactionId, decision: "split" }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await decide(w, ANA, { transactionId: randomUUID(), decision: "split" })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("answers CONFLICT when the expense is not refused, or was already decided (NFR3.15)", async () => {
    const { w, tx } = await world();
    expect(
      await decide(w, ANA, { transactionId: tx.transactionId, decision: "author" }),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT", reason: "confirmation.answered" } });
    await refuse(w, tx.transactionId);
    expect((await decide(w, ANA, { transactionId: tx.transactionId, decision: "author" })).ok).toBe(
      true,
    );
    expect(
      await decide(w, ANA, { transactionId: tx.transactionId, decision: "split" }),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });

  it("in a series, 'só este mês' decides the occurrence and 'este e os próximos' the series (BR5.3)", async () => {
    const { w } = await world({ recurring: true, occurredOn: "2026-01-10" });
    await w.depsFor(ANA).repos.series.ensureMonth(w.casa, "2026-03");
    const occurrence = (month: string) =>
      w.store.transactions.find((t) => t.occurrenceMonth === month)!;
    await refuse(w, occurrence("2026-01").transactionId);
    expect(occurrence("2026-03").confirmationStatus).toBe("refused");

    await decide(w, ANA, {
      transactionId: occurrence("2026-01").transactionId,
      decision: "author",
      scope: "only",
    });
    expect(occurrence("2026-01").ownership).toBe("author");
    expect(occurrence("2026-02").confirmationStatus).toBe("refused");

    await decide(w, ANA, {
      transactionId: occurrence("2026-02").transactionId,
      decision: "split",
      scope: "forward",
    });
    expect(["2026-01", "2026-02", "2026-03"].map((m) => occurrence(m).ownership)).toEqual([
      "author",
      "split",
      "split",
    ]);
    expect(w.store.series[0]!.ownership).toBe("split");
  });
});
