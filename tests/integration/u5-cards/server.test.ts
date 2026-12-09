import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRecordTransaction } from "@/app/(app)/app-handlers";
import {
  handleAnswerCardInvite,
  handleCancelCardInvite,
  handleDeleteInvoiceTransfer,
  handleEndCardShare,
  handleInviteToCard,
  handleLoadEligibleGuests,
  handleRecordInvoicePayment,
  handleRecordInvoiceTransfer,
  handleUpdateCard,
} from "@/app/(app)/cartoes/card-handlers";
import { loadCardsFor, loadInvoiceFor } from "@/app/_server/card-use-cases";
import { loadPendingBlock, loadPendingFor } from "@/app/_server/personal-balance-use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { arrangeCardWorld, todaySp, type CardWorld } from "../support/cards";
import type { SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";

// Intent 261206, U5 (F1 to F12; BR2.1 to BR6.6; NFR7.22, NFR7.23, NFR14.5): the Cards actions and
// reads of the screens against the local Supabase, through each person's real transaction. Another
// origin changes nothing; the invitation reaches the guest's Pendências and its block count; her
// answer, her purchase on the card, the owner's payment and her transfer go through the actions to
// the database; every line carries its code, the card id and its own fields, never a value, a name
// or a person.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

const identityOf = (member: SplitMember): Identity => ({
  personId: member.person.id,
  sessionId: member.person.sessionId,
  verifiedEmail: member.person.email,
  displayName: member.person.name,
});

const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: { origin, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity,
});

let lines: string[] = [];
let world: CardWorld;
let month: string;
let today: string;

beforeEach(async () => {
  lines = [];
  const write = process.stdout.write.bind(process.stdout);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk, ...rest) => {
    lines.push(String(chunk));
    return write(chunk, ...(rest as []));
  });
  // Closing on the 31st: a purchase of this month goes to this month's invoice.
  world = await arrangeCardWorld(appServer, admin, { closingDay: 31, cardName: "Nubank Casa" });
  month = await currentMonth(admin);
  today = await todaySp(admin);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await closeDatabase();
});

function logged(route: string): Record<string, unknown>[] {
  return lines
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((line) => line.route === route);
}

async function sharesOf(cardId: string) {
  return admin<{ status: string; end_reason: string | null }[]>`
    select status, end_reason from app.card_share where card_id = ${cardId} order by invited_at`;
}

async function invite(world: CardWorld) {
  return handleInviteToCard(
    { cardId: world.cardId, guestPersonId: world.ana.person.id },
    deps(identityOf(world.rafa)),
  );
}

