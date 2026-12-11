// Categories domain: the default list of every organizer, in this order (BR3.1, Q1). Since
// intent 261206 (U1, BR4.1, BR4.2) organizers hold only expenses: no income category is created.

export type CategoryKind = "expense";

export interface DefaultCategory {
  name: string;
  kind: CategoryKind;
  sortOrder: number;
}

const EXPENSE = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Saúde",
  "Lazer",
  "Educação",
  "Contas",
  "Compras",
  "Outras",
] as const;

/** The 10 expense categories; sortOrder follows the list. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = Object.freeze(
  EXPENSE.map((name, index) => ({ name, kind: "expense" as const, sortOrder: index })),
);

/** How many categories the quick record shows before "Mais" (BR4.7). */
export const QUICK_RECORD_VISIBLE = 5;
