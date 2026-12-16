// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnSheet } from "@/testing/sheet-expectations";
import {
  ADJUSTMENT_PROBLEM,
  adjustmentProblem,
  changedLines,
  EMPTY_SOURCES,
  MonthIncomeDialog,
  type MonthIncomeDialogProps,
  monthWord,
  splitNotices,
} from "./MonthIncomeDialog";

// Intent 261206, U2 (R4; F1–F3, F5; BR1.1, BR1.8, BR1.9, BR5.2, BR5.3; NFR6.2): the entries of a
// month. Each state of interaction-spec: default, adjusted, recalc-warning, frozen-note, empty,
// loading and error.

const SALARIO = {
  sourceId: "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d",
  name: "Salário",
  defaultCents: 500_000,
  adjustedCents: null,
};
const FREELA = {
  sourceId: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
  name: "Freela",
  defaultCents: 100_000,
  adjustedCents: 80_000,
};
const VENDA = {
  oneOffId: "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
  receivedOn: "2026-12-05",
  amountCents: 30_000,
  description: "Venda da bicicleta",
};

function setup(overrides: Partial<MonthIncomeDialogProps> = {}) {
  const props: MonthIncomeDialogProps = {
    month: "2026-12",
    currentMonth: "2026-12",
    sources: [SALARIO, FREELA],
    oneOffs: [VENDA],
    affectedSplits: [],
    sourcesHref: "/perfil/rendimentos",
    onSave: vi.fn(async () => ({ ok: true as const })),
    onSaved: vi.fn(),
    onAddOneOff: vi.fn(),
    onRemoveOneOff: vi.fn(async () => null),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<MonthIncomeDialog {...props} />);
  return props;
}

const field = (name: string) => screen.getByRole("textbox", { name: `${name} neste mês` });

describe("helpers of R4", () => {
  it("names the month, with the year only outside the current one", () => {
    expect(monthWord("2026-12", "2026-12")).toBe("dezembro");
    expect(monthWord("2025-03", "2026-12")).toBe("março de 2025");
  });

  it("writes the notices of BR5.3", () => {
    const splits = [
      { organizer: "Casa", frozen: false },
      { organizer: "Viagem", frozen: true },
    ];
    expect(splitNotices("dezembro", splits, false)).toEqual([
      "A Divisão de dezembro da Casa será recalculada.",
      "A Divisão de dezembro da Viagem está congelada e não muda.",
    ]);
    expect(splitNotices("dezembro", splits, true).at(-1)).toBe(
      "Com renda zero em dezembro, você fica com 0% nas Divisões desse mês.",
    );
    // No Divisão: no 0% notice either.
    expect(splitNotices("dezembro", [], true)).toEqual([]);
  });

  it("accepts R$ 0,00 to R$ 9.999.999,99 (BR1.1)", () => {
    expect(adjustmentProblem(0)).toBeUndefined();
    expect(adjustmentProblem(999_999_999)).toBeUndefined();
    expect(adjustmentProblem(1_000_000_000)).toBe(ADJUSTMENT_PROBLEM);
    expect(adjustmentProblem(-1)).toBe(ADJUSTMENT_PROBLEM);
  });

  it("sends only the changed lines, and null for one back at the default (BR1.8, BR1.9)", () => {
    expect(
      changedLines([SALARIO, FREELA], { [SALARIO.sourceId]: 500_000, [FREELA.sourceId]: 80_000 }),
    ).toEqual([]);
    expect(
      changedLines([SALARIO, FREELA], { [SALARIO.sourceId]: 0, [FREELA.sourceId]: 100_000 }),
    ).toEqual([
      { sourceId: SALARIO.sourceId, amountCents: 0 },
      { sourceId: FREELA.sourceId, amountCents: null },
    ]);
  });
});