describe("the invitation through the actions (F4, F5; BR2.1 to BR2.5)", () => {
  it("refuses another origin and a missing session with no effect (NFR14.5)", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect(
        await handleInviteToCard(
          { cardId: world.cardId, guestPersonId: world.ana.person.id },
          deps(identityOf(world.rafa), origin),
        ),
      ).toMatchObject({ ok: false, kind: "forbidden" });
    }
    expect(
      await handleInviteToCard(
        { cardId: world.cardId, guestPersonId: world.ana.person.id },
        deps(null),
      ),
    ).toMatchObject({ ok: false, kind: "unauthenticated" });
    expect(await sharesOf(world.cardId)).toEqual([]);
  });

  it("lists who shares an organizer, invites, shows it in her Pendências and lets her accept", async () => {
    const guests = await handleLoadEligibleGuests(
      { cardId: world.cardId },
      deps(identityOf(world.rafa)),
    );
    expect(guests.ok && guests.value.map((g) => g.personId).sort()).toEqual(
      [world.ana.person.id, world.caio.person.id].sort(),
    );
    expect(JSON.stringify(guests)).not.toContain("@");

    expect(await invite(world)).toEqual({ ok: true, value: undefined });
    expect(logged("card_share.invite")).toEqual([
      expect.objectContaining({ outcome: "ok", cardId: world.cardId }),
    ]);

    const pending = await loadPendingFor(identityOf(world.ana));
    expect(pending.ok && pending.value.cardInvites).toEqual([
      expect.objectContaining({ cardId: world.cardId, cardName: "Nubank Casa" }),
    ]);
    const block = await loadPendingBlock(identityOf(world.ana));
    expect(block.ok && block.value.cardInvites).toBe(1);
    // Caio was not invited: nothing in his Pendências.
    const caio = await loadPendingFor(identityOf(world.caio));
    expect(caio.ok && caio.value.cardInvites).toEqual([]);

    // A second invitation while one is open is CONFLICT (BR2.2).
    expect(
      await handleInviteToCard(
        { cardId: world.cardId, guestPersonId: world.caio.person.id },
        deps(identityOf(world.rafa)),
      ),
    ).toMatchObject({ ok: false, kind: "conflict", reason: "card.conflict" });

    expect(
      await handleAnswerCardInvite(
        { cardId: world.cardId, answer: "accept" },
        deps(identityOf(world.ana)),
      ),
    ).toEqual({ ok: true, value: undefined });
    expect(logged("card_share.answer").at(-1)).toMatchObject({
      outcome: "ok",
      cardId: world.cardId,
      accepted: true,
    });
    const after = await loadPendingFor(identityOf(world.ana));
    expect(after.ok && after.value.cardInvites).toEqual([]);

    const hers = await loadCardsFor(identityOf(world.ana));
    expect(hers.ok && hers.value.cards).toEqual([
      expect.objectContaining({
        cardId: world.cardId,
        role: "guest",
        share: expect.objectContaining({ status: "active" }),
      }),
    ]);
    const his = await loadCardsFor(identityOf(world.rafa));
    expect(his.ok && his.value.cards[0]).toMatchObject({
      role: "owner",
      share: { status: "active" },
    });
  });

  it("refuses a person outside the owner's organizers as not found, and lets the owner cancel", async () => {
    expect(
      await handleInviteToCard(
        { cardId: world.cardId, guestPersonId: randomUUID() },
        deps(identityOf(world.rafa)),
      ),
    ).toMatchObject({ ok: false, kind: "not_found", message: "Não encontrado." });
    // The guest cannot invite with a card that is not hers.
    expect(
      await handleInviteToCard(
        { cardId: world.cardId, guestPersonId: world.caio.person.id },
        deps(identityOf(world.ana)),
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });

    await invite(world);
    expect(
      await handleCancelCardInvite({ cardId: world.cardId }, deps(identityOf(world.rafa))),
    ).toEqual({ ok: true, value: undefined });
    expect(await sharesOf(world.cardId)).toEqual([{ status: "cancelled", end_reason: null }]);
    // Answering a cancelled invitation is CONFLICT or NOT_FOUND, never a share.
    const late = await handleAnswerCardInvite(
      { cardId: world.cardId, answer: "accept" },
      deps(identityOf(world.ana)),
    );
    expect(late.ok).toBe(false);
    expect(await sharesOf(world.cardId)).toEqual([{ status: "cancelled", end_reason: null }]);
  });
});

