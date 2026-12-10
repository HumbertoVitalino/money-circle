// PersonalBalance domain (intent 261206, U4; BR4.1 to BR4.4; NFR3.29): the balance of every
// month from the start month to the month asked. The opening balance of the start month is the
// starting wealth; each next month opens with the closing of the one before. A month is partial
// when one of its organizers waits (split-waiting, left-unsettled) or when an earlier month since
// the start is partial: then it carries one earlier-month-partial item per origin. The walk may
// start after the stored months of ADR-012, from the last stored closing and its carried items.
// Since U6 (BR2.1): closing = opening + income − my expenses − investments + redemptions.
import type {
  MonthBalanceV1,
  PartialItemV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import { addCents, subCents } from "@/shared-kernel/money";
import { type MonthRef, monthRange } from "@/shared-kernel/month-ref";
import { type Computed, overflowed } from "./share-lines";

export interface MonthFigures {
  incomeCents: number;
  myExpensesCents: number;
  /** The month's own items (split-waiting, left-unsettled). */
  partial: PartialItemV1[];
}

export interface BalanceInput {
  startingWealthCents: number;
  startMonth: MonthRef;
  /** The month asked; at or after startMonth. */
  month: MonthRef;
  /** The figures of each month; a month left out has no income nor expenses. */
  figures: ReadonlyMap<MonthRef, MonthFigures>;
  /**
   * ADR-012: the own partial items of the stored months before startMonth, oldest first. Then
   * startingWealthCents is the closing balance of the last stored month.
   */
  carriedPartial?: readonly PartialItemV1[];
  /**
   * Intent 261206, U6 (BR2.1): the investments and redemptions of each month, summed over all her
   * boxes, archived or not; a month left out has neither.
   */
  movements?: ReadonlyMap<MonthRef, MonthMovements>;
}

export interface MonthMovements {
  investedCents: number;
  redeemedCents: number;
}

const EMPTY: MonthFigures = { incomeCents: 0, myExpensesCents: 0, partial: [] };
const NO_MOVEMENTS: MonthMovements = { investedCents: 0, redeemedCents: 0 };

/** BR4.1 to BR4.3: one balance per month, from startMonth to month, in order. */
export function computeMonthBalances(input: BalanceInput): Computed<MonthBalanceV1[]> {
  const balances: MonthBalanceV1[] = [];
  let opening = input.startingWealthCents;
  const origins: PartialItemV1[] = [...(input.carriedPartial ?? [])];
  for (const month of monthRange(input.startMonth, input.month)) {
    const figures = input.figures.get(month) ?? EMPTY;
    // U6 (BR2.1): the investments of the month go out, the redemptions come in.
    const { investedCents, redeemedCents } = input.movements?.get(month) ?? NO_MOVEMENTS;
    const afterIncome = addCents(opening, figures.incomeCents);
    if (!afterIncome.ok) return overflowed;
    const afterExpenses = subCents(afterIncome.cents, figures.myExpensesCents);
    if (!afterExpenses.ok) return overflowed;
    const afterInvested = subCents(afterExpenses.cents, investedCents);
    if (!afterInvested.ok) return overflowed;
    const closing = addCents(afterInvested.cents, redeemedCents);
    if (!closing.ok) return overflowed;

    const own = figures.partial.filter((p) => p.reason !== "earlier-month-partial");
    const inherited = origins.map((origin) => ({
      organizerId: origin.organizerId,
      month: origin.month,
      reason: "earlier-month-partial" as const,
    }));
    balances.push({
      month,
      openingCents: opening,
      incomeCents: figures.incomeCents,
      myExpensesCents: figures.myExpensesCents,
      investedCents,
      redeemedCents,
      closingCents: closing.cents,
      partial: [...own, ...inherited],
    });
    origins.push(...own);
    opening = closing.cents;
  }
  return { ok: true, value: balances };
}
