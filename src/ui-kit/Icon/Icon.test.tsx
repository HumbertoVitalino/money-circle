// @vitest-environment jsdom
// Intent 261214 (FR3.4): the icons drawn for the brand and the icon of each default category.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/categories/domain/default-categories";
import { CategoryIcon, categoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import { Icon } from "./Icon";
import { ICON_NAMES, ICONS } from "./icon-paths";

/** The 14 categories with an icon of their own in the approved drawings, incomes included. */
const CATEGORIES = [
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
] as const;

describe("Icon", () => {
  it("has the 28 icons, each with its own drawing", () => {
    expect(ICON_NAMES).toHaveLength(28);
    expect(new Set(ICON_NAMES.map((name) => ICONS[name].d)).size).toBe(28);
  });

  it.each(ICON_NAMES)("draws %s in the colour of the text, hidden from screen readers", (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("fill", "none");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg.querySelector("path")).toHaveAttribute("d", ICONS[name].d);
  });

  it("keeps the weight of the drawing and takes the size of the place", () => {
    const { container } = render(
      <>
        <Icon name="food" />
        <Icon name="plus" className="size-6" />
      </>,
    );
    const [food, plus] = [...container.querySelectorAll("svg")];
    expect(food).toHaveAttribute("stroke-width", "1.75");
    expect(food).toHaveClass("size-5");
    expect(plus).toHaveAttribute("stroke-width", "2.2");
    expect(plus).toHaveClass("size-6");
    expect(plus).not.toHaveClass("size-5");
  });
});

describe("CategoryIcon", () => {
  it.each(CATEGORIES)("the category %s has the icon %s", (category, icon) => {
    const { container } = render(<CategoryIcon name={category} />);
    expect(container.querySelector("svg")).toHaveAttribute("data-icon", icon);
  });

  it("every category of a new organizer has its own drawing, and only Outras gets the dots", () => {
    const withDots = DEFAULT_CATEGORIES.filter(({ name }) => categoryIcon(name) === "other");
    expect(withDots.map(({ name }) => name)).toEqual(["Outras"]);
  });

  it("no two of these categories share an icon", () => {
    expect(new Set(CATEGORIES.map(([category]) => categoryIcon(category))).size).toBe(14);
  });

  it.each(["Outras", "Plantas da varanda", "", "constructor"])(
    "a category without its own icon (%s) gets the one of Outros",
    (category) => {
      expect(categoryIcon(category)).toBe("other");
    },
  );
});
