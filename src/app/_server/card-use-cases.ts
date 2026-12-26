// Composition of the Cards use cases for the screens (server only), intent 261206 U5. Every call
// opens the person's transaction (path 1) and runs CardsPortV1 over that `tx` (servicesFor), so
// each action writes everything or nothing. R10 (/cartoes), R11 (the share dialog), R12 (the
// invoice) and the answers of the invitations in Pendências read and write only through here.
import type {
  CardInviteV1,
  CardV1,
  EligibleGuestV1,
  InvoiceRecordOutcomeV1,
  InvoiceV1,
} from "@/cards/contracts/cards-port.v1";
import { InvoiceSumMismatchError } from "@/cards/infrastructure/invoice-repository";
import { writeLog } from "@/platform/log/logger";
import { correlationIdFrom, observe, UnexpectedError } from "@/platform/log/observe";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok } from "@/shared-kernel/result";
import { servicesFor, type Services } from "./use-cases";

function run<T>(session: PersonSession, work: (services: Services) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx: PersonTx) => work(servicesFor(tx, session.personId)));
}

/** R10 (F1 to F3): the cards and the invitations received, in one transaction. */
export interface CardsScreenData {
  cards: CardV1[];
  invites: CardInviteV1[];
}

export function loadCardsFor(session: PersonSession): Promise<Result<CardsScreenData>> {
  return run(session, async (services) => {
    const cards = await services.cards.listMyCards();
    if (!cards.ok) return cards;
    const invites = await services.cards.listMyCardInvites();
    if (!invites.ok) return invites;
    return ok({ cards: cards.value, invites: invites.value });
  });
}

/** The dashboard block "Cartões" (NFR1.48, NFR3.42): one read. */
export function loadCardListFor(session: PersonSession): Promise<Result<CardV1[]>> {
  return run(session, (services) => services.cards.listMyCards());
}

export function createCardFor(
  session: PersonSession,
  input: { name: string; closingDay: number },
): Promise<Result<CardV1>> {
  return run(session, (services) => services.cards.createCard(input));
}

export function updateCardFor(
  session: PersonSession,
  input: { cardId: string; name: string; closingDay: number },
): Promise<Result<CardV1>> {
  return run(session, (services) =>
    services.cards.updateCard(input.cardId, { name: input.name, closingDay: input.closingDay }),
  );
}

export function archiveCardFor(
  session: PersonSession,
  input: { cardId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.archiveCard(input.cardId));
}

export function restoreCardFor(
  session: PersonSession,
  input: { cardId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.restoreCard(input.cardId));
}

/** R11: who the owner may invite. */
export function loadEligibleGuestsFor(
  session: PersonSession,
  input: { cardId: string },
): Promise<Result<EligibleGuestV1[]>> {
  return run(session, (services) => services.cards.listEligibleGuests(input.cardId));
}

export function inviteToCardFor(
  session: PersonSession,
  input: { cardId: string; guestPersonId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.inviteToCard(input.cardId, input.guestPersonId));
}

export function answerCardInviteFor(
  session: PersonSession,
  input: { cardId: string; answer: "accept" | "refuse" },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.answerCardInvite(input.cardId, input.answer));
}

export function cancelCardInviteFor(
  session: PersonSession,
  input: { cardId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.cancelInvite(input.cardId));
}

/**
 * BR2.5, BR2.6: the owner stops sharing or the guest leaves; the answer says which, for the line
 * of card_share.end (NFR7.23). The role is read in the same transaction, before the end.
 */
export function endCardShareFor(
  session: PersonSession,
  input: { cardId: string },
): Promise<Result<{ endReason: "owner-stopped" | "guest-left" }>> {
  return run(session, async (services) => {
    const cards = await services.cards.listMyCards();
    if (!cards.ok) return cards;
    const role = cards.value.find((card) => card.cardId === input.cardId)?.role;
    const ended = await services.cards.endCardShare(input.cardId);
    if (!ended.ok) return ended;
    return ok({ endReason: role === "guest" ? "guest-left" : "owner-stopped" });
  });
}

/**
 * R12 (F10): the invoice of the month, logged as invoice.read with the card and the month
 * (NFR7.23). An invoice that does not add up (NFR3.34) becomes one error line
 * invoice.sum_mismatch with the card and the month, never a value, and an UnexpectedError with
 * the request's correlation id, as balance.sum_mismatch in U4.
 */
export function loadInvoiceFor(
  session: PersonSession,
  input: { cardId: string; month: string },
  options: { correlationId?: string } = {},
): Promise<Result<InvoiceV1>> {
  const correlationId = correlationIdFrom(options.correlationId);
  return observe(
    "invoice.read",
    correlationId,
    async () => {
      try {
        return await run(session, (services) =>
          services.cards.getInvoice(input.cardId, input.month),
        );
      } catch (error) {
        if (!(error instanceof InvoiceSumMismatchError)) throw error;
        writeLog({
          level: "error",
          correlationId,
          route: "invoice.sum_mismatch",
          outcome: "unexpected",
          errorType: error.name,
          durationMs: 0,
          cardId: input.cardId,
          month: input.month,
        });
        throw new UnexpectedError(correlationId, { cause: error });
      }
    },
    (result: Result<InvoiceV1>) => (result.ok ? "ok" : result.error.code),
    { fields: { cardId: input.cardId, month: input.month } },
  );
}

export function recordInvoicePaymentFor(
  session: PersonSession,
  input: {
    cardId: string;
    month: string;
    amountCents: number;
    paidOn: string;
    idempotencyKey: string;
  },
): Promise<Result<InvoiceRecordOutcomeV1>> {
  return run(session, (services) =>
    services.cards.recordPayment(input.cardId, input.month, {
      amountCents: input.amountCents,
      paidOn: input.paidOn,
      idempotencyKey: input.idempotencyKey,
    }),
  );
}

export function deleteInvoicePaymentFor(
  session: PersonSession,
  input: { paymentId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.deletePayment(input.paymentId));
}

export function recordInvoiceTransferFor(
  session: PersonSession,
  input: {
    cardId: string;
    month: string;
    amountCents: number;
    transferredOn: string;
    idempotencyKey: string;
  },
): Promise<Result<InvoiceRecordOutcomeV1>> {
  return run(session, (services) =>
    services.cards.recordTransfer(input.cardId, input.month, {
      amountCents: input.amountCents,
      transferredOn: input.transferredOn,
      idempotencyKey: input.idempotencyKey,
    }),
  );
}

export function deleteInvoiceTransferFor(
  session: PersonSession,
  input: { transferId: string },
): Promise<Result<void>> {
  return run(session, (services) => services.cards.deleteTransfer(input.transferId));
}
