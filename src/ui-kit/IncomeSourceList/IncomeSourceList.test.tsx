// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import { expectEmptyList } from "@/testing/screen-expectations";
import { comesBefore, expectOnlyAccent } from "@/testing/sheet-expectations";
import { EMPTY_TEXT, IncomeSourceList, type IncomeSourceListProps } from "./IncomeSourceList";

// Intent 261206, U1 (R3: "Como você recebe"; F1–F5, AC1.1.1, AC1.1.2, AC1.1.5).

function source(name: string, overrides: Partial<IncomeSourceV1> = {}): IncomeSourceV1 {
  return {
    sourceId: `s-${name}`,
    name,
    startMonth: "2026-12",
    endMonth: null,
    currentDefaultCents: 300_000,
    ...overrides,
  };
}

function setup(overrides: Partial<IncomeSourceListProps> = {}) {
  const props: IncomeSourceListProps = {
    month: "2026-12",
    open: [source("Salário dia 5"), source("Salário dia 20", { endMonth: "2027-03" })],
    ended: [],
    monthTotalCents: 600_000,
    onAdd: vi.fn(),
    onAction: vi.fn(),
    ...overrides,
  };
  render(<IncomeSourceList {...props} />);
  return props;
}

describe("IncomeSourceList", () => {
  it("lists each source with its amount, 'desde' and its end, and the total of the month (AC1.1.2)", () => {
    setup();
    expect(screen.getByTestId("income-sources-title")).toHaveTextContent("Como você recebe");
    const first = screen.getByTestId("income-source-row-Salário dia 5");
    expect(first).toHaveTextContent("desde dez/2026");
    expect(first).toHaveTextContent("R$ 3.000,00");
    expect(screen.getByTestId("income-source-row-Salário dia 20")).toHaveTextContent(
      "desde dez/2026 · até mar/2027",
    );
    expect(screen.getByTestId("income-sources-total")).toHaveTextContent(
      "Total em dezembro de 2026",
    );
    expect(screen.getByTestId("income-sources-total")).toHaveTextContent("R$ 6.000,00");
    expect(screen.queryByTestId("income-sources-ended")).not.toBeInTheDocument();
  });

  it("shows the empty state with the way to add the first source", async () => {
    const props = setup({ open: [], monthTotalCents: 0 });
    expect(screen.getByTestId("income-sources-empty")).toHaveTextContent(EMPTY_TEXT);
    const empty = expectEmptyList(EMPTY_TEXT);
    const add = within(empty).getByTestId("add-income-source");
    expect(add).toHaveAccessibleName("Adicionar fonte");
    await userEvent.click(add);
    expect(props.onAdd).toHaveBeenCalled();
  });

  // Intent 261214, U4 (FR6.2, FR3.3): one apricot action, and no kitten next to the amounts.
  it("keeps Adicionar fonte under the list as the only apricot action, without the kitten", () => {
    setup();
    expectOnlyAccent("add-income-source");
    expect(
      comesBefore(
        screen.getByTestId("income-sources-open"),
        screen.getByTestId("add-income-source"),
      ),
    ).toBe(true);
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("gives the focus to Adicionar fonte when it moves to under the first source", () => {
    const props: IncomeSourceListProps = {
      month: "2026-12",
      open: [],
      ended: [],
      monthTotalCents: 0,
      onAdd: vi.fn(),
      onAction: vi.fn(),
    };
    const { rerender } = render(<IncomeSourceList {...props} />);
    screen.getByTestId("add-income-source").focus();
    rerender(<IncomeSourceList {...props} open={[source("Salário")]} />);
    expect(screen.getByTestId("add-income-source")).toHaveFocus();
  });

  it("offers change, end and delete in the menu of an open source, by keyboard", async () => {
    const props = setup();
    const trigger = screen.getByRole("button", { name: "Ações de Salário dia 5" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual([
      "Mudar valor a partir deste mês",
      "Encerrar a partir de um mês",
      "Excluir fonte",
    ]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Encerrar a partir de um mês" }));
    expect(props.onAction).toHaveBeenCalledWith(
      "end",
      expect.objectContaining({ sourceId: "s-Salário dia 5" }),
      "actions:s-Salário dia 5",
    );
  });

  it("keeps the ended ones in the collapsed 'Encerradas', with the month of the end (AC1.1.5)", async () => {
    setup({ ended: [source("Freela", { startMonth: "2026-01", endMonth: "2026-06" })] });
    const toggle = screen.getByTestId("income-sources-ended");
    expect(toggle).toHaveTextContent("Encerradas (1)");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("income-source-ended-Freela")).not.toBeInTheDocument();
    await userEvent.click(toggle);
    const row = screen.getByTestId("income-source-ended-Freela");
    expect(row).toHaveTextContent("desde jan/2026 · encerrada, contou até jun/2026");
    await userEvent.click(within(row).getByRole("button", { name: "Ações de Freela" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Encerrar a partir de um mês",
      "Excluir fonte",
    ]);
  });
});
