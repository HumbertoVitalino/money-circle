import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { inMemoryRepositories } from "@/testing/in-memory";
import {
  addCard,
  ANA,
  BETO,
  CAIO,
  createLedgerWorld,
  type LedgerWorld,
  shareCard,
} from "@/testing/ledger-harness";
import { CardsOfAnotherPersonError, onAccountDeleted } from "./on-account-deleted";
import { onMembershipEnded } from "./on-membership-ended";

// Intent 261206, U5: CardsPortV1 over the in-memory doubles (NFR8.11), each use case with its
// happy path and its refusals (NFR7.25). The clock is 2026-11-20 in São Paulo.

const notFound = { ok: false, error: { code: "NOT_FOUND", reason: "card.not_found" } };

async function purchase(
  w: LedgerWorld,
  personId: string,
  input: { organizerId: string; amountCents: number; occurredOn: string; cardId: string | null },
  ownership?: unknown,
) {
  const category = w.store.categories.find(
    (c) => c.organizerId === input.organizerId && c.kind === "expense",
  )!.categoryId;
  const recorded = await recordTransaction(
    {
      organizerId: input.organizerId,
      amountCents: input.amountCents,
      categoryId: category,
      idempotencyKey: randomUUID(),
      occurredOn: input.occurredOn,
      cardId: input.cardId,
      ...(ownership !== undefined ? { ownership } : {}),
    },
    w.depsFor(personId).deps,
  );
  if (!recorded.ok) throw new Error(`setup: ${recorded.error.reason}`);
  return recorded.value;
}

