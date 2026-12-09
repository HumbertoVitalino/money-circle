// Cards infrastructure, intent 261206 U5: the payments and transfers of an invoice (BR5.1 to
// BR5.3, BR6.3 to BR6.6; NFR2.32, NFR2.33, NFR3.36, NFR3.37). Nothing writes the two tables
// directly: four restricted functions decide who records and deletes, repeat a write by its key
// (an equal repetition is `replayed`, another content is VALIDATION `idempotency.mismatch`) and
// answer how much the record goes over (BR5.2, BR6.5). Neither table changes the balance (BR7.1).
import { sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { centsFromDb } from "@/shared-kernel/money";
import { cardsRefusalsTranslated } from "./cards-errors";

export interface RecordInput {
  cardId: string;
  invoiceMonth: string;
  amountCents: number;
  /** paid_on or transferred_on, "YYYY-MM-DD". */
  on: string;
  idempotencyKey: string;
}

export interface RecordOutcome {
  recordId: string;
  replayed: boolean;
  overCents: number;
}

export interface InvoiceRecordRepository {
  /** BR5.1: only the owner (else NOT_FOUND); `date.future` and `idempotency.mismatch` are VALIDATION. */
  recordPayment(input: RecordInput): Promise<RecordOutcome>;
  /** BR5.3: only the owner. */
  deletePayment(paymentId: string): Promise<void>;
  /** BR6.3: the owner or the active guest, only with an active share. */
  recordTransfer(input: RecordInput): Promise<RecordOutcome>;
  /** BR6.6: only who recorded it. */
  deleteTransfer(transferId: string): Promise<void>;
}

interface RawOutcome extends Record<string, unknown> {
  id: string;
  replayed: boolean;
  over_cents: string;
}

function outcomeOf(rows: RawOutcome[], fn: string): RecordOutcome {
  const row = rows[0];
  if (!row) throw new Error(`${fn} answered no row`);
  const over = centsFromDb(row.over_cents);
  if (!over.ok) throw new Error(`${fn} answered an amount outside the safe integer range`);
  return { recordId: row.id, replayed: row.replayed, overCents: over.cents };
}

export function createInvoiceRecordRepository(tx: PersonTx): InvoiceRecordRepository {
  return {
    async recordPayment(input) {
      const rows = await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute<RawOutcome>(sql`
          select payment_id as id, replayed, over_cents::text as over_cents
          from app.record_invoice_payment(${input.cardId}::uuid, ${input.invoiceMonth},
                                          ${input.amountCents}::bigint, ${input.on}::date,
                                          ${input.idempotencyKey}::uuid)`),
      );
      return outcomeOf(rows, "app.record_invoice_payment");
    },

    async deletePayment(paymentId) {
      await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.delete_invoice_payment(${paymentId}::uuid)`),
      );
    },

    async recordTransfer(input) {
      const rows = await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute<RawOutcome>(sql`
          select transfer_id as id, replayed, over_cents::text as over_cents
          from app.record_invoice_transfer(${input.cardId}::uuid, ${input.invoiceMonth},
                                           ${input.amountCents}::bigint, ${input.on}::date,
                                           ${input.idempotencyKey}::uuid)`),
      );
      return outcomeOf(rows, "app.record_invoice_transfer");
    },

    async deleteTransfer(transferId) {
      await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.delete_invoice_transfer(${transferId}::uuid)`),
      );
    },
  };
}
