// Cards domain, intent 261206 U5 (BR3.3): the invoice month of a purchase on a card. The same
// rule as the first installment of a purchase in installments (BR17.2), so it reuses
// firstInstallmentMonth; the database computes it in app.invoice_month, which the card trigger
// writes (equivalence test NFR8.10, tests/integration/u5-cards/invoice-month.test.ts).
import { firstInstallmentMonth } from "@/ledger/domain/installment-rules";
import type { CivilDate, MonthRef } from "@/shared-kernel/month-ref";

/**
 * The effective closing day is the card's closing day, or the month's last day when the month is
 * shorter; a purchase up to it is in the month of its date, otherwise in the next month.
 */
export function invoiceMonth(purchasedOn: CivilDate, closingDay: number): MonthRef {
  return firstInstallmentMonth(purchasedOn, closingDay);
}

/** The month in which an expense counts (Q1, BR3.4): the invoice month, else the date's month. */
export function countingMonth(occurredOn: CivilDate, invoiceMonthValue: MonthRef | null): MonthRef {
  return invoiceMonthValue ?? occurredOn.slice(0, 7);
}
