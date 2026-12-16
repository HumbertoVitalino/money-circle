"use client";

// R12, the invoice of a month (intent 261206, U5: F10 to F12; BR4.1 to BR6.6), client side: the
// summary, [Registrar pagamento] for the owner and [Registrar repasse] for the owner or the guest
// of the active share, the purchases, and the payments and transfers with [Apagar] on her own.
// After a record or a deletion the page reads the invoice again (router.refresh). Intent 261214, U4
// (FR6.2): one apricot action at a time: [Registrar pagamento], or [Registrar repasse] for who only
// has that one, or [Registrar] while the form is open.
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { InvoiceRecordOutcomeV1, InvoiceV1 } from "@/cards/contracts/cards-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { InvoiceItems } from "@/ui-kit/InvoiceItems/InvoiceItems";
import {
  InvoiceRecordForm,
  type RecordAnswer,
  type RecordKind,
} from "@/ui-kit/InvoiceRecordForm/InvoiceRecordForm";
import { InvoiceSummary } from "@/ui-kit/InvoiceSummary/InvoiceSummary";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../../app-handlers";
import { APP_MESSAGES, CARD_TOASTS } from "../../../messages";

interface RecordBase {
  cardId: string;
  month: string;
  amount: string;
  idempotencyKey: string;
}

export interface InvoiceScreenProps {
  invoice: InvoiceV1;
  today: string;
  payAction: (
    input: RecordBase & { paidOn: string },
  ) => Promise<ActionResult<InvoiceRecordOutcomeV1>>;
  transferAction: (
    input: RecordBase & { transferredOn: string },
  ) => Promise<ActionResult<InvoiceRecordOutcomeV1>>;
  deletePaymentAction: (input: {
    cardId: string;
    paymentId: string;
  }) => Promise<ActionResult<void>>;
  deleteTransferAction: (input: {
    cardId: string;
    transferId: string;
  }) => Promise<ActionResult<void>>;
}

function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function InvoiceScreen(props: InvoiceScreenProps) {
  const { invoice } = props;
  const router = useRouter();
  const [open, setOpen] = useState<RecordKind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  function submitFor(kind: RecordKind) {
    return async (input: {
      amount: string;
      date: string;
      idempotencyKey: string;
    }): Promise<RecordAnswer> => {
      const base = {
        cardId: invoice.cardId,
        month: invoice.invoiceMonth,
        amount: input.amount,
        idempotencyKey: input.idempotencyKey,
      };
      const result =
        kind === "payment"
          ? await props.payAction({ ...base, paidOn: input.date })
          : await props.transferAction({ ...base, transferredOn: input.date });
      return result.ok
        ? result
        : { ok: false, message: result.message, correlationId: result.correlationId };
    };
  }

  async function remove(id: string, work: () => Promise<ActionResult<void>>, message: string) {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    try {
      const result = await work();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setToast(message);
      router.refresh();
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setBusyId(null);
    }
  }

  const transfers = invoice.transfers;
  return (
    <div className="flex flex-col gap-6 pt-2">
      <InvoiceSummary invoice={invoice} />

      {error ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid="invoice-error"
        >
          {error}
        </p>
      ) : null}

      {open ? (
        <InvoiceRecordForm
          kind={open}
          today={props.today}
          submit={submitFor(open)}
          onRecorded={(warning) => {
            setToast(warning ?? (open === "payment" ? CARD_TOASTS.paid : CARD_TOASTS.transferred));
            setOpen(null);
            router.refresh();
          }}
          onCancel={() => setOpen(null)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {invoice.canRecordPayment ? (
            <Button
              variant="accent"
              data-testid="invoice-pay-open"
              onClick={() => setOpen("payment")}
            >
              Registrar pagamento
            </Button>
          ) : null}
          {invoice.canRecordTransfer ? (
            <Button
              variant={invoice.canRecordPayment ? "outline" : "accent"}
              data-testid="invoice-transfer-open"
              onClick={() => setOpen("transfer")}
            >
              Registrar repasse
            </Button>
          ) : null}
        </div>
      )}

      <InvoiceItems invoice={invoice} />

      {invoice.payments.length > 0 ? (
        <section aria-labelledby="invoice-payments-title" className="flex flex-col gap-2">
          <h2 id="invoice-payments-title" className="type-section">
            Pagamentos
          </h2>
          <ul className="rounded-card bg-card px-4" data-testid="invoice-payments">
            {invoice.payments.map((payment) => (
              <li
                key={payment.paymentId}
                className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="w-12 type-caption text-muted-foreground tabular-nums">
                  {dayMonth(payment.paidOn)}
                </span>
                <span className="flex-1 text-base font-bold tabular-nums">
                  {formatBRL(payment.amountCents)}
                </span>
                {payment.mine ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Apagar pagamento de ${formatBRL(payment.amountCents)}`}
                    aria-disabled={busyId === payment.paymentId}
                    data-testid="invoice-payment-delete"
                    onClick={() =>
                      void remove(
                        payment.paymentId,
                        () =>
                          props.deletePaymentAction({
                            cardId: invoice.cardId,
                            paymentId: payment.paymentId,
                          }),
                        CARD_TOASTS.paymentDeleted,
                      )
                    }
                  >
                    Apagar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {transfers.length > 0 ? (
        <section aria-labelledby="invoice-transfers-title" className="flex flex-col gap-2">
          <h2 id="invoice-transfers-title" className="type-section">
            Repasses
          </h2>
          <ul className="rounded-card bg-card px-4" data-testid="invoice-transfers">
            {transfers.map((transfer) => (
              <li
                key={transfer.transferId}
                className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="w-12 type-caption text-muted-foreground tabular-nums">
                  {dayMonth(transfer.transferredOn)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold tabular-nums">
                    {formatBRL(transfer.amountCents)}
                  </span>
                  <span className="block type-caption text-muted-foreground">
                    {transfer.recordedByLabel}
                    {transfer.current ? "" : " · compartilhamento anterior"}
                  </span>
                </span>
                {transfer.mine ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Apagar repasse de ${formatBRL(transfer.amountCents)}`}
                    aria-disabled={busyId === transfer.transferId}
                    data-testid="invoice-transfer-delete"
                    onClick={() =>
                      void remove(
                        transfer.transferId,
                        () =>
                          props.deleteTransferAction({
                            cardId: invoice.cardId,
                            transferId: transfer.transferId,
                          }),
                        CARD_TOASTS.transferDeleted,
                      )
                    }
                  >
                    Apagar
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Toast message={toast} onDismiss={dismissToast} />
    </div>
  );
}
