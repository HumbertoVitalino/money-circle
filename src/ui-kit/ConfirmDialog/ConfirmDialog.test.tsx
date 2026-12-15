// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

// interaction-spec.md "ConfirmDialog", NFR8.3: alertdialog, focus on "Cancelar", Esc cancels,
// loading label while sending and the error inside the dialog.
function setup(onConfirm = vi.fn(async (): Promise<string | null> => null)) {
  const onClose = vi.fn();
  render(
    <ConfirmDialog
      open
      title="Apagar Casa?"
      impact="Isso apaga 42 lançamentos e tira o acesso de 2 membros."
      confirmLabel="Apagar"
      loadingLabel="Apagando…"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  return { onConfirm, onClose };
}

describe("ConfirmDialog", () => {
  it("is an alertdialog named by its title, describing the impact, with the focus on Cancelar", async () => {
    setup();
    const dialog = await screen.findByRole("alertdialog", { name: "Apagar Casa?" });
    expect(dialog).toHaveAccessibleDescription(
      "Isso apaga 42 lançamentos e tira o acesso de 2 membros.",
    );
    await waitFor(() => expect(screen.getByTestId("confirm-dialog-cancel")).toHaveFocus());
  });

  it("cancels with Escape without confirming", async () => {
    const { onConfirm, onClose } = setup();
    await screen.findByRole("alertdialog");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows the loading label while sending, then closes", async () => {
    let finish: (value: string | null) => void = () => {};
    const { onClose } = setup(
      vi.fn(() => new Promise<string | null>((resolve) => (finish = resolve))),
    );
    await userEvent.click(await screen.findByTestId("confirm-dialog-confirm"));
    expect(screen.getByTestId("confirm-dialog-confirm")).toHaveTextContent("Apagando…");
    expect(screen.getByTestId("confirm-dialog-confirm")).toBeDisabled();
    finish(null);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("keeps the dialog open with the error inside when the action fails", async () => {
    const { onClose } = setup(vi.fn(async () => "Só a dona do organizador pode fazer isso."));
    await userEvent.click(await screen.findByTestId("confirm-dialog-confirm"));
    expect(await screen.findByTestId("confirm-dialog-error")).toHaveTextContent(
      "Só a dona do organizador pode fazer isso.",
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("rises like the sheets, on their layer, with the card corners and the hand-lettered title (U3, FR9.1)", async () => {
    setup();
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveClass("motion-sheet", "rounded-card", "z-(--layer-sheet)");
    expect(dialog).toHaveAttribute("data-state", "open");
    expect(screen.getByTestId("confirm-dialog-overlay")).toHaveClass(
      "motion-overlay",
      "bg-overlay",
      "z-[calc(var(--layer-sheet)_-_10)]",
    );
    expect(screen.getByRole("heading", { name: "Apagar Casa?" })).toHaveClass("type-section");
  });

  it("shows a network failure as the generic message", async () => {
    setup(
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await userEvent.click(await screen.findByTestId("confirm-dialog-confirm"));
    expect(await screen.findByTestId("confirm-dialog-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
  });
});
