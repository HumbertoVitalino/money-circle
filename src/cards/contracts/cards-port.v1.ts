// cards/contracts/cards-port.v1.ts — owner: Cards (contract 6, intent 261206, U5; ADR-013)
// The cards leave Account (AccountPortV1.getCardClosingDay goes away) and come here with the
// share, the invoice, the payment and the transfer. Every operation runs bound to the caller's
// session: the person is always auth.uid(), never a parameter, except the guest named in an
// invitation, which the database checks (BR2.1). Errors follow the Result of contract 7:
// NOT_FOUND for a card, share or record the caller may not see or change (never FORBIDDEN, BR1.3),
// VALIDATION for an invalid field, a future date (`date.future`) and an idempotency key reused
// with other content (`idempotency.mismatch`, NFR3.37, NFR7.25), CONFLICT for a share already open
// or an answer that lost a race (BR2.2, NFR3.38).
// Changes decided by the U5 functional design ("Mudanças nos contratos", all additive):
// cancelInvite, deletePayment and deleteTransfer; InvoiceV1 with payments, transfers,
// guestSharePartial, waitingOrganizers and canRecordPayment; the BR4.6 fields of each visible
// item; CardV1.share.status only invited | active | ended for the reader. U5 code generation adds
// CardV1.currentInvoice (NFR1.48: the current month's total and status in the same read),
// listEligibleGuests (R11, NFR2.36) and the card's name, role and active share on InvoiceV1, so
// R12 opens with one invoice read.
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type CardId = string; // UUID

/** BR4.5: shown as text, never only by colour (NFR6.6). */
export type InvoiceStatusV1 = "open" | "partially-paid" | "paid";

/** What the reader sees of a share: refused and cancelled never appear (functional spec). */
export type CardShareStatusV1 = "invited" | "active" | "ended";

export interface CardV1 {
  cardId: CardId;
  name: string; // 1..40, trimmed
  closingDay: number; // 1..31
  role: "owner" | "guest";
  /**
   * For the owner: the invited or active share, with the guest's name as she appears in a shared
   * organizer. For a guest: the active share, with the owner's name. Null without one.
   */
  share: { status: CardShareStatusV1; otherPersonLabel: string } | null;
  archived: boolean;
  /** NFR1.48, NFR2.38: the invoice of the current month (America/Sao_Paulo), in the same read. */
  currentInvoice: { invoiceMonth: MonthRef; totalCents: number; status: InvoiceStatusV1 };
}

/** NFR2.29: a pending invitation received by the caller; only what she already sees elsewhere. */
export interface CardInviteV1 {
  cardId: CardId;
  cardName: string;
  ownerLabel: string;
}

/** R11, NFR2.36: a person who shares an active shared organizer with the owner; never an email. */
export interface EligibleGuestV1 {
  personId: string;
  displayName: string;
  organizerName: string;
}

/** BR4.6: a purchase the caller sees in detail. */
export interface InvoiceItemV1 {
  transactionId: string;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  categoryId: string;
  amountCents: number;
  installment: { number: number; count: number } | null;
  organizerId: string;
  organizerName: string;
  organizerKind: "personal" | "shared";
  /** "De quem é" (U3); null in a personal organizer. */
  ownership: "split" | "author" | "member" | null;
  /** The named person's name, only with ownership "member". */
  ownerDisplayName: string | null;
  confirmationStatus: "pending" | "confirmed" | "refused" | null;
}

export interface InvoicePaymentV1 {
  paymentId: string;
  paidOn: string; // "YYYY-MM-DD"
  amountCents: number;
  /** The caller recorded it, so she may delete it (BR5.3). */
  mine: boolean;
}

export interface InvoiceTransferV1 {
  transferId: string;
  transferredOn: string; // "YYYY-MM-DD"
  amountCents: number;
  /** "você" for the caller's own, else the other person's name; empty after an account deletion. */
  recordedByLabel: string;
  mine: boolean;
  /** A transfer of the active share's guest; false for the history only the owner sees (BR6.4). */
  current: boolean;
}

