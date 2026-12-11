import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { inMemoryBenefits, todayIn } from "@/testing/in-memory";
import { addCard, ANA, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { changeOwnership } from "./change-ownership";
import { editTransaction } from "./edit-transaction";
import { recordTransaction } from "./record-transaction";

// Intent 261206, U7 (BR2.1, BR2.2, BR2.4, BR2.5; NFR2.46, NFR2.50, NFR3.54): the "Pago com" in the
// record, the edit, the change of owner and the series, over the in-memory stand-ins of the
// trigger zz_paid_with_benefit_guard.
const AUTHOR = { ownership: "author", ownerMembershipId: null };
const NOT_USABLE = { ok: false, error: { code: "VALIDATION", reason: "benefit.notUsable" } };

async function world() {
  const w = await createLedgerWorld();
  const benefitsOf = (personId: string) =>
    createBenefitsPort({
      repository: inMemoryBenefits(w.store, personId),
      today: () => todayIn(w.store),
    });
  const vr = await benefitsOf(ANA).createBenefit("vr", "VR");
  const caioVa = await benefitsOf(CAIO).createBenefit("va", "VA");
  if (!vr.ok || !caioVa.ok) throw new Error("setup failed");
  return { w, benefitsOf, vrId: vr.value.benefitId, caioVaId: caioVa.value.benefitId };
}

function record(w: LedgerWorld, extra: Record<string, unknown>, organizerId = w.casa) {
  return recordTransaction(
    {
      organizerId,
      amountCents: 9_000,
      categoryId: w.category(organizerId, "Mercado"),
      idempotencyKey: randomUUID(),
      ...extra,
    },
    w.depsFor(ANA).deps,
  );
}

describe("recording with Pago com (BR2.1, BR2.2)", () => {
  it("accepts Só minha in the Casa and an expense of Pessoal; the author reads the kind", async () => {
    const { w, vrId } = await world();
    const casa = await record(w, { ownership: AUTHOR, paidWithBenefitId: vrId });
    const pessoal = await record(w, { paidWithBenefitId: vrId }, w.pessoal);
    expect(casa.ok && casa.value.paidWithBenefit).toEqual({ benefitId: vrId, kind: "vr" });
    expect(pessoal.ok && pessoal.value.paidWithBenefit).toEqual({ benefitId: vrId, kind: "vr" });
  });

  it("refuses a Dividida expense, a card, installments and another person's benefit", async () => {
    const { w, vrId, caioVaId } = await world();
    expect(await record(w, { paidWithBenefitId: vrId })).toMatchObject(NOT_USABLE);
    const cardId = await addCard(w, ANA);
    expect(await record(w, { ownership: AUTHOR, cardId, paidWithBenefitId: vrId })).toMatchObject(
      NOT_USABLE,
    );
    expect(
      await record(w, {
        ownership: AUTHOR,
        installments: { cardId, count: 3 },
        paidWithBenefitId: vrId,
      }),
    ).toMatchObject(NOT_USABLE);
    expect(await record(w, { ownership: AUTHOR, paidWithBenefitId: caioVaId })).toMatchObject(
      NOT_USABLE,
    );
    expect(w.store.transactions).toHaveLength(0);
  });

  it("refuses an archived benefit (BR1.6)", async () => {
    const { w, benefitsOf, vrId } = await world();
    await benefitsOf(ANA).archiveBenefit(vrId);
    expect(await record(w, { ownership: AUTHOR, paidWithBenefitId: vrId })).toMatchObject(
      NOT_USABLE,
    );
  });

  it("another member reads only 'other' (NFR2.50)", async () => {
    const { w, vrId } = await world();
    await record(w, { ownership: AUTHOR, paidWithBenefitId: vrId });
    const seen = await w
      .depsFor(CAIO)
      .ledger.listMonthExpenses(w.casa, todayIn(w.store).slice(0, 7), {
        limit: 50,
      });
    expect(seen.ok && seen.value.items[0]?.paidWithBenefit).toBe("other");
  });

  it("a series paid with the VR copies the mark to the next months (NFR3.53)", async () => {
    const { w, vrId } = await world();
    // The world's clock is 2026-11-20: the series starts in November.
    const first = await record(w, { recurring: true, paidWithBenefitId: vrId }, w.pessoal);
    expect(first.ok).toBe(true);
    w.setNow("2027-01-15T15:00:00.000Z");
    await w.depsFor(ANA).ledger.ensureMonth(w.pessoal, "2027-01");
    const mark = { benefitId: vrId, kind: "vr" };
    expect(w.store.transactions.map((t) => t.paidWithBenefit)).toEqual([mark, mark, mark]);
  });
});

describe("editing and changing the owner (BR2.4, NFR3.54)", () => {
  async function marked() {
    const base = await world();
    const recorded = await record(base.w, { ownership: AUTHOR, paidWithBenefitId: base.vrId });
    if (!recorded.ok) throw new Error("setup failed");
    return { ...base, tx: recorded.value };
  }

  const editOf = (
    w: LedgerWorld,
    tx: { transactionId: string; categoryId: string; occurredOn: string },
  ) => ({
    organizerId: w.casa,
    transactionId: tx.transactionId,
    amountCents: 7_000,
    categoryId: tx.categoryId,
    occurredOn: tx.occurredOn,
    description: "Almoço",
  });

  it("the value of an expense of an archived benefit still changes", async () => {
    const { w, benefitsOf, vrId, tx } = await marked();
    await benefitsOf(ANA).archiveBenefit(vrId);
    const edited = await editTransaction(editOf(w, tx), w.depsFor(ANA).deps);
    expect(edited).toMatchObject({ ok: true, value: { amountCents: 7_000 } });
  });

  it("changing the owner to Dividida asks to change the Pago com first", async () => {
    const { w, tx } = await marked();
    expect(
      await changeOwnership(
        { organizerId: w.casa, transactionId: tx.transactionId, ownership: { ownership: "split" } },
        w.depsFor(ANA).deps,
      ),
    ).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "paidWith.changeFirst",
        fields: [{ field: "paidWith", reason: "paidWith.changeFirst" }],
      },
    });
    // Taking the mark out with the same save lets it go.
    const both = await editTransaction(
      { ...editOf(w, tx), ownership: { ownership: "split" }, paidWithBenefitId: null },
      w.depsFor(ANA).deps,
    );
    expect(both.ok && both.value.paidWithBenefit).toBeNull();
  });

  it("another member cannot change Ana's mark", async () => {
    const { w, tx, caioVaId } = await marked();
    expect(
      await editTransaction(
        { ...editOf(w, tx), paidWithBenefitId: caioVaId },
        w.depsFor(CAIO).deps,
      ),
    ).toMatchObject(NOT_USABLE);
    expect(
      await editTransaction({ ...editOf(w, tx), paidWithBenefitId: null }, w.depsFor(CAIO).deps),
    ).toMatchObject(NOT_USABLE);
  });
});
