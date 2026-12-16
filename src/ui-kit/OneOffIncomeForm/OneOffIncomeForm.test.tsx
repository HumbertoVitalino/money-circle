// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnSheet } from "@/testing/sheet-expectations";
import {
  dateProblem,
  descriptionProblem,
  initialDate,
  OneOffIncomeForm,
  type OneOffIncomeFormProps,
  oneOffAmountProblem,
} from "./OneOffIncomeForm";

// Intent 261206, U2 (R5; F4; BR2.1–BR2.4): the one-off income.

const KEY = "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e";

function setup(overrides: Partial<OneOffIncomeFormProps> = {}) {
  const props: OneOffIncomeFormProps = {
    month: "2026-12",
    today: "2026-12-07",
    save: vi.fn(async () => ({ ok: true as const, receivedOn: "2026-12-07" })),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    newKey: vi.fn(() => KEY),
    ...overrides,
  };
  render(<OneOffIncomeForm {...props} />);
  return props;
}

describe("limits of R5", () => {
  it("starts today in the current month and on the 1st in an earlier one", () => {
    expect(initialDate("2026-12", "2026-12-07")).toBe("2026-12-07");
    expect(initialDate("2026-10", "2026-12-07")).toBe("2026-10-01");
  });

  it("accepts a date from 2000-01-01 to today (BR2.1)", () => {
    expect(dateProblem("2000-01-01", "2026-12-07")).toBeUndefined();
    expect(dateProblem("2026-12-07", "2026-12-07")).toBeUndefined();
    for (const date of ["1999-12-31", "2026-12-08", "", "2026-13-01"]) {
      expect(dateProblem(date, "2026-12-07")).toBe("Escolha uma data entre 01/01/2000 e hoje");
    }
  });

  it("accepts R$ 0,01 to R$ 9.999.999,99 and 1 to 140 characters (BR2.2, BR2.3)", () => {
    expect(oneOffAmountProblem(1)).toBeUndefined();
    expect(oneOffAmountProblem(999_999_999)).toBeUndefined();
    expect(oneOffAmountProblem(0)).toBeDefined();
    expect(oneOffAmountProblem(1_000_000_000)).toBeDefined();
    expect(descriptionProblem(" Venda ")).toBeUndefined();
    expect(descriptionProblem("x".repeat(140))).toBeUndefined();
    expect(descriptionProblem("   ")).toBeDefined();
    expect(descriptionProblem("x".repeat(141))).toBeDefined();
  });
});

describe("OneOffIncomeForm (R5)", () => {
  it("sends the date, the integer cents, the trimmed description and the key of the opening", async () => {
    const props = setup();
    expect(screen.getByRole("dialog", { name: "Entrada avulsa" })).toBeInTheDocument();
    expect(screen.getByTestId("one-off-date-input")).toHaveValue("2026-12-07");
    expect(screen.getByTestId("one-off-date-input")).toHaveAttribute("max", "2026-12-07");
    await userEvent.type(screen.getByTestId("amount-input"), "300,50");
    await userEvent.type(screen.getByTestId("one-off-description-input"), " Venda ");
    await userEvent.click(screen.getByTestId("one-off-save"));
    await waitFor(() =>
      expect(props.save).toHaveBeenCalledWith({
        receivedOn: "2026-12-07",
        amountCents: 30_050,
        description: "Venda",
        idempotencyKey: KEY,
      }),
    );
    expect(props.onSaved).toHaveBeenCalledWith("2026-12-07");
    expect(props.onClose).toHaveBeenCalled();
  });

  it("refuses a zero amount and an empty description without a request", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("one-off-save"));
    expect(
      screen.getByText("Informe um valor entre R$ 0,01 e R$ 9.999.999,99"),
    ).toBeInTheDocument();
    expect(screen.getByText("Informe uma descrição de até 140 caracteres")).toBeInTheDocument();
    expect(props.save).not.toHaveBeenCalled();
  });

  it("keeps the same key across the retries of one opening, and what was typed (BR2.4)", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({
        ok: false,
        message: "Algo deu errado. Tente de novo.",
        correlationId: "c-2",
      })
      .mockResolvedValueOnce({ ok: true, receivedOn: "2026-12-07" });
    const props = setup({ save });
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.type(screen.getByTestId("one-off-description-input"), "Venda");
    await userEvent.click(screen.getByTestId("one-off-save"));
    expect(await screen.findByTestId("one-off-error")).toHaveTextContent("continua aqui");
    await userEvent.click(screen.getByTestId("one-off-retry"));
    expect(await screen.findByTestId("one-off-error")).toHaveTextContent("Código: c-2");
    await userEvent.click(screen.getByTestId("one-off-retry"));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(save).toHaveBeenCalledTimes(3);
    expect(new Set(save.mock.calls.map(([draft]) => draft.idempotencyKey))).toEqual(new Set([KEY]));
    expect(props.newKey).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("amount-input")).toHaveValue("50,00");
  });

  it("shows a field the server refuses next to it", async () => {
    const save = vi.fn(async () => ({
      ok: false as const,
      message: "Escolha uma data entre 01/01/2000 e hoje",
      field: "date" as const,
    }));
    setup({ save, month: "2026-10" });
    expect(screen.getByTestId("one-off-date-input")).toHaveValue("2026-10-01");
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.type(screen.getByTestId("one-off-description-input"), "Venda");
    await userEvent.click(screen.getByTestId("one-off-save"));
    await waitFor(() =>
      expect(screen.getByTestId("one-off-date-input")).toHaveAttribute("aria-invalid", "true"),
    );
  });
});

// Intent 261214, U4 (FR6.5): the common Sheet, two levels up, over the entries of the month.
describe("OneOffIncomeForm on the common Sheet (FR6.5)", () => {
  it("is the sheet named Entrada avulsa, on level 2, with Salvar in apricot at its foot", () => {
    setup();
    const dialog = expectOnSheet({
      name: "Entrada avulsa",
      testId: "one-off-dialog",
      level: 2,
      action: "one-off-save",
    });
    expect(dialog.className).toContain("var(--layer-sheet)_+_40");
    expect(screen.getByTestId("one-off-date-input")).toHaveFocus();
  });

  it("puts a failure right above Salvar and keeps what was typed", async () => {
    setup({ save: vi.fn(async () => ({ ok: false as const, message: "Falhou." })) });
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.type(screen.getByTestId("one-off-description-input"), "Venda");
    await userEvent.click(screen.getByTestId("one-off-save"));
    const error = await screen.findByTestId("one-off-error");
    expect(screen.getByTestId("one-off-dialog-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("one-off-save"))).toBe(true);
    expect(screen.getByTestId("one-off-description-input")).toHaveValue("Venda");
  });

  it("closes with Cancelar, at the foot", async () => {
    const props = setup();
    expect(screen.getByTestId("one-off-dialog-footer")).toContainElement(
      screen.getByTestId("one-off-cancel"),
    );
    await userEvent.click(screen.getByTestId("one-off-cancel"));
    expect(props.onClose).toHaveBeenCalled();
  });
});
