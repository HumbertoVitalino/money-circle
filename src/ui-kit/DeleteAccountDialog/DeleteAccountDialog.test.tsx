// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DELETE_IMPACT, DeleteAccountDialog } from "./DeleteAccountDialog";

// F8; BR21.16; NFR8.7: destructive ConfirmDialog, enabled only with EXCLUIR typed.
async function open(onDelete = vi.fn(async (): Promise<string | null> => null)) {
  render(<DeleteAccountDialog onDelete={onDelete} />);
  await userEvent.click(screen.getByTestId("delete-account-open"));
  await screen.findByRole("alertdialog", { name: "Excluir sua conta?" });
  return { onDelete, confirm: screen.getByTestId("delete-account-dialog-confirm") };
}

describe("DeleteAccountDialog", () => {
  it("opens an alertdialog with what is deleted and what stays", async () => {
    await open();
    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(DELETE_IMPACT);
    expect(screen.getByLabelText("Digite EXCLUIR para confirmar")).toHaveValue("");
  });

  it("keeps Excluir conta disabled until EXCLUIR is typed exactly", async () => {
    const { confirm } = await open();
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Digite EXCLUIR para confirmar"), "excluir");
    expect(confirm).toBeDisabled();
    await userEvent.clear(screen.getByLabelText("Digite EXCLUIR para confirmar"));
    await userEvent.type(screen.getByLabelText("Digite EXCLUIR para confirmar"), "  EXCLUIR ");
    expect(confirm).toBeEnabled();
  });

  it("sends the typed confirmation and shows Excluindo… while it runs", async () => {
    let finish: (value: string | null) => void = () => {};
    const onDelete = vi.fn(
      () => new Promise<string | null>((resolve) => (finish = resolve)),
    );
    const { confirm } = await open(onDelete);
    await userEvent.type(screen.getByLabelText("Digite EXCLUIR para confirmar"), "EXCLUIR");
    await userEvent.click(confirm);
    expect(onDelete).toHaveBeenCalledWith("EXCLUIR");
    expect(confirm).toHaveTextContent("Excluindo…");
    expect(confirm).toBeDisabled();
    finish(null);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps the dialog open with the message and the focus on the button after a failure", async () => {
    const { confirm } = await open(
      vi.fn(async () => "Não foi possível excluir sua conta. Nada foi apagado. Tente de novo."),
    );
    await userEvent.type(screen.getByLabelText("Digite EXCLUIR para confirmar"), "EXCLUIR");
    await userEvent.click(confirm);
    expect(await screen.findByTestId("delete-account-dialog-error")).toHaveTextContent(
      "Nada foi apagado.",
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await waitFor(() => expect(confirm).toHaveFocus());
  });

  it("cancels with Escape, clearing the field, and returns the focus to the trigger", async () => {
    const { onDelete } = await open();
    await userEvent.type(screen.getByLabelText("Digite EXCLUIR para confirmar"), "EXCL");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("delete-account-open")).toHaveFocus());
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("delete-account-open"));
    expect(await screen.findByLabelText("Digite EXCLUIR para confirmar")).toHaveValue("");
  });

  it("does not send when Enter is pressed without the confirmation", async () => {
    const { onDelete } = await open();
    screen.getByLabelText("Digite EXCLUIR para confirmar").focus();
    await userEvent.keyboard("{Enter}");
    expect(onDelete).not.toHaveBeenCalled();
  });
});
