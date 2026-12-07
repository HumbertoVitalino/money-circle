// BalanceCard (T3, T7, interaction-spec "BalanceCard"): the balance of the month in `amount-xl`,
// then "− saídas" in `expense` (BR19.1, AC3.1.1). Since intent 261206 (U1: BR4.1) an organizer
// holds only expenses, so its balance is minus the month's expenses and there is no "Entradas"
// line; the person's own income and the real balance come to the panel in U4. The sign is always
// written (U+2212 for the minus), never only a color; a negative balance is heard as "saldo
// negativo de …". It is a region named "Resumo de novembro", read in the order balance, saídas.
// A month without expenses shows R$ 0,00 and "Nenhum gasto neste mês".
import { formatSignedBRL } from "@/shared-kernel/format-brl";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import { balanceReading, formatBalance } from "./balance-text";

export interface BalanceCardProps {
  /** "YYYY-MM": names the region ("Resumo de novembro"). */
  month: string;
  expenseCents: number;
  balanceCents: number;
}

/** "novembro" for "2026-11". */
export function monthName(month: string): string {
  return monthTitle(month).split(" ")[0]!.toLowerCase();
}

export function BalanceCard({ month, expenseCents, balanceCents }: BalanceCardProps) {
  const empty = expenseCents === 0;
  return (
    <section
      aria-label={`Resumo de ${monthName(month)}`}
      data-testid="balance-card"
      className="mt-6 rounded-lg bg-card p-4 shadow-card"
    >
      <p className="text-xs leading-4 text-muted-foreground">Saldo do mês</p>
      <p
        data-testid="balance-amount"
        className="pt-1 text-[32px] leading-[40px] font-semibold whitespace-nowrap tabular-nums"
      >
        <span aria-hidden="true">{formatBalance(balanceCents)}</span>
        <span className="sr-only">{balanceReading(balanceCents)}</span>
      </p>
      {empty ? (
        <p data-testid="balance-empty" className="pt-1 text-sm text-muted-foreground">
          Nenhum gasto neste mês
        </p>
      ) : null}
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <div>
          <dt className="text-xs leading-4 text-muted-foreground">Saídas</dt>
          <dd
            data-testid="balance-expense"
            className="text-base font-semibold whitespace-nowrap text-expense tabular-nums"
          >
            {formatSignedBRL(expenseCents, "expense")}
          </dd>
        </div>
      </dl>
    </section>
  );
}
