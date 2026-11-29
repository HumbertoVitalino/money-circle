// Categories domain: the default list of every organizer, in this order (BR3.1, Q1).

export type CategoryKind = "expense" | "income";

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

const INCOME = ["Salário", "Freelance", "Rendimentos", "Presentes", "Outras"] as const;

/** 10 expense and 5 income categories; sortOrder follows the list within each kind. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = Object.freeze([
  ...EXPENSE.map((name, index) => ({ name, kind: "expense" as const, sortOrder: index })),
  ...INCOME.map((name, index) => ({ name, kind: "income" as const, sortOrder: index })),
]);

/** How many categories the quick record shows before "Mais" (BR4.7). */
export const QUICK_RECORD_VISIBLE = 5;
