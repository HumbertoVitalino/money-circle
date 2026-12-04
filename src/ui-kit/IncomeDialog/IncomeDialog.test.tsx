// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  CONSENT_LABEL,
  centsText,
  DEDUCTION_TEXT,
  IncomeDialog,
  type IncomeDialogProps,
} from "./IncomeDialog";

// F1, BR20.3–BR20.6, BR20.11, NFR8.6, NFR9.27: the income dialog.

function setup(overrides: Partial<IncomeDialogProps> = {}) {
  const props: IncomeDialogProps = {
    open: true,
    onClose: vi.fn(),
    monthName: "dezembro",
    initialCents: null,
    suggested: false,
    visibility: "proportion",
    needsConsent: false,
    deductionWarning: false,
    changeWarning: null,
    frozenReason: null,
    save: vi.fn(async () => ({ ok: true as const })),
    onSaved: vi.fn(),
    ...overrides,
  };
  render(<IncomeDialog {...props} />);
  return props;
}

describe("IncomeDialog (T8)", () => {
  it("opens with the previous month's income to confirm (AC5.2.1) and saves it", async () => {
    const props = setup({ initialCents: 600_000, suggested: true });
    expect(screen.getByRole("heading", { name: "Renda de dezembro" })).toBeInTheDocument();
    expect(screen.getByTestId("amount-input")).toHaveValue("6.000,00");
    expect(screen.getByTestId("income-hint")).toHaveTextContent("Sugestão");
    await userEvent.click(screen.getByTestId("income-save"));
    expect(props.save).toHaveBeenCalledWith({
      amountCents: 600_000,
      visibility: "proportion",
      acceptConsent: false,
    });
    expect(props.onSaved).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
  });

  it("keeps Salvar disabled with R$ 0,00 (AC5.1.4)", async () => {
    setup();
    expect(screen.getByTestId("income-save")).toBeDisabled();
    await userEvent.type(screen.getByTestId("amount-input"), "0,00");
    expect(screen.getByTestId("income-save")).toBeDisabled();
    expect(screen.getByTestId("income-hint")).toHaveTextContent("Informe uma renda maior que zero");
  });

  it("asks the consent on the first income, with the visibility in labelled radio buttons (BR20.5, BR20.6)", async () => {
    const props = setup({ needsConsent: true, deductionWarning: true });
    expect(screen.getByRole("radio", { name: "Só a proporção" })).toBeChecked();
    expect(
      screen.getByRole("group", { name: "Quem vê o valor da sua renda" }),
    ).toHaveAccessibleDescription(DEDUCTION_TEXT);
    await userEvent.type(screen.getByTestId("amount-input"), "4000");
    await userEvent.click(screen.getByRole("radio", { name: "O valor" }));
    await userEvent.click(screen.getByTestId("income-save"));
    expect(screen.getByTestId("income-error")).toHaveTextContent(
      "Marque a concordância para salvar",
    );
    expect(props.save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("checkbox", { name: CONSENT_LABEL }));
    await userEvent.click(screen.getByTestId("income-save"));
    expect(props.save).toHaveBeenCalledWith({
      amountCents: 400_000,
      visibility: "amount",
      acceptConsent: true,
    });
  });

  it("warns 'As cotas de outubro vão mudar' before saving a change to a past month (AC5.6.1)", async () => {
    const props = setup({
      monthName: "outubro",
      initialCents: 500_000,
      changeWarning: "As cotas de outubro vão mudar",
    });
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "5500");
    await userEvent.click(screen.getByTestId("income-save"));
    expect(screen.getByTestId("income-change-warning")).toHaveTextContent(
      "As cotas de outubro vão mudar",
    );
    expect(props.save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar e salvar" }));
    expect(props.save).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 550_000 }));
  });

  it("keeps what was typed after a failure and offers Tentar de novo (NFR9.27)", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ ok: true });
    const props = setup({ initialCents: 300_000, suggested: true, save });
    await userEvent.click(screen.getByTestId("income-save"));
    expect(await screen.findByTestId("income-error")).toHaveTextContent("continua aqui");
    expect(screen.getByTestId("amount-input")).toHaveValue("3.000,00");
    await userEvent.click(screen.getByTestId("income-retry"));
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("only the visibility changed: chooses it without saving the income again", async () => {
    const chooseVisibility = vi.fn(async () => ({ ok: true as const }));
    const props = setup({ initialCents: 300_000, chooseVisibility });
    await userEvent.click(screen.getByRole("radio", { name: "O valor" }));
    await userEvent.click(screen.getByTestId("income-save"));
    expect(chooseVisibility).toHaveBeenCalledWith("amount");
    expect(props.save).not.toHaveBeenCalled();
  });

  it("explains why a frozen month no longer changes (BR20.11)", () => {
    setup({ frozenReason: "Esta divisão foi guardada quando um membro saiu e não muda mais" });
    expect(screen.getByTestId("income-frozen")).toHaveTextContent("não muda mais");
    expect(screen.queryByTestId("income-save")).not.toBeInTheDocument();
  });

  it("writes the cents of the field with integer arithmetic", () => {
    expect(centsText(null)).toBe("");
    expect(centsText(5)).toBe("0,05");
    expect(centsText(999_999_999)).toBe("9.999.999,99");
  });
});