describe("MonthIncomeDialog (R4)", () => {
  it("default: a line per source with the default and the month, the one-off incomes and the totals", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Entradas de dezembro" })).toBeInTheDocument();
    expect(field("Salário")).toHaveValue("5.000,00");
    expect(field("Salário")).toHaveFocus();
    expect(screen.getByTestId("month-income-line-Salário")).toHaveTextContent(
      "Padrão: R$ 5.000,00",
    );
    expect(screen.queryByTestId("month-income-adjusted-Salário")).toBeNull();
    expect(screen.getByTestId("month-income-one-off-Venda da bicicleta")).toHaveTextContent(
      "05/12",
    );
    expect(screen.getByTestId("month-income-split")).toHaveTextContent("R$ 5.800,00");
    expect(screen.getByTestId("month-income-total")).toHaveTextContent("R$ 6.100,00");
    expect(screen.queryByTestId("month-income-notices")).toBeNull();
  });

  it("adjusted: the label and Voltar ao padrão, which puts the default back (BR5.2, F3)", async () => {
    const props = setup();
    expect(screen.getByTestId("month-income-adjusted-Freela")).toHaveTextContent("ajustado");
    expect(field("Freela")).toHaveValue("800,00");
    await userEvent.click(screen.getByRole("button", { name: "Voltar ao padrão em Freela" }));
    expect(field("Freela")).toHaveValue("1.000,00");
    expect(screen.queryByTestId("month-income-adjusted-Freela")).toBeNull();
    await userEvent.click(screen.getByTestId("month-income-save"));
    await waitFor(() =>
      expect(props.onSave).toHaveBeenCalledWith([{ sourceId: FREELA.sourceId, amountCents: null }]),
    );
    expect(props.onSaved).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
  });

  it("saves every changed line at once in integer cents, zero included (BR1.8, AC1.3.3)", async () => {
    const props = setup();
    await userEvent.clear(field("Salário"));
    await userEvent.type(field("Salário"), "0");
    expect(screen.getByTestId("month-income-adjusted-Salário")).toBeInTheDocument();
    await userEvent.clear(field("Freela"));
    await userEvent.type(field("Freela"), "1234,56");
    await userEvent.click(screen.getByTestId("month-income-save"));
    await waitFor(() =>
      expect(props.onSave).toHaveBeenCalledWith([
        { sourceId: SALARIO.sourceId, amountCents: 0 },
        { sourceId: FREELA.sourceId, amountCents: 123_456 },
      ]),
    );
  });

  it("closes without a request when nothing changed", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("month-income-save"));
    expect(props.onSave).not.toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
  });

  it("recalc-warning and frozen-note, tied to Salvar; the 0% notice when the income is zero (BR5.3)", async () => {
    setup({
      affectedSplits: [
        { organizer: "Casa", frozen: false },
        { organizer: "Viagem", frozen: true },
      ],
    });
    const notices = screen.getByTestId("month-income-notices");
    expect(notices).toHaveTextContent("A Divisão de dezembro da Casa será recalculada.");
    expect(notices).toHaveTextContent("A Divisão de dezembro da Viagem está congelada e não muda.");
    expect(screen.getByTestId("month-income-save")).toHaveAttribute("aria-describedby", notices.id);
    expect(notices).not.toHaveTextContent("0%");
    for (const name of ["Salário", "Freela"]) {
      await userEvent.clear(field(name));
      await userEvent.type(field(name), "0");
    }
    expect(screen.getByTestId("month-income-notices")).toHaveTextContent(
      "Com renda zero em dezembro, você fica com 0% nas Divisões desse mês.",
    );
  });

  it("refuses an amount above the maximum next to its line, without a request (BR1.1)", async () => {
    const props = setup();
    await userEvent.clear(field("Salário"));
    await userEvent.type(field("Salário"), "10000000");
    await userEvent.click(screen.getByTestId("month-income-save"));
    expect(field("Salário")).toHaveAttribute("aria-invalid", "true");
    expect(
      within(screen.getByTestId("month-income-line-Salário")).getByText(ADJUSTMENT_PROBLEM),
    ).toBeInTheDocument();
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it("error: a failure of a line shows next to it and keeps every typed value (BR1.8)", async () => {
    const onSave = vi.fn(async () => ({
      ok: false as const,
      message: "Escolha um mês em que a fonte vale, até o mês atual",
      line: 1,
    }));
    setup({ onSave });
    await userEvent.clear(field("Salário"));
    await userEvent.type(field("Salário"), "4000");
    await userEvent.clear(field("Freela"));
    await userEvent.type(field("Freela"), "700");
    await userEvent.click(screen.getByTestId("month-income-save"));
    await waitFor(() =>
      expect(
        within(screen.getByTestId("month-income-line-Freela")).getByText(
          "Escolha um mês em que a fonte vale, até o mês atual",
        ),
      ).toBeInTheDocument(),
    );
    expect(field("Salário")).toHaveValue("4.000");
    expect(field("Freela")).toHaveValue("700");
  });

  it("error: an unexpected failure keeps the values and offers Tentar de novo", async () => {
    const onSave = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        message: "Algo deu errado. Tente de novo.",
        correlationId: "c-1",
      })
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ ok: true });
    const props = setup({ onSave });
    await userEvent.clear(field("Salário"));
    await userEvent.type(field("Salário"), "4000");
    await userEvent.click(screen.getByTestId("month-income-save"));
    expect(await screen.findByTestId("month-income-error")).toHaveTextContent("Código: c-1");
    await userEvent.click(screen.getByTestId("month-income-retry"));
    expect(await screen.findByTestId("month-income-error")).toHaveTextContent(
      "Os valores que você digitou continuam aqui.",
    );
    expect(field("Salário")).toHaveValue("4.000");
    await userEvent.click(screen.getByTestId("month-income-retry"));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledTimes(3);
  });

  it("empty: without sources it leads to the sources and keeps the one-off incomes", () => {
    setup({ sources: [], oneOffs: [] });
    expect(screen.getByTestId("month-income-empty")).toHaveTextContent(EMPTY_SOURCES);
    expect(screen.getByTestId("month-income-sources-link")).toHaveAttribute(
      "href",
      "/perfil/rendimentos",
    );
    expect(screen.queryByTestId("month-income-save")).toBeNull();
    expect(screen.getByTestId("month-income-no-one-offs")).toBeInTheDocument();
    expect(screen.getByTestId("month-income-add-one-off")).toBeInTheDocument();
  });

  it("loading: the skeleton of the lines and no Salvar", () => {
    setup({ loading: true });
    expect(screen.getByTestId("loading-state")).toBeInTheDocument();
    expect(screen.queryByTestId("month-income-save")).toBeNull();
  });

  it("opens R5 and removes a one-off income after the confirmation (F4, F5)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("month-income-add-one-off"));
    expect(props.onAddOneOff).toHaveBeenCalled();
    const remove = screen.getByRole("button", { name: "Excluir Venda da bicicleta" });
    await userEvent.click(remove);
    let confirm = screen.getByRole("group", { name: "Excluir entrada avulsa?" });
    expect(within(confirm).getByRole("button", { name: "Excluir entrada" })).toHaveFocus();
    // Cancelar keeps the entry and gives the focus back to [Excluir].
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByTestId("month-income-remove-confirm")).toBeNull();
    await waitFor(() => expect(remove).toHaveFocus());
    expect(props.onRemoveOneOff).not.toHaveBeenCalled();

    await userEvent.click(remove);
    confirm = screen.getByRole("group", { name: "Excluir entrada avulsa?" });
    await userEvent.click(within(confirm).getByRole("button", { name: "Excluir entrada" }));
    await waitFor(() => expect(props.onRemoveOneOff).toHaveBeenCalledWith(VENDA.oneOffId));
    await waitFor(() => expect(screen.queryByTestId("month-income-remove-confirm")).toBeNull());
  });

  it("keeps the confirmation with the reason when the removal is refused (F5)", async () => {
    setup({ onRemoveOneOff: vi.fn(async () => "Esta entrada não existe mais.") });
    await userEvent.click(screen.getByRole("button", { name: "Excluir Venda da bicicleta" }));
    await userEvent.click(screen.getByTestId("month-income-remove-yes"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Esta entrada não existe mais.");
    expect(screen.getByTestId("month-income-remove-confirm")).toBeInTheDocument();
  });

  it("names the month with its year outside the current year", () => {
    setup({ month: "2025-03" });
    expect(screen.getByRole("dialog", { name: "Entradas de março de 2025" })).toBeInTheDocument();
  });
});

