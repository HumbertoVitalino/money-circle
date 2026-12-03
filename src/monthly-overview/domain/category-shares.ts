// MonthlyOverview domain: the expenses of a month by category (BR19.3, BR19.4, NFR5.3). One bar
// per category with an expense, the largest first and by name on a tie. Each percent is the
// category's total × 100 ÷ the month's expenses, rounded down in integer arithmetic (BigInt, so no
// floating point and no overflow); what is left to reach exactly 100 goes to "Outras", which shows
// with R$ 0,00 when it had no expense (Q2), or to the largest bar when the organizer has no
// expense category named "Outras".

/** The default expense category that receives the rounding remainder (BR19.4). */
export const OTHERS_CATEGORY_NAME = "Outras";

export interface CategorySpend {
  categoryId: string;
  name: string;
  totalCents: number;
}

export interface CategoryShare extends CategorySpend {
  /** Integer 0..100; the shares of a month with expenses add up to exactly 100. */
  percent: number;
}

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

function assertCents(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Category totals are non-negative integer cents");
  }
}

/** floor(part × 100 ÷ whole), exact for any safe integer cents. */
export function percentOf(partCents: number, wholeCents: number): number {
  assertCents(partCents);
  assertCents(wholeCents);
  if (wholeCents === 0) return 0;
  return Number((BigInt(partCents) * 100n) / BigInt(wholeCents));
}

function largestFirst(a: CategorySpend, b: CategorySpend): number {
  return (
    b.totalCents - a.totalCents ||
    byName.compare(a.name, b.name) ||
    a.categoryId.localeCompare(b.categoryId)
  );
}

/**
 * The bars of the month. `others` is the organizer's expense category "Outras", or null when it
 * has none. An empty list means the month has no expense ("Sem gastos neste mês.").
 */
export function categoryShares(
  spends: readonly CategorySpend[],
  others: { categoryId: string; name: string } | null,
): CategoryShare[] {
  for (const spend of spends) assertCents(spend.totalCents);
  const withExpense = spends.filter((s) => s.totalCents > 0).sort(largestFirst);
  const totalCents = withExpense.reduce((sum, s) => sum + s.totalCents, 0);
  if (!Number.isSafeInteger(totalCents)) throw new RangeError("Month total out of range");
  if (withExpense.length === 0) return [];

  const shares: CategoryShare[] = withExpense.map((s) => ({
    ...s,
    percent: percentOf(s.totalCents, totalCents),
  }));
  const remainder = 100 - shares.reduce((sum, s) => sum + s.percent, 0);
  if (remainder === 0) return shares;

  if (!others) {
    // No "Outras" in the organizer: the largest bar takes the remainder.
    const largest = shares[0];
    if (largest) largest.percent += remainder;
    return shares;
  }
  const receiver = shares.find((s) => s.categoryId === others.categoryId);
  if (receiver) {
    receiver.percent += remainder;
    return shares;
  }
  // Q2: "Outras" had no expense this month; it shows with R$ 0,00 and the remainder.
  return [
    ...shares,
    { categoryId: others.categoryId, name: others.name, totalCents: 0, percent: remainder },
  ];
}
