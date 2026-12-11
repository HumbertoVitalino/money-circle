// PersonalBalance domain (intent 261206, U4; BR3.6, BR3.7; NFR3.25): the caller's quota of the
// split expenses of one organizer in one month, distributed in two levels by the largest
// remainder: first over the categories, by the split amount of each (ties to the smallest
// category id), then, inside each category, over its split expenses (ties to the oldest expense,
// then the smallest id). It always uses every split expense of the organizer in the month, before
// any page or filter, so per organizer, per category and per expense close together to the cent.
// A frozen quota with no split expense left to receive it goes to a row of its own (BR3.7).
import { largestRemainder } from "@/shared-kernel/money";

export interface SplitExpense {
  transactionId: string;
  categoryId: string;
  /** "YYYY-MM-DD". */
  occurredOn: string;
  amountCents: number;
}

export interface CategoryShare {
  categoryId: string;
  myShareCents: number;
}

export interface DistributedShare {
  byCategory: CategoryShare[];
  /** The caller's value of each split expense, by transaction id. */
  byExpense: Map<string, number>;
  /** BR3.7: the quota no split expense receives ("Divisão congelada"); 0 otherwise. */
  frozenOrphanCents: number;
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Level 1 (BR3.6): the quota over the categories, by their split amounts. */
export function distributeByCategory(
  quotaCents: number,
  categories: readonly { categoryId: string; splitCents: number }[],
): CategoryShare[] {
  const parts = largestRemainder(
    quotaCents,
    categories.map((c) => c.splitCents),
    (a, b) => byText(categories[a]!.categoryId, categories[b]!.categoryId),
  );
  return categories.map((c, index) => ({ categoryId: c.categoryId, myShareCents: parts[index]! }));
}

/** Level 2 (BR3.6): the part of one category over its split expenses. */
export function distributeByExpense(
  categoryCents: number,
  expenses: readonly SplitExpense[],
): Map<string, number> {
  const parts = largestRemainder(
    categoryCents,
    expenses.map((e) => e.amountCents),
    (a, b) => {
      const ea = expenses[a]!;
      const eb = expenses[b]!;
      return byText(ea.occurredOn, eb.occurredOn) || byText(ea.transactionId, eb.transactionId);
    },
  );
  return new Map(expenses.map((e, index) => [e.transactionId, parts[index]!]));
}

/**
 * Both levels at once. `splitByCategory` is the split amount of each category in the month (the
 * share inputs); `expenses` are the split expenses themselves, when the caller needs the value of
 * each one (the month list). Without the expenses only the categories are distributed.
 */
export function distributeShare(
  quotaCents: number,
  splitByCategory: readonly { categoryId: string; splitCents: number }[],
  expenses: readonly SplitExpense[] = [],
): DistributedShare {
  const categories = splitByCategory
    .filter((c) => c.splitCents > 0)
    .sort((a, b) => byText(a.categoryId, b.categoryId));
  if (categories.length === 0) {
    return { byCategory: [], byExpense: new Map(), frozenOrphanCents: quotaCents };
  }
  const byCategory = distributeByCategory(quotaCents, categories);
  const byExpense = new Map<string, number>();
  for (const category of byCategory) {
    const own = expenses.filter((e) => e.categoryId === category.categoryId);
    for (const [id, cents] of distributeByExpense(category.myShareCents, own)) {
      byExpense.set(id, cents);
    }
  }
  return { byCategory, byExpense, frozenOrphanCents: 0 };
}