// Intent 261214, U4 (FR6.5): the common Sheet, one level up, with Salvar at its foot.
describe("MonthIncomeDialog on the common Sheet (FR6.5)", () => {
  it("is the sheet named Entradas de dezembro, on level 1, with Salvar in apricot at its foot", () => {
    setup();
    expectOnSheet({
      name: "Entradas de dezembro",
      testId: "month-income-dialog",
      level: 1,
      action: "month-income-save",
    });
    expect(field("Salário")).toHaveFocus();
    expect(screen.getByTestId("month-income-dialog-footer")).toContainElement(
      screen.getByTestId("month-income-cancel"),
    );
  });

  it("keeps the empty sources without the kitten, inside the sheet (FR3.3)", () => {
    setup({ sources: [] });
    const empty = screen.getByTestId("month-income-empty");
    expect(empty).toHaveTextContent(EMPTY_SOURCES);
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
    expect(screen.queryByTestId("month-income-save")).not.toBeInTheDocument();
    expect(screen.getByTestId("month-income-cancel")).toHaveTextContent("Fechar");
  });

  it("puts a failure right above Salvar, at the foot", async () => {
    setup({ onSave: vi.fn(async () => ({ ok: false as const, message: "Falhou." })) });
    await userEvent.clear(field("Salário"));
    await userEvent.type(field("Salário"), "6000");
    await userEvent.click(screen.getByTestId("month-income-save"));
    const error = await screen.findByTestId("month-income-error");
    expect(screen.getByTestId("month-income-dialog-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("month-income-save"))).toBe(true);
  });
});
