// Cards application, intent 261206 U5: CardsPortV1 (contract 6), bound to the caller's session.
// Each operation validates its input with the domain before the database, answers NOT_FOUND for
// a card, share or record the caller may not see (never FORBIDDEN, BR1.3) and turns the
// translated refusals of the repositories (NFR7.25) into the Result of contract 7. The invoice is
// one read of app.card_invoice plus the card from app.my_cards, built by the domain, which checks
// the invariant again (NFR3.34). The invoice that does not add up is not a Result: it goes up as
// InvoiceSumMismatchError, and the action records it as `invoice.sum_mismatch`.
import { randomUUID } from "node:crypto";
import type { CardsPortV1, CardV1, InvoiceRecordOutcomeV1 } from "@/cards/contracts/cards-port.v1";
import { validateCardName, validateClosingDay } from "@/cards/domain/card";
import { buildInvoice, InvoiceSumMismatch, MAX_RECORD_CENTS } from "@/cards/domain/invoice";
import type { CardRepository, MyCardRow } from "@/cards/infrastructure/card-repository";
import type { CardShareRepository } from "@/cards/infrastructure/card-share-repository";
import { CARD_NOT_FOUND, CardsRefusedError } from "@/cards/infrastructure/cards-errors";
import type { InvoiceRecordRepository } from "@/cards/infrastructure/invoice-record-repository";
import {
  type InvoiceRepository,
  InvoiceSumMismatchError,
} from "@/cards/infrastructure/invoice-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isCivilDate, isMonthRef } from "@/shared-kernel/month-ref";
import { isUuid, notFound, ok, validation } from "@/shared-kernel/result";

export interface CardsDeps {
  personId: string;
  cards: CardRepository;
  shares: CardShareRepository;
  invoices: InvoiceRepository;
  records: InvoiceRecordRepository;
  now?: () => Date;
  newId?: () => string;
}

const cardNotFound = () => notFound<never>(CARD_NOT_FOUND);

/** The refusals the repositories raise become the Result of contract 7 (NFR7.25). */
async function refusalsAsResult<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await work());
  } catch (error) {
    if (error instanceof CardsRefusedError) return { ok: false, error: error.error };
    throw error;
  }
}

export function toCardV1(row: MyCardRow): CardV1 {
  return {
    cardId: row.cardId,
    name: row.name,
    closingDay: row.closingDay,
    role: row.role,
    share:
      row.shareStatus === null
        ? null
        : { status: row.shareStatus, otherPersonLabel: row.partnerLabel ?? "" },
    archived: row.archived,
    currentInvoice: {
      invoiceMonth: row.invoiceMonth,
      totalCents: row.invoiceTotalCents,
      status: row.invoiceStatus,
    },
  };
}

/** BR5.1, BR6.3: 1 cent to R$ 99.999.999,99 (the database's check), integer cents. */
function validRecordAmount(amountCents: unknown): Result<number> {
  return typeof amountCents === "number" &&
    Number.isSafeInteger(amountCents) &&
    amountCents >= 1 &&
    amountCents <= MAX_RECORD_CENTS
    ? ok(amountCents)
    : validation("amountCents", "amount.invalid");
}

function validRecord(
  cardId: string,
  invoiceMonth: string,
  input: { amountCents: number; on: string; idempotencyKey: string },
  dateField: string,
): Result<{
  cardId: string;
  invoiceMonth: string;
  amountCents: number;
  on: string;
  idempotencyKey: string;
}> {
  if (!isUuid(cardId)) return cardNotFound();
  if (!isMonthRef(invoiceMonth)) return validation("month", "month.invalid");
  const amount = validRecordAmount(input.amountCents);
  if (!amount.ok) return amount;
  if (!isCivilDate(input.on)) return validation(dateField, "date.invalid");
  if (!isUuid(input.idempotencyKey)) return validation("idempotencyKey", "idempotency.invalid");
  return ok({
    cardId,
    invoiceMonth,
    amountCents: amount.value,
    on: input.on,
    idempotencyKey: input.idempotencyKey,
  });
}

function outcome(record: { recordId: string; replayed: boolean; overCents: number }) {
  const value: InvoiceRecordOutcomeV1 = {
    recordId: record.recordId,
    replayed: record.replayed,
    overCents: record.overCents,
  };
  return value;
}

