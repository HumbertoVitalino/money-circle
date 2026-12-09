"use client";

// R12 (intent 261206, U5: F10; plan, R-02): `< fatura de [mês] >`, at the top of the invoice. It
// changes `?mes=AAAA-MM` of the address; the month shown is also written in `data-month` of the
// element `invoice-month`, which the Lighthouse check reads (Step 19). The page waits for the
// invoice read before answering (NFR1.53), so while another month loads, the old invoice stays and
// this selector says "Carregando a fatura…".
import { useRouter } from "next/navigation";
import { useTransition } from "react";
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
  const [pending, startTransition] = useTransition();
  return (
    <div data-testid="invoice-month" data-month={month} aria-busy={pending} className="pt-6">
      <p className="text-sm font-medium text-muted-foreground">Fatura de</p>
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        lastMonth={lastMonth}
        onChange={(next) =>
          startTransition(() => router.push(`/cartoes/${cardId}/fatura?mes=${next}`))
        }
      />
      <p
        role="status"
        data-testid="invoice-month-loading"
        className="text-sm text-muted-foreground"
      >
        {pending ? "Carregando a fatura…" : ""}
      </p>
    </div>
  );
}
