// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { barHeight, MonthlyBars } from "./MonthlyBars";

// BR19.5, BR19.13, AC3.3.1, AC3.3.2, NFR8.5: the 6 months with a table of the same numbers.
// Since intent 261206 (U1: BR4.1) only the saídas: an organizer holds no income.
const POINTS = [
  { month: "2026-06", expenseCents: 250_000 },
  { month: "2026-11", expenseCents: 376_544 },
];

describe("MonthlyBars", () => {
  it("opens and closes the table with 'Ver tabela', announcing it with aria-expanded", async () => {
    render(<MonthlyBars points={POINTS} />);
    const toggle = screen.getByTestId("monthly-table-toggle");
    expect(toggle).toHaveTextContent("Ver tabela");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("monthly-table")).not.toBeVisible();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("monthly-table")).toBeVisible();
    await userEvent.click(toggle);
    expect(screen.getByTestId("monthly-table")).not.toBeVisible();
  });

  it("has the same numbers in the table, with the signs written and no entradas (AC3.3.1)", async () => {
    render(<MonthlyBars points={POINTS} />);
    await userEvent.click(screen.getByTestId("monthly-table-toggle"));
    const rows = screen.getAllByTestId("monthly-table-row");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole("rowheader")).toHaveTextContent("Junho 2026");
    expect(rows[0]).toHaveTextContent("− R$ 2.500,00");
    expect(rows[1]).toHaveTextContent("Novembro 2026");
    expect(rows[1]).toHaveTextContent("− R$ 3.765,44");
    expect(screen.queryByText("Entradas")).not.toBeInTheDocument();
  });

  it("shows a single month without error, the bars hidden from screen readers (AC3.3.2)", () => {
    render(<MonthlyBars points={[POINTS[1]!]} />);
    expect(screen.getAllByTestId("monthly-bar-expense")).toHaveLength(1);
    expect(screen.getByTestId("monthly-bar-expense")).toHaveStyle({ height: "100%" });
    expect(screen.queryByTestId("monthly-bar-income")).not.toBeInTheDocument();
    expect(
      screen.getByTestId("monthly-bar-expense").closest("[aria-hidden='true']"),
    ).not.toBeNull();
    // The legend names the bars in text.
    expect(screen.getByText("Saídas", { selector: "p" })).toBeInTheDocument();
  });

  it("draws full bars in the chart colour, without the old stripes (intent 261214, FR6.1)", () => {
    render(<MonthlyBars points={POINTS} />);
    for (const bar of screen.getAllByTestId("monthly-bar-expense")) {
      expect(bar).toHaveClass("bg-chart-5");
      expect(bar.style.backgroundImage).toBe("");
    }
  });

  it("sizes the bars in whole percents of the tallest", () => {
    expect(barHeight(250_000, 500_000)).toBe(50);
    expect(barHeight(1, 1_000_000)).toBe(2);
    expect(barHeight(0, 500)).toBe(0);
    expect(barHeight(5, 0)).toBe(0);
  });
});
