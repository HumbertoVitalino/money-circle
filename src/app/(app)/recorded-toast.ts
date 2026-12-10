// Work 261209-usability-quick-wins (FR1.1 to FR1.3): the toast shown after the quick record. A
// purchase on a card names the invoice it went to ("Compra lançada na fatura de jan/2027.") or,
// in installments, where they start ("3 parcelas a partir da fatura de jan/2027."), and links to
// that invoice; an expense without a card keeps "Gasto registrado.". The month is the one the
// quick record computed with invoiceMonth (src/cards/domain/invoice-month.ts), the same rule as
// the first installment and the database.
import { shortMonth } from "@/ledger/domain/installment-rules";
import type { RecordedCard } from "@/ui-kit/QuickAdd/form-context";
import { APP_MESSAGES } from "./messages";

export interface RecordedToast {
  message: string;
  /** "/cartoes/<cardId>/fatura?mes=YYYY-MM", or null without a card (FR1.2, FR1.3). */
  invoiceHref: string | null;
}

export function recordedToastOf({ card }: { card: RecordedCard | null }): RecordedToast {
  if (!card) return { message: APP_MESSAGES.recorded, invoiceHref: null };
  const month = shortMonth(card.invoiceMonth);
  const message =
    card.installmentCount !== null
      ? `${card.installmentCount} parcelas a partir da fatura de ${month}.`
      : `Compra lançada na fatura de ${month}.`;
  return {
    message,
    invoiceHref: `/cartoes/${encodeURIComponent(card.cardId)}/fatura?mes=${card.invoiceMonth}`,
  };
}
