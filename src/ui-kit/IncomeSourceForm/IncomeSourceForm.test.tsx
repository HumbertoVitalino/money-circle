// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnSheet } from "@/testing/sheet-expectations";
import {
  amountProblem,
  endMonthProblem,
  IncomeSourceForm,
  type IncomeSourceFormProps,
  longMonth,
  nameProblem,
  nextMonth,
  shortMonth,
  startMonthProblem,
} from "./IncomeSourceForm";

// Intent 261206, U1 (R3; F1–F3; BR1.1–BR1.3, BR1.6, BR1.7; AC1.1.3): the dialog of a source.

function setup(overrides: Partial<IncomeSourceFormProps> = {}) {
  const props: IncomeSourceFormProps = {
    mode: { type: "create" },
    currentMonth: "2026-12",
    save: vi.fn(async () => ({ ok: true as const })),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<IncomeSourceForm {...props} />);
  return props;
}

describe("IncomeSourceForm: Nova fonte (F1)", () => {
  it("asks for the name, the default amount and the start month, which comes in the current month", async () => {
    const props = setup();
    expect(screen.getByRole("dialog", { name: "Nova fonte" })).toBeInTheDocument();
    expect(screen.getByTestId("income-source-start-input")).toHaveValue("2026-12");
    expect(screen.getByTestId("income-source-start-input")).toHaveAttribute("max", "2026-12");
    expect(screen.getByTestId("income-source-start-input")).toHaveAttribute("min", "2000-01");
    await userEvent.type(screen.getByTestId("income-source-name-input"), " Salário ");
    await userEvent.type(screen.getByTestId("amount-input"), "300000");
    fireEvent.change(screen.getByTestId("income-source-start-input"), {
      target: { value: "2026-10" },
    });
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.save).toHaveBeenCalledWith({
        name: "Salário",
        defaultCents: 300_000,
        month: "2026-10",
      }),
    );
    expect(props.onSaved).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
  });

  it("shows each field's error tied to it and sends nothing (AC1.1.3)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("income-source-save"));
    expect(screen.getByTestId("income-source-name-input")).toHaveAccessibleDescription(
      "Informe um nome de até 60 caracteres",
    );
    expect(screen.getByTestId("amount-input")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Informe um valor entre R$ 0,01 e R$ 9.999.999,99")).toBeVisible();
    fireEvent.change(screen.getByTestId("income-source-start-input"), {
      target: { value: "2027-01" },
    });
    fireEvent.blur(screen.getByTestId("income-source-start-input"));
    expect(screen.getByTestId("income-source-start-input")).toHaveAccessibleDescription(
      "Escolha um mês entre janeiro de 2000 e o mês atual",
    );
    expect(props.save).not.toHaveBeenCalled();
  });

  it("shows a field the server refuses under it, and keeps what was typed", async () => {
    const save = vi.fn(async () => ({
      ok: false as const,
      message: "Informe um valor entre R$ 0,01 e R$ 9.999.999,99",
      field: "amount" as const,
    }));
    const props = setup({ save });
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Salário");
    await userEvent.type(screen.getByTestId("amount-input"), "300000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    expect(
      await screen.findByText("Informe um valor entre R$ 0,01 e R$ 9.999.999,99"),
    ).toBeVisible();
    expect(screen.getByTestId("amount-input")).toHaveValue("3.000,00");
    expect(screen.queryByTestId("income-source-error")).not.toBeInTheDocument();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it("keeps the fields and offers Tentar de novo after a failure to save", async () => {
    const save = vi
      .fn<IncomeSourceFormProps["save"]>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: false, message: "Algo deu errado.", correlationId: "c-1" })
      .mockResolvedValueOnce({ ok: true });
    const props = setup({ save });
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Salário");
    await userEvent.type(screen.getByTestId("amount-input"), "300000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    expect(await screen.findByTestId("income-source-error")).toHaveTextContent(
      "Não foi possível salvar. O que você digitou continua aqui.",
    );
    expect(screen.getByTestId("income-source-name-input")).toHaveValue("Salário");
    await userEvent.click(screen.getByTestId("income-source-retry"));
    expect(await screen.findByTestId("income-source-error")).toHaveTextContent(
      "Algo deu errado. Código: c-1",
    );
    await userEvent.click(screen.getByTestId("income-source-retry"));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(save).toHaveBeenCalledTimes(3);
  });
});

