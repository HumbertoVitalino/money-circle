import { describe, expect, it } from "vitest";
import { benefitsPortContract } from "@/benefits/contracts/benefits-port.contract";
import { createEvent } from "@/platform/events/events.v1";
import { inMemoryBenefits, todayIn } from "@/testing/in-memory";
import { ANA, BETO, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { createBenefitsPort } from "./benefits-port";
import { BenefitsOfAnotherPersonError, onAccountDeletedBenefits } from "./on-account-deleted";

// Intent 261206, U7 (NFR8.12a): the contract suite of BenefitsPortV1 against the in-memory doubles,
// which follow the rules and codes of the migration; then what only the doubles can force: the
// checks before the repository, the balance and the use with expenses paid with the VR, archiving
// letting go of her series, and the reaction to AccountDeleted.
function portOf(w: LedgerWorld, personId: string) {
  return createBenefitsPort({
    repository: inMemoryBenefits(w.store, personId),
    today: () => todayIn(w.store),
  });
}

benefitsPortContract("in-memory doubles", async () => {
  const w = await createLedgerWorld();
  return { ana: portOf(w, ANA), rafa: portOf(w, CAIO), today: todayIn(w.store) };
});

const key = () => crypto.randomUUID();

async function anaWithVr(w: LedgerWorld) {
  const port = portOf(w, ANA);
  const vr = await port.createBenefit("vr", "VR");
  if (!vr.ok) throw new Error("no VR");
  return { port, vrId: vr.value.benefitId };
}

/** An expense of Ana recorded through the Ledger use case, with "Pago com". */
async function record(
  w: LedgerWorld,
  input: {
    organizerId: string;
    amountCents: number;
    paidWithBenefitId?: string;
    ownership?: unknown;
  },
) {
  const { recordTransaction } = await import("@/ledger/application/record-transaction");
  return recordTransaction(
    {
      organizerId: input.organizerId,
      amountCents: input.amountCents,
      categoryId: w.category(input.organizerId, "Mercado"),
      idempotencyKey: key(),
      ownership: input.ownership,
      paidWithBenefitId: input.paidWithBenefitId,
    },
    w.depsFor(ANA).deps,
  );
}

describe("BenefitsPortV1 over the doubles: what only the doubles can force", () => {
  it("checks the recharge before the repository: shape, amount, date and key", async () => {
    const w = await createLedgerWorld();
    let calls = 0;
    const repository = inMemoryBenefits(w.store, ANA);
    const port = createBenefitsPort({
      repository: {
        ...repository,
        recharge: (...args) => {
          calls += 1;
          return repository.recharge(...args);
        },
      },
      today: () => todayIn(w.store),
    });
    const id = crypto.randomUUID();
    const today = todayIn(w.store);
    expect(await port.recharge(id, { amountCents: "1" } as never)).toMatchObject({
      error: { code: "VALIDATION", reason: "benefit.invalid" },
    });
    expect(
      await port.recharge(id, { amountCents: 1.5, rechargedOn: today, idempotencyKey: "k" }),
    ).toMatchObject({ error: { reason: "amount.invalid" } });
    expect(
      await port.recharge(id, { amountCents: 1, rechargedOn: "2026-02-30", idempotencyKey: "k" }),
    ).toMatchObject({ error: { reason: "date.invalid" } });
    expect(
      await port.recharge(id, { amountCents: 1, rechargedOn: today, idempotencyKey: "" }),
    ).toMatchObject({ error: { reason: "idempotency.invalid" } });
    expect(
      await port.recharge("x", { amountCents: 1, rechargedOn: today, idempotencyKey: "k" }),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(calls).toBe(0);
  });

  it("AC6.1.1, AC6.1.2: R$ 800,00 recharged, R$ 850,00 paid with the VR is −R$ 50,00", async () => {
    const w = await createLedgerWorld();
    const { port, vrId } = await anaWithVr(w);
    const today = todayIn(w.store);
    await port.recharge(vrId, { amountCents: 80_000, rechargedOn: today, idempotencyKey: key() });
    const recorded = await record(w, {
      organizerId: w.pessoal,
      amountCents: 85_000,
      paidWithBenefitId: vrId,
    });
    expect(recorded.ok).toBe(true);
    const listed = await port.listBenefits();
    expect(listed.ok && listed.value[0]?.balanceCents).toBe(-5_000);
  });

  it("the use of the month groups by organizer and category; the organizer she left has no name (BR1.7)", async () => {
    const w = await createLedgerWorld();
    const { port, vrId } = await anaWithVr(w);
    await record(w, { organizerId: w.pessoal, amountCents: 6_000, paidWithBenefitId: vrId });
    await record(w, {
      organizerId: w.casa,
      amountCents: 9_000,
      paidWithBenefitId: vrId,
      ownership: { ownership: "author" },
    });
    const month = todayIn(w.store).slice(0, 7);
    const usage = await port.getUsage(vrId, month);
    expect(usage).toEqual({
      ok: true,
      value: [
        {
          organizerId: w.casa,
          categoryId: w.category(w.casa, "Mercado"),
          totalCents: 9_000,
          count: 1,
        },
        {
          organizerId: w.pessoal,
          categoryId: w.category(w.pessoal, "Mercado"),
          totalCents: 6_000,
          count: 1,
        },
      ],
    });
    // Ana leaves the Casa: its row loses the names.
    const membership = w.store.memberships.find(
      (m) => m.organizerId === w.casa && m.personId === ANA,
    )!;
    membership.status = "ended";
    const after = await port.getUsage(vrId, month);
    expect(after.ok && after.value[0]).toEqual({
      organizerId: null,
      categoryId: null,
      totalCents: 9_000,
      count: 1,
    });
  });

  it("archiving lets go only of her series paid with it (BR1.6)", async () => {
    const w = await createLedgerWorld();
    const { port, vrId } = await anaWithVr(w);
    const { recordTransaction } = await import("@/ledger/application/record-transaction");
    const recorded = await recordTransaction(
      {
        organizerId: w.pessoal,
        amountCents: 2_000,
        categoryId: w.category(w.pessoal, "Mercado"),
        idempotencyKey: key(),
        recurring: true,
        paidWithBenefitId: vrId,
      },
      w.depsFor(ANA).deps,
    );
    expect(recorded.ok && recorded.value.paidWithBenefit).toEqual({ benefitId: vrId, kind: "vr" });
    expect(w.store.series[0]?.paidWithBenefitId).toBe(vrId);
    expect((await port.archiveBenefit(vrId)).ok).toBe(true);
    expect(w.store.series[0]?.paidWithBenefitId).toBeNull();
    // The expense already recorded keeps the mark.
    expect(w.store.transactions[0]?.paidWithBenefit).toEqual({ benefitId: vrId, kind: "vr" });
  });
});

describe("onAccountDeletedBenefits (BR4.3, NFR2.49)", () => {
  it("deletes her recharges and benefits inside the account deletion, and empties the marks", async () => {
    const w = await createLedgerWorld();
    const { port, vrId } = await anaWithVr(w);
    await port.recharge(vrId, {
      amountCents: 100,
      rechargedOn: todayIn(w.store),
      idempotencyKey: key(),
    });
    await record(w, { organizerId: w.pessoal, amountCents: 100, paidWithBenefitId: vrId });
    await portOf(w, BETO).createBenefit("va", "VA");
    await onAccountDeletedBenefits(createEvent("AccountDeleted", { personId: ANA }), {
      benefits: inMemoryBenefits(w.store, ANA, { accountDeleting: () => true }),
    });
    expect(w.store.benefits.map((b) => b.personId)).toEqual([BETO]);
    expect(w.store.benefitRecharges).toEqual([]);
    expect(w.store.transactions[0]?.paidWithBenefit).toBeNull();
  });

  it("refuses outside the account deletion and for another person", async () => {
    const w = await createLedgerWorld();
    await expect(
      onAccountDeletedBenefits(createEvent("AccountDeleted", { personId: ANA }), {
        benefits: inMemoryBenefits(w.store, ANA),
      }),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      onAccountDeletedBenefits(createEvent("AccountDeleted", { personId: BETO }), {
        benefits: inMemoryBenefits(w.store, ANA, { accountDeleting: () => true }),
      }),
    ).rejects.toBeInstanceOf(BenefitsOfAnotherPersonError);
  });
});
