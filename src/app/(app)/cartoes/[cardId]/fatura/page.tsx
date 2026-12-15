import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadInvoiceFor } from "@/app/_server/card-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { addMonths, civilDateInSaoPaulo, isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import {
  deleteInvoicePaymentAction,
  deleteInvoiceTransferAction,
  recordInvoicePaymentAction,
  recordInvoiceTransferAction,
} from "../../actions";
import { InvoiceMonthNav } from "./InvoiceMonthNav";
import { InvoiceScreen } from "./InvoiceScreen";

export const metadata: Metadata = { title: "Fatura · Orçabeto" };
export const dynamic = "force-dynamic";

/** Installments of up to 24 months reach later invoices (BR3.2). */
const LATER_MONTHS = 24;

/**
 * R12 (intent 261206, U5: F10 to F12), `/cartoes/<cardId>/fatura?mes=AAAA-MM`. Without `mes`, or
 * with a malformed one, the invoice of the current month (plan, R-02). The invoice comes from one
 * read logged as invoice.read (NFR1.47, NFR1.53, NFR7.23). A card she may not read is
 * "Não encontrado." (BR4.4, never FORBIDDEN); any other failure goes to the error.tsx of /cartoes,
 * with "Tentar de novo".
 *
 * NFR1.53: the header (card, month, total and status) goes out in the first part of the response,
 * so the page waits for the read and has no Suspense. A streamed boundary is revealed only after
 * the document's load (verify on PR #11: observed at 476 ms against a load at 195 ms), and
 * Lighthouse's simulation then puts the LCP (the summary title) after every script, above 3 s.
 * While another month loads, the month selector says so (InvoiceMonthNav).
 */
export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ cardId: string }>;
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const [{ cardId }, { mes }] = await Promise.all([params, searchParams]);
  const now = new Date();
  const currentMonth = monthOf(now);
  const month = typeof mes === "string" && isMonthRef(mes) ? mes : currentMonth;

  const { correlationId } = await requestMeta();
  const invoice = await orSessionEnded(
    loadInvoiceFor(identity, { cardId, month }, { correlationId }),
  );
  if (!invoice.ok) {
    if (invoice.error.code === "NOT_FOUND") notFound();
    throw new Error("invoice.read");
  }

  return (
    <>
      <header className="flex items-center justify-between gap-4 pt-6">
        <Link
          href="/cartoes"
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Cartões
        </Link>
        <ThemeToggle />
      </header>
      <InvoiceMonthNav
        cardId={cardId}
        month={month}
        currentMonth={currentMonth}
        lastMonth={addMonths(currentMonth, LATER_MONTHS)}
      />
      <InvoiceScreen
        key={month}
        invoice={invoice.value}
        today={civilDateInSaoPaulo(now)}
        payAction={recordInvoicePaymentAction}
        transferAction={recordInvoiceTransferAction}
        deletePaymentAction={deleteInvoicePaymentAction}
        deleteTransferAction={deleteInvoiceTransferAction}
      />
    </>
  );
}