export function createCardsPort(deps: CardsDeps): CardsPortV1 {
  async function cardOf(cardId: string): Promise<Result<CardV1>> {
    const row = (await deps.cards.myCards()).find((card) => card.cardId === cardId);
    return row ? ok(toCardV1(row)) : cardNotFound();
  }

  return {
    async getClosingDay(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      const closingDay = await deps.cards.closingDayOf(cardId);
      return closingDay === null ? cardNotFound() : ok({ closingDay });
    },

    async canUseCard(cardId) {
      if (!isUuid(cardId)) return ok(false);
      return ok((await deps.cards.closingDayOf(cardId)) !== null);
    },

    async listMyCards() {
      return ok((await deps.cards.myCards()).map(toCardV1));
    },

    async listMyCardInvites() {
      return ok(await deps.shares.myInvites());
    },

    async createCard(input) {
      const name = validateCardName(input.name);
      if (!name.ok) return name;
      const closingDay = validateClosingDay(input.closingDay);
      if (!closingDay.ok) return closingDay;
      const cardId = (deps.newId ?? randomUUID)();
      const created = await refusalsAsResult(() =>
        deps.cards.insert({
          cardId,
          personId: deps.personId,
          name: name.value,
          closingDay: closingDay.value,
        }),
      );
      if (!created.ok) return created;
      return cardOf(cardId);
    },

    async updateCard(cardId, input) {
      if (!isUuid(cardId)) return cardNotFound();
      const name = validateCardName(input.name);
      if (!name.ok) return name;
      const closingDay = validateClosingDay(input.closingDay);
      if (!closingDay.ok) return closingDay;
      // BR1.5: a new closing day applies only to new purchases (the stored ones keep theirs).
      const changed = await refusalsAsResult(() =>
        deps.cards.update(cardId, { name: name.value, closingDay: closingDay.value }),
      );
      if (!changed.ok) return changed;
      if (!changed.value) return cardNotFound();
      return cardOf(cardId);
    },

    async archiveCard(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      const card = await deps.cards.archive(cardId, (deps.now ?? (() => new Date()))());
      return card ? ok(undefined) : cardNotFound();
    },

    async restoreCard(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      const card = await deps.cards.restore(cardId);
      return card ? ok(undefined) : cardNotFound();
    },

    async listEligibleGuests(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      return refusalsAsResult(() => deps.shares.eligibleGuests(cardId));
    },

    async inviteToCard(cardId, guestPersonId) {
      if (!isUuid(cardId) || !isUuid(guestPersonId)) return cardNotFound();
      const invited = await refusalsAsResult(() => deps.shares.invite(cardId, guestPersonId));
      return invited.ok ? ok(undefined) : invited;
    },

    async answerCardInvite(cardId, answer) {
      if (!isUuid(cardId)) return cardNotFound();
      if (answer !== "accept" && answer !== "refuse") return validation("answer", "answer.invalid");
      return refusalsAsResult(() => deps.shares.answer(cardId, answer === "accept"));
    },

    async cancelInvite(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      return refusalsAsResult(() => deps.shares.cancel(cardId));
    },

    async endCardShare(cardId) {
      if (!isUuid(cardId)) return cardNotFound();
      return refusalsAsResult(() => deps.shares.end(cardId));
    },

    async getInvoice(cardId, invoiceMonth) {
      if (!isUuid(cardId)) return cardNotFound();
      if (!isMonthRef(invoiceMonth)) return validation("month", "month.invalid");
      const parts = await refusalsAsResult(() => deps.invoices.read(cardId, invoiceMonth));
      if (!parts.ok) return parts;
      const card = await cardOf(cardId);
      if (!card.ok) return card;
      try {
        return ok(
          buildInvoice(
            {
              cardId,
              name: card.value.name,
              role: card.value.role,
              activeShareLabel:
                card.value.share?.status === "active" ? card.value.share.otherPersonLabel : null,
            },
            invoiceMonth,
            parts.value,
          ),
        );
      } catch (error) {
        if (error instanceof InvoiceSumMismatch)
          throw new InvoiceSumMismatchError({ cause: error });
        throw error;
      }
    },

    async recordPayment(cardId, invoiceMonth, input) {
      const valid = validRecord(cardId, invoiceMonth, { ...input, on: input.paidOn }, "paidOn");
      if (!valid.ok) return valid;
      const recorded = await refusalsAsResult(() => deps.records.recordPayment(valid.value));
      return recorded.ok ? ok(outcome(recorded.value)) : recorded;
    },

    async deletePayment(paymentId) {
      if (!isUuid(paymentId)) return notFound("invoice_payment.not_found");
      return refusalsAsResult(() => deps.records.deletePayment(paymentId));
    },

    async recordTransfer(cardId, invoiceMonth, input) {
      const valid = validRecord(
        cardId,
        invoiceMonth,
        { ...input, on: input.transferredOn },
        "transferredOn",
      );
      if (!valid.ok) return valid;
      const recorded = await refusalsAsResult(() => deps.records.recordTransfer(valid.value));
      return recorded.ok ? ok(outcome(recorded.value)) : recorded;
    },

    async deleteTransfer(transferId) {
      if (!isUuid(transferId)) return notFound("invoice_transfer.not_found");
      return refusalsAsResult(() => deps.records.deleteTransfer(transferId));
    },
  };
}
