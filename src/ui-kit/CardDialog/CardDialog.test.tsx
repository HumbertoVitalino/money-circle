// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CardDialog, type CardDialogProps, dayProblem, nameProblem } from "./CardDialog";

// Intent 261214, U4 (FR6.5): the card dialog is the common Sheet, one level up, with the same
// title, fields, messages and data-testid as before.

function setup(overrides: Partial<CardDialogProps<string>> = {}) {
  const props: CardDialogProps<string> = {
    title: "Novo cartão",
    save: vi.fn(async () => ({ ok: true as const, value: "c1" })),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<CardDialog<string> {...props} />);
  return props;
}

describe("CardDialog on the Sheet (FR6.5)", () => {
  it("is a dialog named by its title, on level 1, with the fields in the body", () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: "Novo cartão" });
    expect(dialog).toHaveAttribute("data-testid", "card-dialog");
    expect(dialog).toHaveAttribute("data-stack-level", "1");
    expect(screen.getByTestId("card-dialog-body")).toContainElement(
      screen.getByTestId("card-name-input"),
    );
    expect(screen.getByTestId("card-name-input")).toHaveFocus();
  });

  it("keeps the main action at the foot, in apricot, and saves the trimmed draft", async () => {
    const props = setup();
    const footer = screen.getByTestId("card-dialog-footer");
    expect(footer).toContainElement(screen.getByTestId("card-save"));
    expect(screen.getByTestId("card-save")).toHaveClass("bg-accent");
    await userEvent.type(screen.getByTestId("card-name-input"), "  Nubank ");
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "5");
    await userEvent.click(screen.getByTestId("card-save"));
    await waitFor(() => expect(props.save).toHaveBeenCalledWith({ name: "Nubank", closingDay: 5 }));
    expect(props.onSaved).toHaveBeenCalledWith("c1");
    expect(props.onClose).toHaveBeenCalled();
  });

  it("shows the same validation messages and does not save", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("card-save"));
    expect(await screen.findByText("Informe um nome")).toBeInTheDocument();
    expect(screen.getByText("Informe um dia entre 1 e 31")).toBeInTheDocument();
    expect(props.save).not.toHaveBeenCalled();
  });

  it("puts a failure above the main action and keeps what was typed", async () => {
    setup({
      save: vi.fn(async () => ({ ok: false as const, message: "Falhou.", correlationId: "x1" })),
      initial: { name: "Inter", closingDay: 10 },
    });
    await userEvent.click(screen.getByTestId("card-save"));
    const error = await screen.findByTestId("card-dialog-error");
    expect(error).toHaveTextContent("Falhou. Código: x1");
    expect(screen.getByTestId("card-dialog-footer")).toContainElement(error);
    // The message comes before the action in the foot.
    expect(
      error.compareDocumentPosition(screen.getByTestId("card-save")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByTestId("card-name-input")).toHaveValue("Inter");
  });

  it("closes with Cancelar and with Esc", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("card-cancel"));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("keeps the validation rules of the fields", () => {
    expect(nameProblem("   ")).toBe("Informe um nome");
    expect(nameProblem("a".repeat(41))).toBe("Use até 40 caracteres");
    expect(nameProblem("Nubank")).toBeUndefined();
    expect(dayProblem("0")).toBe("Informe um dia entre 1 e 31");
    expect(dayProblem("31")).toBeUndefined();
  });
});
