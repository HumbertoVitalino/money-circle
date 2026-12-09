// The top of R12 (intent 261206, U5: F10, BR4.5, BR5.1 to BR6.5): the card, the month, the total,
// the situation as text (NFR6.6), what was paid and what is left; with an active share, the
// guest's part, what was transferred and what is left, and "Parte parcial: ..." when a Divisão
// still waits (BR6.2). Every amount in BRL, from integer cents.
import type { InvoiceV1 } from "@/cards/contracts/cards-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { INVOICE_STATUS_TEXT } from "@/ui-kit/CardList/CardList";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

/** BR6.2: the organizers the reader sees by name, or one sentence without names. */
export function partialText(waiting: InvoiceV1["waitingOrganizers"]): string {
  if (waiting.length === 0) return "Parte parcial: uma Divisão ainda espera";
  return `Parte parcial: a Divisão de ${waiting.map((w) => w.name).join(", ")} ainda espera`;
}

function Row({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[15px] text-muted-foreground">{label}</dt>
      <dd className="text-[15px] font-semibold tabular-nums" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

export function InvoiceSummary({ invoice }: { invoice: InvoiceV1 }) {
  const guestLabel = invoice.role === "owner" ? invoice.activeShareLabel : "você";
  const hasShare = invoice.activeShareLabel !== null;
  return (
    <section
      aria-labelledby="invoice-summary-title"
      className="flex flex-col gap-4 rounded-lg bg-card p-4"
      data-testid="invoice-summary"
    >
      <h2 id="invoice-summary-title" className="text-lg font-semibold">
        {invoice.cardName}{" "}
        <span className="font-normal text-muted-foreground">
          {invoice.role === "owner" ? "(seu)" : `(de ${invoice.activeShareLabel ?? ""})`}
        </span>
      </h2>
      <p
        className="font-display text-[32px] leading-[38px] font-semibold tabular-nums"
        data-testid="invoice-total"
      >
        {formatBRL(invoice.totalCents)}
      </p>
      <p className="text-[15px]" data-testid="invoice-status">
        {INVOICE_STATUS_TEXT[invoice.status]} · fatura de{" "}
        {monthTitle(invoice.invoiceMonth).toLowerCase()}
      </p>
      <dl className="flex flex-col gap-2">
        <Row label="Pago" value={formatBRL(invoice.paidCents)} testId="invoice-paid" />
        <Row
          label="Falta pagar"
          value={formatBRL(invoice.leftToPayCents)}
          testId="invoice-left-to-pay"
        />
      </dl>
      {hasShare ? (
        // A <dl> holds only its dt/dd groups (axe definition-list): the partial note follows it.
        <div
          className="flex flex-col gap-2 border-t border-border pt-4"
          data-testid="invoice-share"
        >
          <dl className="flex flex-col gap-2">
            <Row
              label={invoice.role === "owner" ? `Parte de ${guestLabel}` : "Sua parte"}
              value={formatBRL(invoice.guestShareCents)}
              testId="invoice-guest-share"
            />
            <Row
              label="Repassado"
              value={formatBRL(invoice.transferredCents)}
              testId="invoice-transferred"
            />
            <Row
              label="Falta repassar"
              value={formatBRL(invoice.leftToTransferCents)}
              testId="invoice-left-to-transfer"
            />
          </dl>
          {invoice.guestSharePartial ? (
            <p className="text-[13px] text-muted-foreground" data-testid="invoice-partial">
              {partialText(invoice.waitingOrganizers)}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
