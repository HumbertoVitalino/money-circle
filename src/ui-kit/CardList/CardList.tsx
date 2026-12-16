// The list of cards with the invoice of the current month (intent 261206, U5: F1, BR1.1, BR4.5;
// R10 and the dashboard block "Cartões"). Her own cards say "(seu)" and, with a share, "compartilhado
// com [nome]" or "convite enviado para [nome]"; a card of another person says "(de [nome])". The
// situation is text, never only colour (NFR6.6). Each row opens the invoice of its month (R12).
import Link from "next/link";
import type { CardV1, InvoiceStatusV1 } from "@/cards/contracts/cards-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import type { ReactNode } from "react";

export const INVOICE_STATUS_TEXT: Record<InvoiceStatusV1, string> = {
  open: "Situação: em aberto",
  "partially-paid": "Situação: paga em parte",
  paid: "Situação: paga",
};

/** "(seu)" or "(de [nome])" after the card's name. */
export function cardOwnerText(card: CardV1): string {
  if (card.role === "owner") return "(seu)";
  return card.share ? `(de ${card.share.otherPersonLabel})` : "";
}

/** The share line of her own card, or null. */
export function cardShareText(card: CardV1): string | null {
  if (card.role !== "owner" || !card.share) return null;
  if (card.share.status === "invited") return `convite enviado para ${card.share.otherPersonLabel}`;
  if (card.share.status === "active") return `compartilhado com ${card.share.otherPersonLabel}`;
  return null;
}

export function invoiceHref(card: Pick<CardV1, "cardId">, month: string): string {
  return `/cartoes/${card.cardId}/fatura?mes=${month}`;
}

export interface CardListProps {
  cards: readonly CardV1[];
  /** Actions of each row (R10); none on the dashboard. */
  actionsOf?: (card: CardV1) => ReactNode;
  testId?: string;
}

export function CardList({ cards, actionsOf, testId = "card-list" }: CardListProps) {
  return (
    <ul className="rounded-card bg-card px-4" data-testid={testId}>
      {cards.map((card) => {
        const share = cardShareText(card);
        return (
          <li
            key={card.cardId}
            className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0"
            data-testid={`card-row-${card.name}`}
          >
            <div className="flex min-h-10 items-center gap-3">
              <Link
                href={invoiceHref(card, card.currentInvoice.invoiceMonth)}
                data-testid={`card-invoice-link-${card.name}`}
                className="min-w-0 flex-1 text-base font-bold break-words text-foreground hover:underline"
              >
                {card.name}{" "}
                <span className="font-normal text-muted-foreground">{cardOwnerText(card)}</span>
              </Link>
              <span
                className="text-base font-bold whitespace-nowrap tabular-nums"
                data-testid={`card-total-${card.name}`}
              >
                {formatBRL(card.currentInvoice.totalCents)}
              </span>
            </div>
            <p className="type-caption text-muted-foreground">
              fecha dia {card.closingDay} · {INVOICE_STATUS_TEXT[card.currentInvoice.status]}
            </p>
            {share ? (
              <p
                className="type-caption text-muted-foreground"
                data-testid={`card-share-${card.name}`}
              >
                {share}
              </p>
            ) : null}
            {actionsOf ? <div className="flex flex-wrap gap-1">{actionsOf(card)}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
