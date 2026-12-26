// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ExpenseLineView } from "@/app/_server/personal-balance-use-cases";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { emptyText, footerLabel, MonthExpensesScreen } from "./MonthExpensesScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Intent 261206, U4 (F7, BR5.4, BR5.5) in the design of intent 261214, U4 (FR6.1, FR7.1).
const CASA = "00000000-0000-4000-8000-0000000000ca";
const PESSOAL = "00000000-0000-4000-8000-0000000000aa";

function line(id: number, overrides: Partial<ExpenseLineView> = {}): ExpenseLineView {
  return {
    transactionId: `00000000-0000-4000-8000-00000000000${id}`,
    organizerId: CASA,
    categoryId: "00000000-0000-4000-8000-0000000000c1",
    occurredOn: "2026-12-05",
    description: `Gasto ${id}`,
    amountCents: 15_000,
    myValueCents: 15_000,
    mark: "mine",
    ownerMembershipId: null,
    authorMembershipId: "m-ana",
    organizerName: "Casa",
    categoryName: "Saúde",
    ownerLabel: null,
    editable: true,
    ...overrides,
  };
}

function setup(lines: ExpenseLineView[]) {
  render(
    <MonthExpensesScreen lines={lines} month="2026-12" currentMonth="2026-12" today="2026-12-09" />,
  );
}

describe("MonthExpensesScreen", () => {
  it("has one h1 with the month, the list and the total in the highlight card", () => {
    setup([line(1), line(2, { myValueCents: 5_000, amountCents: 5_000 })]);
    expectScreenTitle("Gastos de dezembro");
    expect(screen.getAllByTestId("month-line")).toHaveLength(2);
    const footer = screen.getByTestId("month-lines-footer");
    expect(footer).toHaveTextContent("Minha parte nas saídas");
    expect(footer).toHaveTextContent("R$ 200,00");
    expect(footer).toHaveClass("bg-card-hero", "rounded-card");
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
  });

  it("shows the kitten asleep in a month without expenses, with nothing to clear", () => {
    setup([]);
    expectEmptyList("Os gastos de dezembro aparecem aqui assim que forem registrados.");
    expect(screen.queryByTestId("filter-clear")).not.toBeInTheDocument();
  });

  it("offers Limpar filtros, the only apricot action, when the filters find nothing", async () => {
    setup([
      line(1),
      line(2, { organizerId: PESSOAL, organizerName: "Pessoal", categoryName: "Moradia" }),
    ]);
    await userEvent.selectOptions(screen.getByLabelText("Organizador"), "Pessoal");
    await userEvent.selectOptions(screen.getByLabelText("Categoria"), "Saúde");
    expectEmptyList("Não achamos gastos de Pessoal · Saúde em dezembro. Que tal ver todos?");
    expectOnlyAccent("filter-clear");
    await userEvent.click(screen.getByTestId("filter-clear"));
    expect(screen.getAllByTestId("month-line")).toHaveLength(2);
  });

  it("writes the texts of the filter applied", () => {
    expect(emptyText("", "março")).toBe(
      "Os gastos de março aparecem aqui assim que forem registrados.",
    );
    expect(footerLabel("Casa", "Saúde")).toBe("Minha parte em Casa · Saúde");
  });
});
