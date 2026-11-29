// Stroke icons (lucide) of the default categories. No emoji (design system "Não faça").
import {
  Briefcase,
  Car,
  CircleEllipsis,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Popcorn,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Utensils,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { createElement } from "react";

const ICONS: Record<string, LucideIcon> = {
  Alimentação: Utensils,
  Mercado: ShoppingCart,
  Transporte: Car,
  Moradia: House,
  Saúde: HeartPulse,
  Lazer: Popcorn,
  Educação: GraduationCap,
  Contas: Receipt,
  Compras: ShoppingBag,
  Salário: Briefcase,
  Freelance: Laptop,
  Rendimentos: TrendingUp,
  Presentes: Gift,
};

export function categoryIcon(name: string): LucideIcon {
  return ICONS[name] ?? CircleEllipsis;
}

/** The decorative icon of a category (hidden from screen readers). */
export function CategoryIcon({ name, ...props }: { name: string } & LucideProps) {
  return createElement(categoryIcon(name), { "aria-hidden": true, strokeWidth: 1.75, ...props });
}