describe("IncomeSourceForm: Mudar valor a partir deste mês (F2)", () => {
  it("shows the current amount and that earlier months keep theirs, and sends the new one", async () => {
    const props = setup({ mode: { type: "change", name: "Salário", currentCents: 300_000 } });
    expect(
      screen.getByRole("dialog", { name: "Mudar valor a partir deste mês" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("income-source-current")).toHaveTextContent("R$ 3.000,00");
    expect(screen.getByTestId("income-source-change-hint")).toHaveTextContent(
      "Vale de dezembro de 2026 em diante. Os meses anteriores continuam com o valor que tinham.",
    );
    expect(screen.queryByTestId("income-source-name-input")).not.toBeInTheDocument();
    expect(screen.queryByTestId("income-source-start-input")).not.toBeInTheDocument();
    const amount = screen.getByTestId("amount-input");
    expect(amount).toHaveValue("3.000,00");
    await userEvent.clear(amount);
    await userEvent.type(amount, "350000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.save).toHaveBeenCalledWith(expect.objectContaining({ defaultCents: 350_000 })),
    );
  });
});

describe("IncomeSourceForm: Encerrar a partir de um mês (F3)", () => {
  it("asks for a month after the start, coming in the month after today's", async () => {
    const props = setup({
      mode: { type: "end", name: "Salário", startMonth: "2026-10", endMonth: null },
    });
    const month = screen.getByTestId("income-source-end-input");
    expect(month).toHaveValue("2027-01");
    expect(month).toHaveAttribute("min", "2026-11");
    expect(month).toHaveAccessibleDescription(
      "A fonte conta até o mês anterior. Os meses anteriores continuam como estão.",
    );
    fireEvent.change(month, { target: { value: "2026-10" } });
    await userEvent.click(screen.getByTestId("income-source-save"));
    expect(month).toHaveAccessibleDescription("Escolha um mês depois do início da fonte");
    expect(props.save).not.toHaveBeenCalled();
    fireEvent.change(month, { target: { value: "2026-12" } });
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.save).toHaveBeenCalledWith(expect.objectContaining({ month: "2026-12" })),
    );
  });
});

describe("IncomeSourceForm rules", () => {
  it("checks the name, the amount and the months as the server does (BR1.1–BR1.3, BR1.7)", () => {
    expect(nameProblem("  ")).toBeDefined();
    expect(nameProblem("a".repeat(60))).toBeUndefined();
    expect(nameProblem("a".repeat(61))).toBeDefined();
    expect(amountProblem(0)).toBeDefined();
    expect(amountProblem(1)).toBeUndefined();
    expect(amountProblem(999_999_999)).toBeUndefined();
    expect(amountProblem(1_000_000_000)).toBeDefined();
    expect(startMonthProblem("1999-12", "2026-12")).toBeDefined();
    expect(startMonthProblem("2000-01", "2026-12")).toBeUndefined();
    expect(startMonthProblem("2026-13", "2026-12")).toBeDefined();
    expect(endMonthProblem("2026-10", "2026-10")).toBeDefined();
    expect(endMonthProblem("2026-11", "2026-10")).toBeUndefined();
  });

  it("names the months in pt-BR and finds the next one", () => {
    expect(longMonth("2026-12")).toBe("dezembro de 2026");
    expect(shortMonth("2026-03")).toBe("mar/2026");
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2026-09")).toBe("2026-10");
  });
});

// Intent 261214, U4 (FR6.5): the common Sheet, one level up, with the same title and fields.
describe("IncomeSourceForm on the common Sheet (FR6.5)", () => {
  it("is the sheet named by the mode, on level 1, with Salvar in apricot at its foot", () => {
    setup();
    expectOnSheet({
      name: "Nova fonte",
      testId: "income-source-dialog",
      level: 1,
      action: "income-source-save",
    });
    expect(screen.getByTestId("income-source-dialog-body")).toContainElement(
      screen.getByTestId("income-source-name-input"),
    );
    expect(screen.getByTestId("income-source-name-input")).toHaveFocus();
  });

  it("keeps Encerrar as the action of the end mode, at the foot", () => {
    setup({ mode: { type: "end", name: "Salário", startMonth: "2026-01", endMonth: null } });
    expectOnSheet({
      name: "Encerrar a partir de um mês",
      testId: "income-source-dialog",
      level: 1,
      action: "income-source-save",
    });
    expect(screen.getByTestId("income-source-save")).toHaveTextContent("Encerrar");
  });

  it("puts a failure right above the main action and keeps what was typed", async () => {
    setup({ save: vi.fn(async () => ({ ok: false as const, message: "Falhou." })) });
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Salário");
    await userEvent.type(screen.getByRole("textbox", { name: "Valor em reais" }), "10000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    const error = await screen.findByTestId("income-source-error");
    expect(screen.getByTestId("income-source-dialog-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("income-source-save"))).toBe(true);
    expect(screen.getByTestId("income-source-name-input")).toHaveValue("Salário");
  });
});