describe("the purchase, the invoice, the payment and the transfer (F7 to F12)", () => {
  beforeEach(async () => {
    await invite(world);
    await handleAnswerCardInvite(
      { cardId: world.cardId, answer: "accept" },
      deps(identityOf(world.ana)),
    );
  });

  it("records her purchase on the shared card and both read the invoice", async () => {
    const recorded = await handleRecordTransaction(
      {
        organizerId: world.casa.organizerId,
        amountCents: 30_000,
        categoryId: world.casa.categoryId,
        idempotencyKey: randomUUID(),
        occurredOn: `${month}-01`,
        cardId: world.cardId,
      },
      deps(identityOf(world.ana)),
    );
    expect(recorded.ok).toBe(true);
    const [row] = await admin<{ card_id: string; invoice_month: string }[]>`
      select card_id, invoice_month from app.transaction
      where organizer_id = ${world.casa.organizerId} and card_id is not null`;
    expect(row).toEqual({ card_id: world.cardId, invoice_month: month });

    const owner = await loadInvoiceFor(identityOf(world.rafa), { cardId: world.cardId, month });
    const guest = await loadInvoiceFor(identityOf(world.ana), { cardId: world.cardId, month });
    expect(owner.ok && owner.value).toMatchObject({
      role: "owner",
      totalCents: 30_000,
      canRecordPayment: true,
      status: "open",
    });
    expect(guest.ok && guest.value).toMatchObject({
      role: "guest",
      totalCents: 30_000,
      canRecordPayment: false,
    });
    expect(logged("invoice.read")).toEqual([
      expect.objectContaining({ outcome: "ok", cardId: world.cardId, month }),
      expect.objectContaining({ outcome: "ok", cardId: world.cardId, month }),
    ]);

    // Caio shares the Casa but not the card: the invoice is not found for him (BR4.1).
    const caio = await loadInvoiceFor(identityOf(world.caio), { cardId: world.cardId, month });
    expect(caio.ok ? null : caio.error.code).toBe("NOT_FOUND");
  });

  it("records the owner's payment once per key and refuses the guest's", async () => {
    const key = randomUUID();
    const input = {
      cardId: world.cardId,
      month,
      amount: "100,00",
      paidOn: today,
      idempotencyKey: key,
    };
    const first = await handleRecordInvoicePayment(input, deps(identityOf(world.rafa)));
    const again = await handleRecordInvoicePayment(input, deps(identityOf(world.rafa)));
    expect(first).toMatchObject({ ok: true, value: { replayed: false } });
    expect(again).toMatchObject({ ok: true, value: { replayed: true } });
    expect(first.ok && again.ok && again.value.recordId).toBe(first.ok && first.value.recordId);
    const [paid] = await admin<{ total: string; rows: number }[]>`
      select coalesce(sum(amount_cents), 0)::text as total, count(*)::int as rows
      from app.invoice_payment where card_id = ${world.cardId}`;
    expect(paid).toEqual({ total: "10000", rows: 1 });
    expect(logged("invoice_payment.record").map((l) => l.replayed)).toEqual([false, true]);
    expect(logged("invoice_payment.record")[0]).toMatchObject({ cardId: world.cardId, month });

    // The same key with another amount is refused (NFR3.37).
    expect(
      await handleRecordInvoicePayment(
        { ...input, amount: "200,00" },
        deps(identityOf(world.rafa)),
      ),
    ).toMatchObject({ ok: false, reason: "idempotency.mismatch" });
    // Only the owner pays (BR5.1).
    expect(
      await handleRecordInvoicePayment(
        { ...input, idempotencyKey: randomUUID() },
        deps(identityOf(world.ana)),
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });
    expect(lines.join("")).not.toContain("10000");
  });

  it("records and deletes her transfer, and she leaves the card", async () => {
    const recorded = await handleRecordInvoiceTransfer(
      {
        cardId: world.cardId,
        month,
        amount: "45,50",
        transferredOn: today,
        idempotencyKey: randomUUID(),
      },
      deps(identityOf(world.ana)),
    );
    expect(recorded).toMatchObject({ ok: true, value: { replayed: false } });
    const transferId = recorded.ok ? recorded.value.recordId : "";
    const [row] = await admin<{ amount: string; guest: string }[]>`
      select amount_cents::text as amount, guest_person_id as guest
      from app.invoice_transfer where id = ${transferId}`;
    expect(row).toEqual({ amount: "4550", guest: world.ana.person.id });

    // Only who recorded it deletes it.
    expect(
      await handleDeleteInvoiceTransfer(
        { cardId: world.cardId, transferId },
        deps(identityOf(world.rafa)),
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });
    expect(
      await handleDeleteInvoiceTransfer(
        { cardId: world.cardId, transferId },
        deps(identityOf(world.ana)),
      ),
    ).toEqual({ ok: true, value: undefined });

    expect(await handleEndCardShare({ cardId: world.cardId }, deps(identityOf(world.ana)))).toEqual(
      { ok: true, value: { endReason: "guest-left" } },
    );
    expect(logged("card_share.end").at(-1)).toMatchObject({
      outcome: "ok",
      cardId: world.cardId,
      endReason: "guest-left",
    });
    expect(await sharesOf(world.cardId)).toEqual([{ status: "ended", end_reason: "guest-left" }]);
    const hers = await loadCardsFor(identityOf(world.ana));
    expect(hers.ok && hers.value.cards).toEqual([]);
  });

  it("logs card.update with the card id and never its name", async () => {
    expect(
      await handleUpdateCard(
        { cardId: world.cardId, name: "Cartão Secreto", closingDay: 10 },
        deps(identityOf(world.rafa)),
      ),
    ).toMatchObject({ ok: true, value: { name: "Cartão Secreto", closingDay: 10 } });
    expect(logged("card.update")).toEqual([
      expect.objectContaining({ outcome: "ok", cardId: world.cardId }),
    ]);
    expect(lines.join("")).not.toContain("Cartão Secreto");
    // The guest does not change the owner's card.
    expect(
      await handleUpdateCard(
        { cardId: world.cardId, name: "Outro", closingDay: 3 },
        deps(identityOf(world.ana)),
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });
  });
});
