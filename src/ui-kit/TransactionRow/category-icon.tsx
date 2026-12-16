// The icon of each default category (intent 261214, FR3.4), drawn for the brand. No emoji (design
// system "Não faça"). A category the person created, "Outras" and "Outros" get the dots.
import { Icon } from "@/ui-kit/Icon/Icon";
import type { IconName } from "@/ui-kit/Icon/icon-paths";

const CATEGORY_ICONS: ReadonlyMap<string, IconName> = new Map<string, IconName>([
  ["Alimentação", "food"],
  ["Mercado", "groceries"],
  ["Transporte", "transport"],
  ["Moradia", "housing"],
  ["Saúde", "health"],
  ["Lazer", "leisure"],
  ["Educação", "education"],
  ["Contas", "bills"],
  ["Compras", "shopping"],
  ["Salário", "salary"],
  ["Freelance", "freelance"],
  ["Rendimentos", "income"],
  ["Presentes", "gifts"],
  ["Outros", "other"],
]);

export function categoryIcon(name: string): IconName {
  return CATEGORY_ICONS.get(name) ?? "other";
}

/** The decorative icon of a category (hidden from screen readers). */
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  return <Icon name={categoryIcon(name)} className={className} />;
}
