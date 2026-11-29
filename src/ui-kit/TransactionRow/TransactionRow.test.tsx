// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dayLabel, groupByDay, monthTitle } from "./group-by-day";
import { TransactionRow } from "./TransactionRow";

describe("TransactionRow (BR4.11)", () => {
  it("shows the category, the date and the expense with the minus sign U+2212", () => {
    render(
      <TransactionRow
        categoryName="Alimentação"
        amountCents={5000}
        kind="expense"
        dateLabel="Hoje"
      />,
    );
    expect(screen.getByText("Alimentação")).toBeInTheDocument();
    expect(screen.getByText("Hoje")).toBeInTheDocument();
    expect(screen.getByTestId("transaction-amount").textContent).toBe("− R$ 50,00");
    expect(screen.getByTestId("transaction-amount")).toHaveClass("text-expense");
  });

  it("reads the amount with words, never relying on the colour", () => {
    render(
      <TransactionRow
        categoryName="Mercado"
        amountCents={31240}
        kind="expense"
        dateLabel="Ontem"
      />,
    );
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Mercado, menos 312 reais e 40 centavos, Ontem",
    );
  });

  it("shows an income with the plus sign and the author only when given", () => {
    render(
      <TransactionRow
        categoryName="Salário"
        amountCents={100}
        kind="income"
        dateLabel="01/11"
        author="Ana"
        marks={["recorrente"]}
      />,
    );
    expect(screen.getByTestId("transaction-amount").textContent).toBe("+ R$ 1,00");
    expect(screen.getByText("01/11 · Ana · recorrente")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Salário, mais 1 real, 01/11, Ana, recorrente",
    );
  });

  it("does not show an author in the personal space", () => {
    render(<TransactionRow categoryName="Lazer" amountCents={1} kind="expense" dateLabel="Hoje" />);
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Lazer, menos 0 reais e 1 centavo, Hoje",
    );
  });
});

describe("month list groups (BR4.8)", () => {
  const items = [
    { id: "a", occurredOn: "2026-11-28" },
    { id: "b", occurredOn: "2026-11-28" },
    { id: "c", occurredOn: "2026-11-27" },
    { id: "d", occurredOn: "2026-11-01" },
  ];

  it("groups by day as Hoje, Ontem and dd/mm, in the list order", () => {
    const groups = groupByDay(items, "2026-11-28");
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["Hoje", ["a", "b"]],
      ["Ontem", ["c"]],
      ["01/11", ["d"]],
    ]);
  });

  it("names yesterday across the month", () => {
    expect(dayLabel("2026-11-30", "2026-12-01")).toBe("Ontem");
    expect(dayLabel("2026-11-29", "2026-12-01")).toBe("29/11");
  });

  it("titles the month in Portuguese", () => {
    expect(monthTitle("2026-11")).toBe("Novembro 2026");
    expect(monthTitle("2027-03")).toBe("Março 2027");
  });
});
