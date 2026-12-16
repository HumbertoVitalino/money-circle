"use client";

// The month list (T3/T5, F5, BR4.8–BR4.11): grouped by day, most recent first, 50 at a time,
// loading more when the end is reached. A failure shows the error in place of the list, never
// an empty list (BR4.9). Intent 261214, U4 (FR7.1, FR7.2; mockups.md "Estado vazio"): an empty
// month brings the kitten asleep and "Registrar gasto", which opens the same quick record of the
// (+); each day is a card of rows under its label.
import { useEffect, useRef } from "react";
import type { TransactionItem } from "@/app/_server/use-cases";
import { Button } from "@/ui-kit/Button/Button";
import { transactionMarks } from "@/ui-kit/extension-registry";
import { EMPTY_TITLE, EmptyState, ErrorState, LoadingRows } from "@/ui-kit/States/States";
import { groupByDay } from "@/ui-kit/TransactionRow/group-by-day";
import { paidWithMark, TransactionRow } from "@/ui-kit/TransactionRow/TransactionRow";
import { APP_MESSAGES } from "../messages";

export interface TransactionListProps {
  items: TransactionItem[];
  today: string;
  hasMore: boolean;
  loadingMore: boolean;
  loadError: boolean;
  onLoadMore: () => void;
  /** "Registrar gasto" of the empty month; the button that was tapped, for the focus later. */
  onRecord: (opener: HTMLButtonElement) => void;
}

export function TransactionList({
  items,
  today,
  hasMore,
  loadingMore,
  loadError,
  onLoadMore,
  onRecord,
}: TransactionListProps) {
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || loadError || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadError, onLoadMore]);

  if (items.length === 0 && !loadError) {
    return (
      <EmptyState
        title={EMPTY_TITLE}
        action={
          <Button
            variant="accent"
            size="lg"
            data-testid="empty-record"
            onClick={(event) => onRecord(event.currentTarget)}
          >
            Registrar gasto
          </Button>
        }
      >
        {APP_MESSAGES.empty}
      </EmptyState>
    );
  }

  return (
    <div data-testid="transaction-list">
      {groupByDay(items, today).map((group) => (
        <section key={group.date} aria-labelledby={`day-${group.date}`} className="pt-5">
          <h3
            id={`day-${group.date}`}
            className="type-label text-muted-foreground"
            data-testid="day-label"
          >
            {group.label}
          </h3>
          <div className="mt-2 rounded-card bg-card px-4 [&>a:first-child]:rounded-t-card [&>a:last-child]:rounded-b-card">
            {group.items.map((item) => (
              <TransactionRow
                key={item.transactionId}
                categoryName={item.categoryName}
                amountCents={item.amountCents}
                dateLabel={group.label}
                author={item.author}
                description={item.description}
                // U4 (BR14.8): "recorrente" and "n/N"; intent 261206 U3 (BR7.3, BR6.3): the
                // text marks of "de quem é", through the marks of contract 8.
                marks={transactionMarks({
                  recurring: item.recurring ?? false,
                  installment: item.installment ?? null,
                  ownership: item.ownership ?? null,
                })}
                // Intent 261206, U7 (BR2.5): "VR", "VA" or "VR/VA", without the minus sign.
                paidWith={paidWithMark(item.paidWithBenefit)}
                // U4 (T6): the opaque id is the only identifier in the address (NFR7.10).
                href={`/lancamentos/${item.transactionId}`}
              />
            ))}
          </div>
        </section>
      ))}
      {loadError ? <ErrorState onRetry={onLoadMore} /> : null}
      {loadingMore ? <LoadingRows /> : null}
      {hasMore && !loadError && !loadingMore ? (
        <div ref={sentinel} className="flex justify-center pt-4">
          <Button variant="ghost" onClick={onLoadMore} data-testid="load-more">
            Carregar mais
          </Button>
        </div>
      ) : null}
    </div>
  );
}
