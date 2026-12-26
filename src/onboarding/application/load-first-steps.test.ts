import { describe, expect, it, vi } from "vitest";
import { createAccountPort } from "@/account/application/account-port";
import { stepsOf } from "@/onboarding/domain/first-steps";
import { notFound } from "@/shared-kernel/result";
import { balancePortsOver, createBalanceWorld } from "@/testing/balance-harness";
import { ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { type InMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { type FirstStepsDeps, loadFirstSteps, loadGuidedStepsOpen } from "./load-first-steps";

// Intent 261220 (FR1.1, FR5.1 to FR5.5): the facts read through the real ports over the in-memory
// doubles.

const NOW = "2026-12-20T15:00:00.000Z";

function depsOver(store: InMemoryStore, personId: string): FirstStepsDeps {
  const { organizers, ledger, income, incomeSplit } = balancePortsOver(store, personId);
  const { profiles } = inMemoryRepositories(store, personId);
  return {
    account: createAccountPort({ personId, profiles }),
    organizers,
    ledger,
    income,
    incomeSplit,
    now: store.now,
  };
}

async function inviteTo(store: InMemoryStore, organizerId: string, email: string, daysAgo: number) {
  const inviter = store.memberships.find((m) => m.organizerId === organizerId)!;
  const sentAt = new Date(new Date(NOW).getTime() - daysAgo * 86_400_000);
  await inMemoryRepositories(store, inviter.personId!).invitations.insert({
    invitationId: crypto.randomUUID(),
    organizerId,
    invitedEmail: email,
    invitedByMembershipId: inviter.id,
    tokenHash: email,
    sentAt,
    expiresAt: new Date(sentAt.getTime() + 7 * 86_400_000),
  });
}

describe("loadFirstSteps", () => {
  it("a new person has only the Pessoal: nothing done", async () => {
    const { store } = await createLedgerWorld(NOW);
    expect(await loadFirstSteps(depsOver(store, BETO))).toEqual({
      ok: true,
      value: {
        usageMode: null,
        leftGuidedSteps: false,
        dismissed: false,
        hasIncome: false,
        hasExpense: false,
        organizers: [],
      },
    });
  });

  it("alone in a shared organizer: the newest valid invitation, never an expired one", async () => {
    const w = await createBalanceWorld(NOW);
    await inviteTo(w.store, w.solo, "vencido@exemplo.com", 8);
    const deps = depsOver(w.store, BETO);
    const alone = await loadFirstSteps(deps);
    expect(alone).toMatchObject({
      ok: true,
      value: { organizers: [{ name: "Solo", mine: true, otherMembers: [], invitation: null }] },
    });
    await inviteTo(w.store, w.solo, "antes@exemplo.com", 2);
    await inviteTo(w.store, w.solo, "depois@exemplo.com", 1);
    expect(await loadFirstSteps(deps)).toMatchObject({
      ok: true,
      value: {
        organizers: [
          { invitation: { email: "depois@exemplo.com", expiresAt: "2026-12-26T15:00:00.000Z" } },
        ],
      },
    });
  });

  it("with the second person in: who it is, and whether the Divisão waits for her income", async () => {
    const w = await createBalanceWorld(NOW);
    const deps = depsOver(w.store, CAIO);
    const before = await loadFirstSteps(deps);
    expect(before).toMatchObject({
      ok: true,
      value: {
        hasIncome: false,
        organizers: [
          {
            name: "Casa",
            mine: false,
            otherMembers: ["Ana"],
            invitation: null,
            awaitsMyIncome: true,
          },
        ],
      },
    });
    w.addSource(CAIO, { startMonth: "2026-12", amountCents: 300_000 });
    const informed = await loadFirstSteps(deps);
    expect(informed.ok && stepsOf(informed.value)).toEqual([
      { id: "income", state: "done" },
      { id: "consent", state: "todo" },
    ]);
    await w.consent(CAIO);
    const released = await loadFirstSteps(deps);
    // What still misses is Ana's part, which is not Caio's step.
    expect(released.ok && stepsOf(released.value)).toEqual([
      { id: "income", state: "done" },
      { id: "consent", state: "done" },
    ]);
  });

  it("finds an expense in any of her organizers, and what is stored in the account", async () => {
    const w = await createBalanceWorld(NOW);
    await w.expense(ANA, w.pessoal, { amountCents: 1_000, occurredOn: "2026-11-02" });
    const deps = depsOver(w.store, ANA);
    const { account } = w.depsFor(ANA);
    await account.setUsageMode("solo");
    await account.dismissFirstSteps();
    await account.deferWelcome();
    expect(await loadFirstSteps(deps)).toMatchObject({
      ok: true,
      value: { usageMode: "solo", dismissed: true, leftGuidedSteps: true, hasExpense: true },
    });
  });

  it("passes on what a port refuses", async () => {
    const { store } = await createLedgerWorld(NOW);
    const deps = depsOver(store, BETO);
    const refused = async () => notFound("person.not_found");
    for (const broken of [
      { ...deps, account: { ...deps.account, getFirstStepsState: refused } },
      { ...deps, ledger: { getTransactionMonthRange: refused } },
      { ...deps, income: { listMySources: refused } },
    ]) {
      expect(await loadFirstSteps(broken)).toMatchObject({ ok: false });
      expect(await loadGuidedStepsOpen(broken)).toMatchObject({ ok: false });
    }
  });
});

describe("loadGuidedStepsOpen (FR1.1, FR5.5)", () => {
  it("opens for a new person", async () => {
    const { store } = await createLedgerWorld(NOW);
    expect(await loadGuidedStepsOpen(depsOver(store, BETO))).toEqual({ ok: true, value: true });
  });

  it("stays closed, and reads little, for who left them or already has an income", async () => {
    const w = await createBalanceWorld(NOW);
    w.addSource(BETO, { startMonth: "2026-12", amountCents: 300_000 });
    await w.depsFor(CAIO).account.deferWelcome();
    for (const personId of [BETO, CAIO]) {
      const deps = depsOver(w.store, personId);
      const getTransactionMonthRange = vi.fn(deps.ledger.getTransactionMonthRange);
      expect(await loadGuidedStepsOpen({ ...deps, ledger: { getTransactionMonthRange } })).toEqual({
        ok: true,
        value: false,
      });
      expect(getTransactionMonthRange).not.toHaveBeenCalled();
    }
    // An older account in a shared organizer, without an income: the card, not the steps.
    expect(await loadGuidedStepsOpen(depsOver(w.store, ANA))).toEqual({ ok: true, value: false });
  });
});
