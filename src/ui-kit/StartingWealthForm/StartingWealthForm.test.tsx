// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnSheet } from "@/testing/sheet-expectations";
import {
  changeWarning,
  MAX_WEALTH_CENTS,
  SAVINGS_HINT,
  StartingWealthForm,
  type StartingWealthFormProps,
  WEALTH_NEGATIVE,
  WEALTH_REQUIRED,
  WEALTH_TOO_LARGE,
  wealthProblem,
} from "./StartingWealthForm";

// Intent 261206, U4 (R3, F3, BR1.1 to BR1.4): the field in reais, the warning of a change and the
// text of the start month.
function setup(overrides: Partial<StartingWealthFormProps> = {}) {
  const props: StartingWealthFormProps = {
    current: null,
    save: vi.fn(async () => ({ ok: true as const })),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<StartingWealthForm {...props} />);
  return props;
}

describe("StartingWealthForm", () => {
  it("first time: says the balance starts this month and saves the integer cents (BR1.2)", async () => {
    const props = setup();
    expect(screen.getByRole("dialog", { name: "Patrimônio" })).toBeInTheDocument();
    expect(screen.getByTestId("starting-wealth-hint")).toHaveTextContent(
      "Seu saldo começa neste mês, com este valor. Dívidas entram como gastos.",
    );
    await userEvent.type(screen.getByTestId("amount-input"), "1000000");
    await userEvent.click(screen.getByTestId("starting-wealth-save"));
    await waitFor(() => expect(props.save).toHaveBeenCalledWith(1_000_000));
    expect(props.onSaved).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
  });

  it("a change warns that every month since the start changes (BR1.4)", () => {
    setup({ current: { amountCents: 1_000_000, startMonth: "2026-12" } });
    expect(screen.getByTestId("amount-input")).toHaveValue("10.000,00");
    expect(screen.getByTestId("amount-input")).toHaveAccessibleDescription(
      `Mudar o patrimônio muda o saldo de todos os meses desde dezembro de 2026. ${SAVINGS_HINT}`,
    );
  });

  it("says, on the first time and on a change, that the boxes are not counted (intent 261206, U6; BR1.3, F9)", () => {
    setup();
    expect(screen.getByTestId("starting-wealth-savings-hint")).toHaveTextContent(
      "Não conte o que está nas caixinhas: elas entram no patrimônio total.",
    );
    expect(screen.getByTestId("amount-input")).toHaveAccessibleDescription(
      `Seu saldo começa neste mês, com este valor. Dívidas entram como gastos. ${SAVINGS_HINT}`,
    );
  });

  it("an empty field shows its error tied to it and sends nothing", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("starting-wealth-save"));
    expect(screen.getByTestId("starting-wealth-field-error")).toHaveTextContent(WEALTH_REQUIRED);
    expect(screen.getByTestId("amount-input")).toHaveAttribute("aria-invalid", "true");
    expect(props.save).not.toHaveBeenCalled();
  });

  it("a server refusal of the value goes to the field; another failure offers [Tentar de novo]", async () => {
    const save = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, message: WEALTH_NEGATIVE, field: "amount" })
      .mockResolvedValueOnce({ ok: false, message: "Não deu certo.", correlationId: "c-9" })
      .mockResolvedValueOnce({ ok: true });
    const props = setup({ save });
    await userEvent.type(screen.getByTestId("amount-input"), "500");
    await userEvent.click(screen.getByTestId("starting-wealth-save"));
    expect(await screen.findByTestId("starting-wealth-field-error")).toHaveTextContent(
      WEALTH_NEGATIVE,
    );
    await userEvent.click(screen.getByTestId("starting-wealth-save"));
    expect(await screen.findByTestId("starting-wealth-error")).toHaveTextContent(
      "Não deu certo. Código: c-9",
    );
    // The typed value stays.
    expect(screen.getByTestId("amount-input")).toHaveValue("5,00");
    await userEvent.click(screen.getByTestId("starting-wealth-retry"));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
  });

  it("[Cancelar] closes without saving", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("starting-wealth-cancel"));
    expect(props.onClose).toHaveBeenCalled();
    expect(props.save).not.toHaveBeenCalled();
  });
});

describe("wealthProblem (BR1.1)", () => {
  it("refuses a negative value, an empty field and anything above the limit", () => {
    expect(wealthProblem("-10", 1_000)).toBe(WEALTH_NEGATIVE);
    expect(wealthProblem("  ", 0)).toBe(WEALTH_REQUIRED);
    expect(wealthProblem("x", MAX_WEALTH_CENTS + 1)).toBe(WEALTH_TOO_LARGE);
    expect(wealthProblem("0,00", 0)).toBeUndefined();
    expect(wealthProblem("99.999.999,99", MAX_WEALTH_CENTS)).toBeUndefined();
    expect(changeWarning("2026-01")).toContain("janeiro de 2026");
  });
});

// Intent 261214, U4 (FR6.5): the common Sheet, one level up, with Salvar at its foot.
describe("StartingWealthForm on the common Sheet (FR6.5)", () => {
  it("is the sheet named Patrimônio, on level 1, with Salvar in apricot at its foot", () => {
    setup();
    expectOnSheet({
      name: "Patrimônio",
      testId: "starting-wealth-dialog",
      level: 1,
      action: "starting-wealth-save",
    });
    expect(screen.getByTestId("amount-input")).toHaveFocus();
    expect(screen.getByTestId("starting-wealth-dialog-body")).toContainElement(
      screen.getByTestId("starting-wealth-hint"),
    );
  });

  it("puts a failure right above Salvar and keeps the value", async () => {
    setup({ save: vi.fn(async () => ({ ok: false as const, message: "Falhou." })) });
    await userEvent.type(screen.getByTestId("amount-input"), "10000");
    await userEvent.click(screen.getByTestId("starting-wealth-save"));
    const error = await screen.findByTestId("starting-wealth-error");
    expect(screen.getByTestId("starting-wealth-dialog-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("starting-wealth-save"))).toBe(true);
    expect(screen.getByTestId("amount-input")).toHaveValue("100,00");
  });
});
