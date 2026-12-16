// Cards domain, intent 261206 U5 (BR4.1 to BR4.6, BR5.2, BR6.4, BR6.5; NFR3.34, NFR3.36): the
// invoice as the screen reads it (InvoiceV1), built from the answer of app.card_invoice (or of the
// in-memory double) and the card as app.my_cards gives it. It checks the invariant again (the
// total is the visible items plus the one summed line), computes the status, "falta pagar" and
// "falta repassar" never below zero, and turns the database's labels into the screen's.
import type {
  InvoiceStatusV1,
  InvoiceTransferV1,
  InvoiceV1,
} from "@/cards/contracts/cards-port.v1";
import { addCents, sumCents } from "@/shared-kernel/money";

/** What app.card_invoice answers (contract 13), already parsed. */
export interface InvoiceParts {
  totalCents: number;
  visibleItems: InvoiceV1["visibleItems"];
  notVisibleSumCents: number;
  guestShareCents: number;
  guestSharePartial: boolean;
  waitingOrganizers: { organizerId: string; name: string }[];
  paidCents: number;
  transferredCents: number;
  status: InvoiceStatusV1;
  payments: InvoiceV1["payments"];
  transfers: (Omit<InvoiceTransferV1, "recordedByLabel"> & { recordedByLabel: string | null })[];
}

/** The card as the reader sees it (app.my_cards). */
export interface InvoiceCard {
  cardId: string;
  name: string;
  role: "owner" | "guest";
  /** The other person of the active share; null without one. */
  activeShareLabel: string | null;
}

/** BR5.1, BR6.3: the largest payment or transfer, as the database's check (integer cents). */
export const MAX_RECORD_CENTS = 9_999_999_999;

/** NFR3.34: the parts do not add up to the total; recorded as `invoice.sum_mismatch`. */
export class InvoiceSumMismatch extends Error {
  override readonly name = "InvoiceSumMismatch";
  constructor() {
    super("invoice: the total does not match its parts");
  }
}

/** BR4.5: nothing paid is open; less than the total is partially paid; else paid. */
export function invoiceStatus(totalCents: number, paidCents: number): InvoiceStatusV1 {
  if (paidCents === 0) return "open";
  return paidCents < totalCents ? "partially-paid" : "paid";
}

/** NFR3.36: what is left, never below zero. */
export function leftOf(dueCents: number, doneCents: number): number {
  return Math.max(0, dueCents - doneCents);
}

/** The label of who recorded a transfer: "você" for the reader's own, empty for a deleted account. */
export function recordedByLabel(mine: boolean, label: string | null): string {
  if (mine) return "você";
  return label ?? "";
}

/** NFR3.34: the visible items plus the summed line give the total. */
export function invoiceAddsUp(
  parts: Pick<InvoiceParts, "totalCents" | "visibleItems" | "notVisibleSumCents">,
): boolean {
  const visible = sumCents(parts.visibleItems.map((item) => item.amountCents));
  if (!visible.ok) return false;
  const total = addCents(visible.cents, parts.notVisibleSumCents);
  return total.ok && total.cents === parts.totalCents;
}

/** Builds InvoiceV1; throws InvoiceSumMismatch when the parts do not add up (NFR3.34). */
export function buildInvoice(
  card: InvoiceCard,
  invoiceMonth: string,
  parts: InvoiceParts,
): InvoiceV1 {
  if (!invoiceAddsUp(parts)) throw new InvoiceSumMismatch();
  const hasShare = card.activeShareLabel !== null;
  return {
    cardId: card.cardId,
    invoiceMonth,
    cardName: card.name,
    role: card.role,
    activeShareLabel: card.activeShareLabel,
    totalCents: parts.totalCents,
    visibleItems: parts.visibleItems,
    notVisibleSumCents: parts.notVisibleSumCents,
    guestShareCents: parts.guestShareCents,
    guestSharePartial: parts.guestSharePartial,
    waitingOrganizers: parts.waitingOrganizers,
    paidCents: parts.paidCents,
    transferredCents: parts.transferredCents,
    status: invoiceStatus(parts.totalCents, parts.paidCents),
    leftToPayCents: leftOf(parts.totalCents, parts.paidCents),
    leftToTransferCents: hasShare ? leftOf(parts.guestShareCents, parts.transferredCents) : 0,
    payments: parts.payments,
    transfers: parts.transfers.map((transfer) => ({
      ...transfer,
      recordedByLabel: recordedByLabel(transfer.mine, transfer.recordedByLabel),
    })),
    canRecordPayment: card.role === "owner",
    canRecordTransfer: hasShare,
  };
}

/** BR5.2, BR6.5: the warning after a record that goes over; null when within. */
export function overWarning(
  kind: "payment" | "transfer",
  overCents: number,
): { reason: "invoice.paymentOver" | "invoice.transferOver"; overCents: number } | null {
  if (overCents <= 0) return null;
  return { reason: kind === "payment" ? "invoice.paymentOver" : "invoice.transferOver", overCents };
}
