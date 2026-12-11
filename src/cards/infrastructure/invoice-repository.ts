// Cards infrastructure, intent 261206 U5: the invoice read (contract 13; BR4.1 to BR4.6; NFR2.31,
// NFR3.34). One call of app.card_invoice, which decides in the database what the caller sees in
// detail and sums the rest into one line. The answer goes through a closed parser: exactly the
// keys of NFR2.31, each with its type, cents read by centsFromDb; any other shape is refused
// (InvoiceShapeError), so a column the caller may not see never reaches the screen by accident.
// P0003 (the total that does not match its parts) becomes InvoiceSumMismatchError, which the use
// case records as `invoice.sum_mismatch` (NFR3.34); the other refusals are translated (NFR7.25).
import { sql } from "drizzle-orm";
import { sqlStateOf } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import { centsFromDb } from "@/shared-kernel/money";
import { cardsRefusalsTranslated, INVOICE_SUM_MISMATCH_SQLSTATE } from "./cards-errors";

export interface InvoiceItemRow {
  transactionId: string;
  occurredOn: string;
  description: string | null;
  categoryId: string;
  amountCents: number;
  installment: { number: number; count: number } | null;
  organizerId: string;
  organizerName: string;
  organizerKind: "personal" | "shared";
  ownership: "split" | "author" | "member" | null;
  ownerDisplayName: string | null;
  confirmationStatus: "pending" | "confirmed" | "refused" | null;
}

export interface InvoicePaymentRow {
  paymentId: string;
  paidOn: string;
  amountCents: number;
  mine: boolean;
}

export interface InvoiceTransferRow {
  transferId: string;
  transferredOn: string;
  amountCents: number;
  /** Null for the caller's own transfers and for a deleted account. */
  recordedByLabel: string | null;
  mine: boolean;
  current: boolean;
}

/** The answer of app.card_invoice (contract 13), exactly. */
export interface InvoiceRow {
  totalCents: number;
  visibleItems: InvoiceItemRow[];
  notVisibleSumCents: number;
  guestShareCents: number;
  guestSharePartial: boolean;
  waitingOrganizers: { organizerId: string; name: string }[];
  paidCents: number;
  transferredCents: number;
  status: "open" | "partially-paid" | "paid";
  payments: InvoicePaymentRow[];
  transfers: InvoiceTransferRow[];
}

/** The answer of app.card_invoice is not the closed shape of contract 13. */
export class InvoiceShapeError extends Error {
  override readonly name = "InvoiceShapeError";
  constructor(where: string) {
    super(`app.card_invoice answered an unexpected shape at ${where}`);
  }
}

/** NFR3.34: the database found that the invoice total does not match its parts (P0003). */
export class InvoiceSumMismatchError extends Error {
  override readonly name = "InvoiceSumMismatchError";
  constructor(options?: { cause?: unknown }) {
    super("app.card_invoice: the total does not match its parts", options);
  }
}

export interface InvoiceRepository {
  /** NOT_FOUND when the caller is neither the owner nor the active guest (BR4.4). */
  read(cardId: string, invoiceMonth: string): Promise<InvoiceRow>;
}

const TOP_KEYS = [
  "totalCents",
  "visibleItems",
  "notVisibleSumCents",
  "guestShareCents",
  "guestSharePartial",
  "waitingOrganizers",
  "paidCents",
  "transferredCents",
  "status",
  "payments",
  "transfers",
] as const;
const ITEM_KEYS = [
  "transactionId",
  "occurredOn",
  "description",
  "categoryId",
  "amountCents",
  "installment",
  "organizerId",
  "organizerName",
  "organizerKind",
  "ownership",
  "ownerDisplayName",
  "confirmationStatus",
] as const;
const PAYMENT_KEYS = ["paymentId", "paidOn", "amountCents", "mine"] as const;
const TRANSFER_KEYS = [
  "transferId",
  "transferredOn",
  "amountCents",
  "recordedByLabel",
  "mine",
  "current",
] as const;
const WAITING_KEYS = ["organizerId", "name"] as const;
const INSTALLMENT_KEYS = ["number", "count"] as const;

type Raw = Record<string, unknown>;

function object(value: unknown, keys: readonly string[], where: string): Raw {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InvoiceShapeError(where);
  }
  const found = Object.keys(value).sort();
  const wanted = [...keys].sort();
  if (found.length !== wanted.length || found.some((key, index) => key !== wanted[index])) {
    throw new InvoiceShapeError(where);
  }
  return value as Raw;
}

function list(value: unknown, where: string): unknown[] {
  if (!Array.isArray(value)) throw new InvoiceShapeError(where);
  return value;
}

function text(value: unknown, where: string): string {
  if (typeof value !== "string") throw new InvoiceShapeError(where);
  return value;
}

function textOrNull(value: unknown, where: string): string | null {
  return value === null ? null : text(value, where);
}

