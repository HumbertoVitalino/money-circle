// BalanceCard (T3, T7, interaction-spec "BalanceCard"): the top of an organizer in a month. Since
// intent 261206, U4 (R8, F9, BR7.1 to BR7.4) it shows only "Saídas do mês" (MonthlyOverviewPortV2)
// and, in a shared organizer, "Minha parte" (PersonalBalance), or "Minha parte (parcial)" with
// "Sua cota nos gastos divididos ainda não entrou." when the Divisão waits; never "entradas menos
// gastos" (BR7.3). When the month has pending or refused expenses, a line says how much stayed out
// of the total (BR7.4). The Pessoal shows only the expenses (BR7.2). It is a region named
// "Resumo de novembro"; every value is text, never only a color. A month without expenses says
// "Nenhum gasto neste mês". Intent 261214, U4 (FR6.1, FR6.2, FR3.3): the highlight card in sand,
// with the amount in the large reading type and in the colour of the text, no accent; its empty
// month stays a sentence, without the kitten, because the card shows amounts.
import { formatBRL } from "@/shared-kernel/format-brl";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

export interface BalanceCardProps {
  /** "YYYY-MM": names the region ("Resumo de novembro"). */
  month: string;
  /** "Saídas do mês": pending and refused expenses excluded (BR7.2). */
  expenseCents: number;
  /** BR7.4: the pending and refused expenses left out of the total. */
  outsideTotalCents?: number;
  /** BR7.1: only in a shared organizer, and only when the balance could be read. */
  myShare?: { myShareCents: number; partial: boolean } | null;
}

/** "novembro" for "2026-11". */
export function monthName(month: string): string {
  return monthTitle(month).split(" ")[0]!.toLowerCase();
}

/** BR7.4: "R$ 300,00 aguardando confirmação ou recusados, fora do total". */
export function outsideText(cents: number): string {
  return `${formatBRL(cents)} aguardando confirmação ou recusados, fora do total`;
}

export function BalanceCard({
  month,
  expenseCents,
  outsideTotalCents = 0,
  myShare = null,
}: BalanceCardProps) {
  const empty = expenseCents === 0 && outsideTotalCents === 0;
  return (
    <section
      aria-label={`Resumo de ${monthName(month)}`}
      data-testid="balance-card"
      className="mt-4 rounded-card bg-card-hero p-4"
    >
      <dl className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <dt className="type-label text-muted-foreground">Saídas do mês</dt>
          <dd data-testid="balance-expense" className="type-amount-hero break-words">
            {formatBRL(expenseCents)}
          </dd>
        </div>
        {myShare ? (
          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
            <dt className="text-sm text-muted-foreground" data-testid="balance-my-share-label">
              {myShare.partial ? "Minha parte (parcial)" : "Minha parte"}
            </dt>
            <dd
              data-testid="balance-my-share"
              className="text-base font-semibold whitespace-nowrap tabular-nums"
            >
              {formatBRL(myShare.myShareCents)}
            </dd>
          </div>
        ) : null}
      </dl>
      {myShare?.partial ? (
        <p
          className="pt-2 type-caption text-muted-foreground"
          data-testid="balance-my-share-partial"
        >
          Sua cota nos gastos divididos ainda não entrou.
        </p>
      ) : null}
      {outsideTotalCents > 0 ? (
        <p className="pt-2 text-sm" data-testid="balance-outside">
          {outsideText(outsideTotalCents)}
        </p>
      ) : null}
      {empty ? (
        <p data-testid="balance-empty" className="pt-1 text-sm text-muted-foreground">
          Nenhum gasto neste mês
        </p>
      ) : null}
    </section>
  );
}
