// The month lines with what counts for the person (intent 261206, U4; F4.7, F7, BR5.4, R1, R6):
// grouped by day, the most recent first, each with the organizer, the category, the mark of "de
// quem é" in text and the value that counts for her. A split expense shows her distributed part
// with "Dividida, minha parte"; an expense that does not count shows R$ 0,00 without the minus
// sign and with its mark. The lines without a date (the "Divisão congelada" quota and the summary
// of an organizer she left) come last, under "Outros". An expense of an active organizer opens
// its edit screen, as in the organizer's list (F7.4). Work 261209-usability-quick-wins (FR7.1,
// FR7.2): an expense waiting for a confirmation or refused shows the value of the expense, muted
// and without a sign, with its situation, instead of R$ 0,00; it stays out of every sum.
import type { ExpenseLineView } from "@/app/_server/personal-balance-use-cases";
import { groupByDay } from "@/ui-kit/TransactionRow/group-by-day";
import {
  expenseMarkText,
  paidWithMark,
  TransactionRow,
} from "@/ui-kit/TransactionRow/TransactionRow";

export const FROZEN_LINE = "Divisão congelada";
export const LEFT_LINE = "Organizador que você deixou";

/** FR7.1: the marks of an expense outside the person's part until it is answered or decided. */
const OUTSIDE_MARKS: ReadonlySet<ExpenseLineView["mark"]> = new Set([
  "pending-mine",
  "pending-other",
  "refused-mine",
  "refused-other",
]);

/**
 * The value a line shows and whether it counts for the person (BR5.4; FR7.1). Intent 261206, U7
 * (BR2.5): an expense paid with a benefit shows its value without the minus sign.
 */
export function shownValueOf(line: ExpenseLineView): { amountCents: number; counts: boolean } {
  if ((OUTSIDE_MARKS.has(line.mark) || line.paidWith) && line.amountCents !== null) {
    return { amountCents: line.amountCents, counts: false };
  }
  return { amountCents: line.myValueCents, counts: line.myValueCents > 0 };
}

/** The main text of a line without a transaction (BR3.7, BR5.4). */
function undatedTitle(line: ExpenseLineView): string {
  return line.mark === "left-organizer" ? LEFT_LINE : FROZEN_LINE;
}

function Row({ line, dateLabel }: { line: ExpenseLineView; dateLabel: string }) {
  const mark = expenseMarkText(line.mark, line.ownerLabel);
  const { amountCents, counts } = shownValueOf(line);
  return (
    <TransactionRow
      testId="month-line"
      categoryName={line.categoryName ?? (line.transactionId ? "Gasto" : undatedTitle(line))}
      description={line.transactionId ? line.description : undatedTitle(line)}
      organizerName={line.transactionId ? line.organizerName : null}
      amountCents={amountCents}
      counts={counts}
      dateLabel={dateLabel}
      marks={mark ? [mark] : []}
      paidWith={paidWithMark(line.paidWith)}
      href={line.editable && line.transactionId ? `/lancamentos/${line.transactionId}` : undefined}
    />
  );
}

export function ExpenseLines({
  lines,
  today,
  testId = "month-lines",
  inBlock = false,
}: {
  lines: readonly ExpenseLineView[];
  today: string;
  testId?: string;
  /** Intent 261214 (FR6.2): inside a block of the panel, which is already the card of the lines. */
  inBlock?: boolean;
}) {
  // Intent 261214, U4 (FR6.1): in "Gastos do mês" each day is a card, like in Lançamentos.
  const groupCard = inBlock
    ? "mt-1"
    : "mt-2 rounded-card bg-card px-4 [&>a:first-child]:rounded-t-card [&>a:last-child]:rounded-b-card";
  const groupClass = inBlock ? "not-first:pt-4" : "pt-5";
  const groupLabel = inBlock
    ? "text-[13px] leading-[18px] font-medium text-muted-foreground"
    : "type-label text-muted-foreground";
  const dated = lines.filter(
    (l): l is ExpenseLineView & { occurredOn: string } => l.occurredOn !== null,
  );
  const undated = lines.filter((l) => l.occurredOn === null);
  return (
    <div data-testid={testId}>
      {groupByDay(dated, today).map((group) => (
        <section
          key={group.date}
          aria-labelledby={`${testId}-${group.date}`}
          className={groupClass}
        >
          <h3 id={`${testId}-${group.date}`} className={groupLabel}>
            {group.label}
          </h3>
          <div className={groupCard}>
            {group.items.map((line) => (
              <Row key={line.transactionId} line={line} dateLabel={group.label} />
            ))}
          </div>
        </section>
      ))}
      {undated.length > 0 ? (
        <section aria-labelledby={`${testId}-others`} className={groupClass}>
          <h3 id={`${testId}-others`} className={groupLabel}>
            Outros
          </h3>
          <div className={groupCard}>
            {undated.map((line) => (
              <Row
                key={`${line.organizerId}:${line.mark}`}
                line={line}
                dateLabel={line.mark === "left-organizer" ? "Resumo do mês" : "Mês inteiro"}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
