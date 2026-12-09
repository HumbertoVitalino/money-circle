import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { loadInvoiceFor } from "@/app/_server/card-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { addMonths, civilDateInSaoPaulo, isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { LoadingRows } from "@/ui-kit/States/States";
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
 * with a malformed one, the invoice of the current month (plan, R-02). The selector answers
 * first; the invoice comes in its own Suspense, from one read logged as invoice.read (NFR1.53,
 * NFR7.23). A card she may not read is "Não encontrado." (BR4.4, never FORBIDDEN); any other
 * failure goes to the error.tsx of /cartoes, with "Tentar de novo".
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

  return (
    <>
      <Link
        href="/cartoes"
        data-testid="back-link"
        className="inline-flex items-center gap-1 pt-6 text-sm font-medium text-primary hover:underline"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        Cartões
      </Link>
      <InvoiceMonthNav
        cardId={cardId}
        month={month}
        currentMonth={currentMonth}
        lastMonth={addMonths(currentMonth, LATER_MONTHS)}
      />
      <Suspense
        key={month}
        fallback={
          <div className="pt-6" data-testid="invoice-loading">
            <LoadingRows rows={4} />
          </div>
        }
      >
        <InvoiceBody
          identity={identity}
          cardId={cardId}
          month={month}
          today={civilDateInSaoPaulo(now)}
        />
      </Suspense>
    </>
  );
}

async function InvoiceBody({
  identity,
  cardId,
  month,
  today,
}: {
  identity: Identity;
  cardId: string;
  month: string;
  today: string;
}) {
  const { correlationId } = await requestMeta();
  const invoice = await orSessionEnded(
    loadInvoiceFor(identity, { cardId, month }, { correlationId }),
  );
  if (!invoice.ok) {
    if (invoice.error.code === "NOT_FOUND") notFound();
    throw new Error("invoice.read");
  }
  return (
    <InvoiceScreen
      invoice={invoice.value}
      today={today}
      payAction={recordInvoicePaymentAction}
      transferAction={recordInvoiceTransferAction}
      deletePaymentAction={deleteInvoicePaymentAction}
      deleteTransferAction={deleteInvoiceTransferAction}
    />
  );
}