describe("the cards of the person (F1 to F3, BR1.1 to BR1.5)", () => {
  it("creates, lists in one read, changes, archives and restores her card", async () => {
    const w = await createLedgerWorld();
    const cards = w.depsFor(ANA).cards;
    const created = await cards.createCard({ name: "  Nubank ", closingDay: 5 });
    expect(created).toMatchObject({
      ok: true,
      value: {
        name: "Nubank",
        closingDay: 5,
        role: "owner",
        share: null,
        archived: false,
        currentInvoice: { invoiceMonth: "2026-11", totalCents: 0, status: "open" },
      },
    });
    if (!created.ok) return;
    const cardId = created.value.cardId;

    expect(await cards.updateCard(cardId, { name: "Roxinho", closingDay: 31 })).toMatchObject({
      ok: true,
      value: { name: "Roxinho", closingDay: 31 },
    });
    expect(await cards.archiveCard(cardId)).toEqual({ ok: true, value: undefined });
    expect(await cards.getClosingDay(cardId)).toEqual(notFound);
    expect(await cards.restoreCard(cardId)).toEqual({ ok: true, value: undefined });
    expect(await cards.getClosingDay(cardId)).toEqual({ ok: true, value: { closingDay: 31 } });
  });

  it("reads the list with one call of the repository (NFR1.48)", async () => {
    const w = await createLedgerWorld();
    await addCard(w, ANA, { name: "Nubank" });
    await addCard(w, ANA, { name: "Inter" });
    const deps = w.depsFor(ANA);
    const myCards = vi.spyOn(deps.repos.cards, "myCards");
    const { createCardsPort } = await import("./cards-port");
    const port = createCardsPort({
      personId: ANA,
      cards: deps.repos.cards,
      shares: deps.repos.cardShares,
      invoices: deps.repos.invoices,
      records: deps.repos.invoiceRecords,
    });
    const listed = await port.listMyCards();
    expect(listed.ok && listed.value.map((c) => c.name)).toEqual(["Inter", "Nubank"]);
    expect(myCards).toHaveBeenCalledTimes(1);
  });

  it("refuses an invalid name or closing day, and another person's card", async () => {
    const w = await createLedgerWorld();
    const cards = w.depsFor(ANA).cards;
    expect(await cards.createCard({ name: "  ", closingDay: 5 })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(await cards.createCard({ name: "Nubank", closingDay: 32 })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    const anas = await addCard(w, ANA);
    const beto = w.depsFor(BETO).cards;
    expect(await beto.updateCard(anas, { name: "Meu", closingDay: 5 })).toEqual(notFound);
    expect(await beto.archiveCard(anas)).toEqual(notFound);
    expect(await beto.restoreCard("x")).toEqual(notFound);
    expect(await beto.getClosingDay(anas)).toEqual(notFound);
    expect(await beto.canUseCard(anas)).toEqual({ ok: true, value: false });
    expect(await beto.canUseCard("x")).toEqual({ ok: true, value: false });
  });
});

describe("the share of a card (F4 to F6, BR2.1 to BR2.6)", () => {
  it("invites a member of a shared organizer, who accepts in Pendências and uses the card", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA, { name: "Nubank", closingDay: 5 });
    const ana = w.depsFor(ANA).cards;
    const caio = w.depsFor(CAIO).cards;
    expect(await ana.listEligibleGuests(cardId)).toEqual({
      ok: true,
      value: [{ personId: CAIO, displayName: "Caio", organizerName: "Casa" }],
    });
    expect(await ana.inviteToCard(cardId, CAIO)).toEqual({ ok: true, value: undefined });
    expect(await caio.listMyCardInvites()).toEqual({
      ok: true,
      value: [{ cardId, cardName: "Nubank", ownerLabel: "Ana" }],
    });
    expect(await caio.canUseCard(cardId)).toEqual({ ok: true, value: false });
    expect(await caio.answerCardInvite(cardId, "accept")).toEqual({ ok: true, value: undefined });
    expect(await caio.canUseCard(cardId)).toEqual({ ok: true, value: true });
    const seen = await caio.listMyCards();
    expect(seen.ok && seen.value).toEqual([
      expect.objectContaining({
        cardId,
        role: "guest",
        share: { status: "active", otherPersonLabel: "Ana" },
      }),
    ]);
    const owner = await ana.listMyCards();
    expect(owner.ok && owner.value[0]?.share).toEqual({
      status: "active",
      otherPersonLabel: "Caio",
    });
  });

  it("refuses who is not eligible, a second open share and an answer already given", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA);
    const ana = w.depsFor(ANA).cards;
    expect(await ana.inviteToCard(cardId, BETO)).toEqual(notFound);
    expect(await w.depsFor(BETO).cards.inviteToCard(cardId, CAIO)).toEqual(notFound);
    await ana.inviteToCard(cardId, CAIO);
    expect(await ana.inviteToCard(cardId, CAIO)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    const caio = w.depsFor(CAIO).cards;
    expect(await caio.answerCardInvite(cardId, "maybe" as "accept")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    await caio.answerCardInvite(cardId, "refuse");
    expect(await caio.answerCardInvite(cardId, "accept")).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    expect(await w.depsFor(BETO).cards.answerCardInvite(cardId, "accept")).toEqual(notFound);
  });

  it("cancels an invitation still waiting, and not one accepted meanwhile", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA);
    const ana = w.depsFor(ANA).cards;
    await ana.inviteToCard(cardId, CAIO);
    expect(await ana.cancelInvite(cardId)).toEqual({ ok: true, value: undefined });
    expect(await w.depsFor(CAIO).cards.listMyCardInvites()).toEqual({ ok: true, value: [] });
    expect(await ana.cancelInvite(cardId)).toEqual(notFound);
    await shareCard(w, ANA, cardId, CAIO);
    expect(await ana.cancelInvite(cardId)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
  });

  it("ends the share by the guest who leaves, and then she no longer reads the card", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA);
    await shareCard(w, ANA, cardId, CAIO);
    const caio = w.depsFor(CAIO).cards;
    expect(await caio.endCardShare(cardId)).toEqual({ ok: true, value: undefined });
    expect(w.store.cardShares[0]).toMatchObject({ status: "ended", endReason: "guest-left" });
    expect(await caio.listMyCards()).toEqual({ ok: true, value: [] });
    expect(await caio.getInvoice(cardId, "2026-11")).toEqual(notFound);
    expect(await caio.endCardShare(cardId)).toEqual(notFound);
  });

  it("ends it on its own when the two no longer share an organizer (BR2.6)", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA);
    await shareCard(w, ANA, cardId, CAIO);
    const caioMembership = w.membershipOf(w.casa, CAIO);
    const repos = inMemoryRepositories(w.store, CAIO);
    await repos.memberships.end(caioMembership, "left");
    const event = createEvent("MembershipEnded", {
      organizerId: w.casa,
      membershipId: caioMembership,
      reason: "left",
    });
    expect(await onMembershipEnded(event, { cards: repos.cards })).toBe(1);
    expect(w.store.cardShares[0]).toMatchObject({
      status: "ended",
      endReason: "no-shared-organizer",
    });
    // A membership still active is refused.
    await expect(repos.cards.onMembershipEnded(w.membershipOf(w.casa, ANA))).rejects.toMatchObject({
      code: "42501",
    });
  });

  it("deletes the person's cards on account deletion, only with the mark (BR8.2)", async () => {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA);
    await shareCard(w, ANA, cardId, CAIO);
    await purchase(w, ANA, {
      organizerId: w.casa,
      amountCents: 5_000,
      occurredOn: "2026-11-10",
      cardId,
    });
    const repos = inMemoryRepositories(w.store, ANA);
    const event = createEvent("AccountDeleted", { personId: ANA });
    await expect(onAccountDeleted(event, { cards: repos.cards })).rejects.toMatchObject({
      code: "42501",
    });
    await repos.organizers.markAccountDeletion();
    expect(await onAccountDeleted(event, { cards: repos.cards })).toBe(1);
    expect(w.store.cards).toEqual([]);
    expect(w.store.cardShares).toEqual([]);
    // BR3.6: the purchase keeps its invoice month without the card.
    expect(w.store.transactions[0]).toMatchObject({ cardId: null, invoiceMonth: "2026-12" });
    await expect(
      onAccountDeleted(createEvent("AccountDeleted", { personId: BETO }), { cards: repos.cards }),
    ).rejects.toBeInstanceOf(CardsOfAnotherPersonError);
  });
});

