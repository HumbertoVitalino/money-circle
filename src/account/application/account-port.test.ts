import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { addCard, ANA, BETO, createLedgerWorld } from "@/testing/ledger-harness";
import { createAccountPort } from "./account-port";

describe("AccountPortV1, cards of U4 (BR16.2, BR16.3)", () => {
  it("lists only the caller's active cards", async () => {
    const w = await createLedgerWorld();
    const nubank = await addCard(w, ANA, { name: "Nubank", closingDay: 5 });
    const inter = await addCard(w, ANA, { name: "Inter", closingDay: 20 });
    await addCard(w, BETO, { name: "Do Beto" });
    await inMemoryRepositories(w.store, ANA).cards.archive(inter, new Date());
    expect(await w.depsFor(ANA).account.listMyCards()).toEqual({
      ok: true,
      value: [{ cardId: nubank, name: "Nubank", closingDay: 5 }],
    });
  });

  it("gives the closing day of her own active card only", async () => {
    const w = await createLedgerWorld();
    const mine = await addCard(w, ANA, { closingDay: 31 });
    const archived = await addCard(w, ANA, { closingDay: 10 });
    const betos = await addCard(w, BETO, { closingDay: 7 });
    await inMemoryRepositories(w.store, ANA).cards.archive(archived, new Date());
    const account = w.depsFor(ANA).account;
    expect(await account.getCardClosingDay(mine)).toEqual({ ok: true, value: { closingDay: 31 } });
    for (const cardId of [archived, betos, randomUUID(), "x"]) {
      expect(await account.getCardClosingDay(cardId)).toMatchObject({
        error: { code: "NOT_FOUND", reason: "card.not_found" },
      });
    }
  });

  it("still answers the person, and no card without a card repository", async () => {
    const w = await createLedgerWorld();
    const account = createAccountPort({
      personId: ANA,
      profiles: inMemoryRepositories(w.store, ANA).profiles,
    });
    expect(await account.getCurrentPerson()).toMatchObject({ ok: true, value: { personId: ANA } });
    expect(await account.listMyCards()).toEqual({ ok: true, value: [] });
    expect(await account.getCardClosingDay(randomUUID())).toMatchObject({ ok: false });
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
