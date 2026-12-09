"use client";

// R12 (intent 261206, U5: F10; plan, R-02): `< fatura de [mês] >`, answered before the purchases
// (it needs no read). It changes `?mes=AAAA-MM` of the address; the month shown is also written in
// `data-month` of the element `invoice-month`, which the Lighthouse check reads (Step 19).
import { useRouter } from "next/navigation";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";

export interface InvoiceMonthNavProps {
  cardId: string;
  month: string;
  currentMonth: string;
  /** Installments reach later invoices: ">" goes on up to this month. */
  lastMonth: string;
}

export function InvoiceMonthNav({ cardId, month, currentMonth, lastMonth }: InvoiceMonthNavProps) {
  const router = useRouter();
  return (
    <div data-testid="invoice-month" data-month={month} className="pt-6">
      <p className="text-sm font-medium text-muted-foreground">Fatura de</p>
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        lastMonth={lastMonth}
        onChange={(next) => router.push(`/cartoes/${cardId}/fatura?mes=${next}`)}
      />
    </div>
  );
}
