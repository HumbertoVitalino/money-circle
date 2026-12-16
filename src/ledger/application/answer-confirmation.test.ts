import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { answerConfirmation } from "./answer-confirmation";
import { editTransaction } from "./edit-transaction";
import { recordTransaction } from "./record-transaction";

// Intent 261206, U3 (BR2.3, BR2.4, BR3.4, BR5.2; NFR3.15, NFR3.16, NFR7.14): the answer of the
// named person, over the in-memory stand-in of app.answer_expense_confirmation.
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
  const answer = (personId: string, input: Record<string, unknown> = {}) =>
    answerConfirmation(
      {
        organizerId: w.casa,
        transactionId: tx.transactionId,
        answer: "confirmed",
        revision: tx.ownership?.kind === "member" ? tx.ownership.confirmationRevision : 0,
        ...input,
      },
      w.depsFor(personId).deps,
    );
  return { w, caio, tx, answer };
}

describe("answerConfirmation (intent 261206 U3)", () => {
  it("Confirmar: the expense becomes confirmed and counts (BR2.3)", async () => {
    const { answer } = await world();
    expect(await answer(CAIO)).toMatchObject({
      ok: true,
      value: { answered: 1, expense: { ownership: { kind: "member", confirmation: "confirmed" } } },
    });
  });

  it("Recusar: the expense becomes refused (BR2.4)", async () => {
    const { answer } = await world();
    expect(await answer(CAIO, { answer: "refused" })).toMatchObject({
      ok: true,
      value: { expense: { ownership: { confirmation: "refused" } } },
    });
  });

  it("refuses an unknown answer and an invalid revision before the database (VALIDATION)", async () => {
    const { answer } = await world();
    for (const input of [
      { answer: "maybe" },
      { revision: -1 },
      { revision: 1.5 },
      { revision: "0" },
    ]) {
      expect(await answer(CAIO, input)).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    }
  });

  it("answers NOT_FOUND to the author, to someone else and for an unknown expense (NFR2.14)", async () => {
    const { answer } = await world();
    expect(await answer(ANA)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await answer(BETO)).toMatchObject({ ok: false });
    expect(await answer(CAIO, { transactionId: randomUUID() })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await answer(CAIO, { transactionId: "x" })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("answers CONFLICT confirmation.answered to a second answer (NFR3.15)", async () => {
    const { answer } = await world();
    expect((await answer(CAIO)).ok).toBe(true);
    expect(await answer(CAIO, { answer: "refused" })).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", reason: "confirmation.answered" },
    });
  });

  it("answers CONFLICT confirmation.stale when the amount changed after the screen opened (NFR3.16)", async () => {
    const { w, tx, answer } = await world();
    const edited = await editTransaction(
      {
        organizerId: w.casa,
        transactionId: tx.transactionId,
        amountCents: 210_000,
        categoryId: tx.categoryId,
        occurredOn: tx.occurredOn,
        description: null,
      },
      w.depsFor(ANA).deps,
    );
    expect(edited.ok).toBe(true);
    expect(await answer(CAIO)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", reason: "confirmation.stale" },
    });
  });

  it("answers the group of a series that waits for the same person (BR5.2)", async () => {
    const { w, answer } = await world({ recurring: true, occurredOn: "2026-01-10" });
    await w.depsFor(ANA).repos.series.ensureMonth(w.casa, "2026-03");
    const result = await answer(CAIO);
    expect(result).toMatchObject({ ok: true, value: { answered: 4 } });
    expect(new Set(w.store.transactions.map((t) => t.confirmationStatus))).toEqual(
      new Set(["confirmed"]),
    );
    expect(w.store.series[0]!.confirmationStatus).toBe("confirmed");
  });
});