export interface InvoiceV1 {
  cardId: CardId;
  invoiceMonth: MonthRef;
  cardName: string;
  role: "owner" | "guest";
  /** The other person of the active share (the guest for the owner); null without one. */
  activeShareLabel: string | null;
  totalCents: number;
  visibleItems: InvoiceItemV1[];
  /**
   * One sum of every purchase the caller does not see in detail (BR4.2, BR4.3);
   * totalCents = sum(visibleItems.amountCents) + notVisibleSumCents (NFR3.34).
   */
  notVisibleSumCents: number;
  /** BR6.1: zero without an active share. */
  guestShareCents: number;
  /** BR6.2: a Divisão used by the share is still waiting. */
  guestSharePartial: boolean;
  /** BR6.2: only organizers the caller is an active member of; never another one. */
  waitingOrganizers: { organizerId: string; name: string }[];
  paidCents: number;
  /** BR6.4: only the transfers of the active share's guest. */
  transferredCents: number;
  status: InvoiceStatusV1;
  /** "Falta pagar" and "falta repassar", never below zero (NFR3.36). */
  leftToPayCents: number;
  leftToTransferCents: number;
  payments: InvoicePaymentV1[];
  transfers: InvoiceTransferV1[];
  /** BR5.1: only the owner records payments. */
  canRecordPayment: boolean;
  /** BR6.3: the owner or the guest, only with an active share. */
  canRecordTransfer: boolean;
}

/** NFR3.36, NFR3.37: the record, whether the key repeated it, and how much it goes over. */
export interface InvoiceRecordOutcomeV1 {
  recordId: string;
  replayed: boolean;
  /** BR5.2 (past the total) or BR6.5 (past what is left to transfer); 0 when within. */
  overCents: number;
}

export interface CardsPortV1 {
  /** Ledger (BR3.1, NFR2.38): NOT_FOUND when the caller cannot use the card or it is archived. */
  getClosingDay(cardId: CardId): Promise<Result<{ closingDay: number }>>;
  /** Ledger: true for the owner and the guest of an active share of a card not archived. */
  canUseCard(cardId: CardId): Promise<Result<boolean>>;
  /** F1, NFR1.48: one read, the own cards first, the archived ones last. */
  listMyCards(): Promise<Result<CardV1[]>>;
  /** F5, NFR2.29: the caller's pending invitations, newest first. */
  listMyCardInvites(): Promise<Result<CardInviteV1[]>>;
  createCard(input: { name: string; closingDay: number }): Promise<Result<CardV1>>;
  updateCard(cardId: CardId, input: { name: string; closingDay: number }): Promise<Result<CardV1>>;
  archiveCard(cardId: CardId): Promise<Result<void>>;
  restoreCard(cardId: CardId): Promise<Result<void>>;
  /** R11: only for the owner of the card; NOT_FOUND otherwise. */
  listEligibleGuests(cardId: CardId): Promise<Result<EligibleGuestV1[]>>;
  /** BR2.1, BR2.2: NOT_FOUND unless the guest shares an active shared organizer with the owner. */
  inviteToCard(cardId: CardId, guestPersonId: string): Promise<Result<void>>;
  /** BR2.3: only the invited person; CONFLICT when the invitation was already answered. */
  answerCardInvite(cardId: CardId, answer: "accept" | "refuse"): Promise<Result<void>>;
  /** BR2.4: only the owner, only an invitation still waiting. */
  cancelInvite(cardId: CardId): Promise<Result<void>>;
  /** BR2.5: the owner stops sharing, or the guest leaves. */
  endCardShare(cardId: CardId): Promise<Result<void>>;
  /** F10, contract 13: the owner always; the guest only with an active share (BR4.4). */
  getInvoice(cardId: CardId, invoiceMonth: MonthRef): Promise<Result<InvoiceV1>>;
  /** BR5.1, BR5.2: never changes the balance (BR7.1). */
  recordPayment(
    cardId: CardId,
    invoiceMonth: MonthRef,
    input: { amountCents: number; paidOn: string; idempotencyKey: string },
  ): Promise<Result<InvoiceRecordOutcomeV1>>;
  /** BR5.3: only the owner. */
  deletePayment(paymentId: string): Promise<Result<void>>;
  /** BR6.3, BR6.5: the owner or the active guest; never changes the balance (BR7.1). */
  recordTransfer(
    cardId: CardId,
    invoiceMonth: MonthRef,
    input: { amountCents: number; transferredOn: string; idempotencyKey: string },
  ): Promise<Result<InvoiceRecordOutcomeV1>>;
  /** BR6.6: only who recorded it. */
  deleteTransfer(transferId: string): Promise<Result<void>>;
}
