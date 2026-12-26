import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, BETO, createLedgerWorld } from "@/testing/ledger-harness";
import { createAccountPort } from "./account-port";

describe("AccountPortV1, the person (U1; the cards moved to CardsPortV1 in intent 261206 U5)", () => {
  it("answers the caller's own person", async () => {
    const w = await createLedgerWorld();
    const account = createAccountPort({
      personId: ANA,
      profiles: inMemoryRepositories(w.store, ANA).profiles,
    });
    expect(await account.getCurrentPerson()).toMatchObject({ ok: true, value: { personId: ANA } });
    expect(Object.keys(account).sort()).toEqual([
      "deferWelcome",
      "dismissFirstSteps",
      "getCurrentPerson",
      "getFirstStepsState",
      "getWelcomeState",
      "setUsageMode",
    ]);
  });
});

describe("AccountPortV1, the welcome of intent 261206 U4 (BR2.1, BR2.3)", () => {
  it("reads no mark, then the first moment of 'Fazer depois', which a second touch keeps", async () => {
    const w = await createLedgerWorld("2026-11-20T15:00:00.000Z");
    const account = w.depsFor(ANA).account;
    expect(await account.getWelcomeState()).toEqual({ ok: true, value: { deferredAt: null } });
    expect(await account.deferWelcome()).toEqual({ ok: true, value: undefined });
    w.setNow("2026-11-21T09:00:00.000Z");
    expect(await account.deferWelcome()).toEqual({ ok: true, value: undefined });
    expect(await account.getWelcomeState()).toEqual({
      ok: true,
      value: { deferredAt: "2026-11-20T15:00:00.000Z" },
    });
    // Beto's welcome is his own.
    expect(await w.depsFor(BETO).account.getWelcomeState()).toEqual({
      ok: true,
      value: { deferredAt: null },
    });
  });

  it("answers NOT_FOUND for a person without a profile", async () => {
    const w = await createLedgerWorld();
    const account = createAccountPort({
      personId: randomUUID(),
      profiles: inMemoryRepositories(w.store, ANA).profiles,
    });
    expect(await account.getWelcomeState()).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", reason: "person.not_found" },
    });
  });

  it("does not translate a failure of the database on 'Fazer depois'", async () => {
    const w = await createLedgerWorld();
    const failure = new Error("connection lost");
    const account = createAccountPort({
      personId: ANA,
      profiles: {
        ...inMemoryRepositories(w.store, ANA).profiles,
        deferMyWelcome: async () => {
          throw failure;
        },
      },
    });
    await expect(account.deferWelcome()).rejects.toBe(failure);
  });
});

describe("AccountPortV1, the first steps of intent 261220 (FR1.2, FR5.4, FR5.6)", () => {
  it("writes the choice, reads it back and lets her change it, only for herself", async () => {
    const w = await createLedgerWorld();
    const account = w.depsFor(ANA).account;
    const none = { ok: true, value: { usageMode: null, dismissedAt: null } };
    expect(await account.getFirstStepsState()).toEqual(none);
    expect(await account.setUsageMode("solo")).toEqual({ ok: true, value: undefined });
    expect(await account.setUsageMode("shared")).toEqual({ ok: true, value: undefined });
    expect(await account.getFirstStepsState()).toEqual({
      ok: true,
      value: { usageMode: "shared", dismissedAt: null },
    });
    expect(await w.depsFor(BETO).account.getFirstStepsState()).toEqual(none);
  });

  it("keeps the first moment of the dismissal", async () => {
    const w = await createLedgerWorld("2026-12-20T15:00:00.000Z");
    const account = w.depsFor(ANA).account;
    await account.dismissFirstSteps();
    w.setNow("2026-12-21T09:00:00.000Z");
    await account.dismissFirstSteps();
    expect(await account.getFirstStepsState()).toEqual({
      ok: true,
      value: { usageMode: null, dismissedAt: "2026-12-20T15:00:00.000Z" },
    });
  });

  it("answers NOT_FOUND for a person without a profile", async () => {
    const w = await createLedgerWorld();
    const account = createAccountPort({
      personId: randomUUID(),
      profiles: inMemoryRepositories(w.store, ANA).profiles,
    });
    expect(await account.getFirstStepsState()).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", reason: "person.not_found" },
    });
  });
});