describe("the invoice (F10 to F12, BR4.1 to BR6.6)", () => {
  async function sharedWorld() {
    const w = await createLedgerWorld();
    const cardId = await addCard(w, ANA, { name: "Nubank", closingDay: 5 });
    await shareCard(w, ANA, cardId, CAIO);
    // Ana's Pessoal (only Ana sees it), Casa split (both) and one of Caio's own in Casa.
    await purchase(w, ANA, {
      organizerId: w.pessoal,
      amountCents: 7_000,
      occurredOn: "2026-11-10",
      cardId,
    });
    await purchase(w, ANA, {
      organizerId: w.casa,
      amountCents: 10_000,
      occurredOn: "2026-11-12",
      cardId,
    });
    await purchase(
      w,
      CAIO,
      { organizerId: w.casa, amountCents: 3_000, occurredOn: "2026-11-15", cardId },
      { ownership: "author" },
    );
    return { w, cardId };
  }

  it("shows the owner every purchase and the guest only hers, with the rest summed (BR4.2, BR4.3)", async () => {
    const { w, cardId } = await sharedWorld();
    const owner = await w.depsFor(ANA).cards.getInvoice(cardId, "2026-12");
    expect(owner).toMatchObject({
      ok: true,
      value: { role: "owner", totalCents: 20_000, notVisibleSumCents: 0, status: "open" },
    });
    expect(owner.ok && owner.value.visibleItems).toHaveLength(3);
    const guest = await w.depsFor(CAIO).cards.getInvoice(cardId, "2026-12");
    expect(guest).toMatchObject({
      ok: true,
      value: { role: "guest", totalCents: 20_000, notVisibleSumCents: 7_000 },
    });
    expect(guest.ok && guest.value.visibleItems.map((i) => i.amountCents)).toEqual([3_000, 10_000]);
    expect(JSON.stringify(guest)).not.toContain(w.pessoal);
  });

  it("gives the guest her own purchases whole and waits for the Divisão of a split one (BR6.1, BR6.2)", async () => {
    const { w, cardId } = await sharedWorld();
    const guest = await w.depsFor(CAIO).cards.getInvoice(cardId, "2026-12");
    expect(guest).toMatchObject({
      ok: true,
      value: {
        guestShareCents: 3_000,
        guestSharePartial: true,
        waitingOrganizers: [{ organizerId: w.casa, name: "Casa" }],
      },
    });
  });

  it("refuses a malformed month, a card she does not read and an id that is not one", async () => {
    const { w, cardId } = await sharedWorld();
    expect(await w.depsFor(ANA).cards.getInvoice(cardId, "2026-13")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(await w.depsFor(BETO).cards.getInvoice(cardId, "2026-12")).toEqual(notFound);
    expect(await w.depsFor(ANA).cards.getInvoice("x", "2026-12")).toEqual(notFound);
  });

  it("records the owner's payment once per key, with the amount over the total (BR5.1, BR5.2)", async () => {
    const { w, cardId } = await sharedWorld();
    const ana = w.depsFor(ANA).cards;
    const key = randomUUID();
    const input = { amountCents: 25_000, paidOn: "2026-11-20", idempotencyKey: key };
    const first = await ana.recordPayment(cardId, "2026-12", input);
    expect(first).toMatchObject({ ok: true, value: { replayed: false, overCents: 5_000 } });
    const again = await ana.recordPayment(cardId, "2026-12", input);
    expect(again).toMatchObject({ ok: true, value: { replayed: true } });
    expect(first.ok && again.ok && again.value.recordId).toBe(first.ok && first.value.recordId);
    expect(await ana.recordPayment(cardId, "2026-12", { ...input, amountCents: 1 })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "idempotency.mismatch" },
    });
    expect(
      await ana.recordPayment(cardId, "2026-12", {
        ...input,
        paidOn: "2026-11-21",
        idempotencyKey: randomUUID(),
      }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION", reason: "date.future" } });
    expect(await ana.recordPayment(cardId, "2026-12", { ...input, amountCents: 0 })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    // The guest never records a payment.
    expect(
      await w.depsFor(CAIO).cards.recordPayment(cardId, "2026-12", {
        ...input,
        idempotencyKey: randomUUID(),
      }),
    ).toEqual(notFound);
    const invoice = await ana.getInvoice(cardId, "2026-12");
    expect(invoice).toMatchObject({ ok: true, value: { paidCents: 25_000, status: "paid" } });
    if (!first.ok) return;
    expect(await w.depsFor(CAIO).cards.deletePayment(first.value.recordId)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await ana.deletePayment(first.value.recordId)).toEqual({ ok: true, value: undefined });
  });

  it("records the guest's transfer, seen by both, deleted only by who recorded it (BR6.3 to BR6.6)", async () => {
    const { w, cardId } = await sharedWorld();
    const caio = w.depsFor(CAIO).cards;
    const recorded = await caio.recordTransfer(cardId, "2026-12", {
      amountCents: 4_000,
      transferredOn: "2026-11-20",
      idempotencyKey: randomUUID(),
    });
    expect(recorded).toMatchObject({ ok: true, value: { replayed: false, overCents: 1_000 } });
    const owner = await w.depsFor(ANA).cards.getInvoice(cardId, "2026-12");
    expect(owner).toMatchObject({
      ok: true,
      value: {
        transferredCents: 4_000,
        transfers: [{ amountCents: 4_000, recordedByLabel: "Caio", mine: false, current: true }],
      },
    });
    if (!recorded.ok) return;
    expect(await w.depsFor(ANA).cards.deleteTransfer(recorded.value.recordId)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await caio.deleteTransfer(recorded.value.recordId)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(
      await w.depsFor(BETO).cards.recordTransfer(cardId, "2026-12", {
        amountCents: 1,
        transferredOn: "2026-11-20",
        idempotencyKey: randomUUID(),
      }),
    ).toEqual(notFound);
  });
});
