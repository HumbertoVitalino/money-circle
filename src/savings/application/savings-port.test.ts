import { describe, expect, it } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { savingsPortContract } from "@/savings/contracts/savings-port.contract";
import { SavingsRefusedError } from "@/savings/infrastructure/savings-errors";
import { ANA, BETO, CAIO, createBalanceWorld } from "@/testing/balance-harness";
import { inMemorySavings, todayIn } from "@/testing/in-memory";
import { createSavingsPort } from "./savings-port";
import { onAccountDeletedSavings, SavingsOfAnotherPersonError } from "./on-account-deleted";

// Intent 261206, U6 (NFR8.12): the contract suite of SavingsPortV1 against the in-memory doubles,
// which follow the rules and codes of the migration. The world: Ana with a starting wealth from
// September, Caio ("Rafa" of the suite) from November, Beto without one; today is 2026-11-20.
savingsPortContract("in-memory doubles", async () => {
  const w = await createBalanceWorld();
  await w.wealthAt(ANA, "2026-09", 100_000);
  await w.wealthAt(CAIO, "2026-11", 0);
  return {
    ana: w.savingsPort(ANA),
    rafa: w.savingsPort(CAIO),
    bia: w.savingsPort(BETO),
    startMonth: "2026-09",
    today: todayIn(w.store),
  };
});

describe("SavingsPortV1 over the doubles: what only the doubles can force", () => {
  it("the limit of 100 boxes, archived ones counted, is CONFLICT box.limit (NFR2.39)", async () => {
    const w = await createBalanceWorld();
    const port = w.savingsPort(ANA);
    for (let i = 0; i < 100; i += 1) {
      expect((await port.createBox(`Caixinha ${i}`)).ok).toBe(true);
    }
    expect(await port.createBox("A centésima primeira")).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "box.limit" },
    });
  });

  it("a movement is checked before the repository: amount, date and key (BR1.4, BR1.11)", async () => {
    const w = await createBalanceWorld();
    let calls = 0;
    const repository = inMemorySavings(w.store, ANA);
    const port = createSavingsPort({
      repository: {
        ...repository,
        invest: (...args) => {
          calls += 1;
          return repository.invest(...args);
        },
      },
    });
    const boxId = crypto.randomUUID();
    const today = todayIn(w.store);
    const base = { amountCents: 100, occurredOn: today, idempotencyKey: "k" };
    expect(await port.invest(boxId, { ...base, amountCents: 0 })).toMatchObject({
      error: { reason: "amount.invalid" },
    });
    expect(await port.invest(boxId, { ...base, amountCents: 1.5 })).toMatchObject({
      error: { reason: "amount.invalid" },
    });
    expect(await port.invest(boxId, { ...base, occurredOn: "20/11/2026" })).toMatchObject({
      error: { reason: "date.invalid" },
    });
    expect(await port.invest(boxId, { ...base, idempotencyKey: "" })).toMatchObject({
      error: { reason: "idempotency.invalid" },
    });
    expect(await port.invest("not-a-uuid", base)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(calls).toBe(0);
  });

  it("an investment above the ceiling is VALIDATION value.aboveCeiling", async () => {
    const w = await createBalanceWorld();
    await w.wealthAt(ANA, "2026-11", 0);
    const port = w.savingsPort(ANA);
    const box = await port.createBox("Cheia", 9_999_999_000);
    if (!box.ok) throw new Error("refused");
    expect(
      await port.invest(box.value.boxId, {
        amountCents: 1_000,
        occurredOn: todayIn(w.store),
        idempotencyKey: "k",
      }),
    ).toMatchObject({ error: { code: "VALIDATION", reason: "value.aboveCeiling" } });
  });

  it("an unexpected failure of the repository goes up as it is", async () => {
    const w = await createBalanceWorld();
    const repository = inMemorySavings(w.store, ANA);
    const port = createSavingsPort({
      repository: {
        ...repository,
        listMine: () => Promise.reject(new Error("connection lost")),
      },
    });
    await expect(port.listMyBoxes()).rejects.toThrow("connection lost");
  });
});

describe("the reaction to AccountDeleted (BR3.3, NFR3.47)", () => {
  async function withSavings() {
    const w = await createBalanceWorld();
    await w.wealthAt(ANA, "2026-11", 0);
    await w.wealthAt(CAIO, "2026-11", 0);
    for (const person of [ANA, CAIO]) {
      const port = w.savingsPort(person);
      const box = await port.createBox("Reserva", 1_000);
      if (!box.ok) throw new Error("refused");
      await port.invest(box.value.boxId, {
        amountCents: 10,
        occurredOn: todayIn(w.store),
        idempotencyKey: crypto.randomUUID(),
      });
    }
    w.store.balanceDirtyLog = [];
    return w;
  }

  it("deletes her movements and boxes, only hers, and marks no balance", async () => {
    const w = await withSavings();
    await onAccountDeletedSavings(createEvent("AccountDeleted", { personId: ANA }), {
      savings: inMemorySavings(w.store, ANA, { accountDeleting: () => true }),
    });
    expect(w.store.savingsBoxes.map((b) => b.personId)).toEqual([CAIO]);
    expect(w.store.savingsMovements.map((m) => m.personId)).toEqual([CAIO]);
    expect(w.store.balanceDirtyLog).toEqual([]);
  });

  it("outside an account deletion it is refused (42501) and nothing goes", async () => {
    const w = await withSavings();
    await expect(
      onAccountDeletedSavings(createEvent("AccountDeleted", { personId: ANA }), {
        savings: inMemorySavings(w.store, ANA),
      }),
    ).rejects.toMatchObject({ code: "42501" });
    expect(w.store.savingsBoxes).toHaveLength(2);
  });

  it("an event of another person is a defect: nothing is deleted", async () => {
    const w = await withSavings();
    await expect(
      onAccountDeletedSavings(createEvent("AccountDeleted", { personId: CAIO }), {
        savings: inMemorySavings(w.store, ANA, { accountDeleting: () => true }),
      }),
    ).rejects.toBeInstanceOf(SavingsOfAnotherPersonError);
    expect(w.store.savingsBoxes).toHaveLength(2);
  });

  it("the doubles raise the refusals translated, as the database path does", async () => {
    const w = await createBalanceWorld();
    const repository = inMemorySavings(w.store, ANA);
    await expect(repository.deleteMovement(crypto.randomUUID())).rejects.toBeInstanceOf(
      SavingsRefusedError,
    );
  });
});