function bool(value: unknown, where: string): boolean {
  if (typeof value !== "boolean") throw new InvoiceShapeError(where);
  return value;
}

function cents(value: unknown, where: string): number {
  if (typeof value !== "number" && typeof value !== "string") throw new InvoiceShapeError(where);
  const parsed = centsFromDb(value);
  if (!parsed.ok || parsed.cents < 0) throw new InvoiceShapeError(where);
  return parsed.cents;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], where: string): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new InvoiceShapeError(where);
  }
  return value as T;
}

function oneOfOrNull<T extends string>(
  value: unknown,
  allowed: readonly T[],
  where: string,
): T | null {
  return value === null ? null : oneOf(value, allowed, where);
}

function item(value: unknown): InvoiceItemRow {
  const raw = object(value, ITEM_KEYS, "visibleItems");
  const installment =
    raw.installment === null
      ? null
      : (() => {
          const inner = object(raw.installment, INSTALLMENT_KEYS, "installment");
          if (!Number.isInteger(inner.number) || !Number.isInteger(inner.count)) {
            throw new InvoiceShapeError("installment");
          }
          return { number: inner.number as number, count: inner.count as number };
        })();
  return {
    transactionId: text(raw.transactionId, "transactionId"),
    occurredOn: text(raw.occurredOn, "occurredOn"),
    description: textOrNull(raw.description, "description"),
    categoryId: text(raw.categoryId, "categoryId"),
    amountCents: cents(raw.amountCents, "amountCents"),
    installment,
    organizerId: text(raw.organizerId, "organizerId"),
    organizerName: text(raw.organizerName, "organizerName"),
    organizerKind: oneOf(raw.organizerKind, ["personal", "shared"] as const, "organizerKind"),
    ownership: oneOfOrNull(raw.ownership, ["split", "author", "member"] as const, "ownership"),
    ownerDisplayName: textOrNull(raw.ownerDisplayName, "ownerDisplayName"),
    confirmationStatus: oneOfOrNull(
      raw.confirmationStatus,
      ["pending", "confirmed", "refused"] as const,
      "confirmationStatus",
    ),
  };
}

/** The closed parser of contract 13 (NFR2.31); exported for its tests. */
export function parseInvoice(value: unknown): InvoiceRow {
  const raw = object(value, TOP_KEYS, "invoice");
  return {
    totalCents: cents(raw.totalCents, "totalCents"),
    visibleItems: list(raw.visibleItems, "visibleItems").map(item),
    notVisibleSumCents: cents(raw.notVisibleSumCents, "notVisibleSumCents"),
    guestShareCents: cents(raw.guestShareCents, "guestShareCents"),
    guestSharePartial: bool(raw.guestSharePartial, "guestSharePartial"),
    waitingOrganizers: list(raw.waitingOrganizers, "waitingOrganizers").map((entry) => {
      const inner = object(entry, WAITING_KEYS, "waitingOrganizers");
      return {
        organizerId: text(inner.organizerId, "organizerId"),
        name: text(inner.name, "name"),
      };
    }),
    paidCents: cents(raw.paidCents, "paidCents"),
    transferredCents: cents(raw.transferredCents, "transferredCents"),
    status: oneOf(raw.status, ["open", "partially-paid", "paid"] as const, "status"),
    payments: list(raw.payments, "payments").map((entry) => {
      const inner = object(entry, PAYMENT_KEYS, "payments");
      return {
        paymentId: text(inner.paymentId, "paymentId"),
        paidOn: text(inner.paidOn, "paidOn"),
        amountCents: cents(inner.amountCents, "amountCents"),
        mine: bool(inner.mine, "mine"),
      };
    }),
    transfers: list(raw.transfers, "transfers").map((entry) => {
      const inner = object(entry, TRANSFER_KEYS, "transfers");
      return {
        transferId: text(inner.transferId, "transferId"),
        transferredOn: text(inner.transferredOn, "transferredOn"),
        amountCents: cents(inner.amountCents, "amountCents"),
        recordedByLabel: textOrNull(inner.recordedByLabel, "recordedByLabel"),
        mine: bool(inner.mine, "mine"),
        current: bool(inner.current, "current"),
      };
    }),
  };
}

export function createInvoiceRepository(tx: PersonTx): InvoiceRepository {
  return {
    async read(cardId, invoiceMonth) {
      let rows: { invoice: unknown }[];
      try {
        rows = await cardsRefusalsTranslated(tx, (sp) =>
          sp.execute<{ invoice: unknown }>(
            sql`select app.card_invoice(${cardId}::uuid, ${invoiceMonth}) as invoice`,
          ),
        );
      } catch (error) {
        if (sqlStateOf(error) === INVOICE_SUM_MISMATCH_SQLSTATE) {
          throw new InvoiceSumMismatchError({ cause: error });
        }
        throw error;
      }
      return parseInvoice(rows[0]?.invoice);
    },
  };
}
