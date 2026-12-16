// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectEmptyList } from "@/testing/screen-expectations";
import { categoryBarText, CategoryBars, chartColor } from "./CategoryBars";

// BR19.3, BR19.13, AC3.2.1–AC3.2.3, NFR8.5: each bar written and read with name, value and percent.
const BARS = [
  { categoryId: "c-1", name: "Moradia", totalCents: 200_000, percent: 53 },
  { categoryId: "c-2", name: "Outras", totalCents: 176_544, percent: 47 },
];

describe("CategoryBars", () => {
  it("writes 'Moradia, R$ 2.000,00, 53%' in each bar, largest first", () => {
    render(<CategoryBars bars={BARS} />);
    const items = screen.getAllByTestId("category-bar");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Moradia, R$ 2.000,00, 53%");
    expect(items[1]).toHaveTextContent("Outras, R$ 1.765,44, 47%");
    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(within(items[0]!).getByRole("paragraph")).toHaveTextContent("Moradia");
  });

  it("hides the bar itself from screen readers and sizes it by the integer percent", () => {
    render(<CategoryBars bars={BARS} />);
    const fill = screen.getAllByTestId("category-bar-fill")[0]!;
    expect(fill.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(fill).toHaveStyle({ width: "53%" });
  });

  it("paints the bars with the chart colours of the theme, never a colour of its own (FR6.2)", () => {
    render(<CategoryBars bars={BARS} />);
    const fills = screen.getAllByTestId("category-bar-fill");
    expect(fills.map((fill) => fill.style.backgroundColor)).toEqual([
      "var(--chart-1)",
      "var(--chart-2)",
    ]);
  });

  it("shows the empty list with the kitten without expenses (AC3.2.2, intent 261214 FR7.2)", () => {
    render(<CategoryBars bars={[]} />);
    expectEmptyList("Os gastos do mês aparecem aqui, separados por categoria.");
    expect(screen.queryByTestId("category-bars")).not.toBeInTheDocument();
  });

  it("repeats the five chart colors from the sixth bar (Q1)", () => {
    expect([0, 4, 5, 9].map(chartColor)).toEqual([
      "var(--chart-1)",
      "var(--chart-5)",
      "var(--chart-1)",
      "var(--chart-5)",
    ]);
    expect(categoryBarText({ name: "Outras", totalCents: 0, percent: 1 })).toMatch(
      /^Outras, R\$\s0,00, 1%$/,
    );
  });
});
