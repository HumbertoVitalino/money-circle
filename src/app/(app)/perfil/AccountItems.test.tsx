// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteAccountItem, SignOutItem, ThemeItem } from "./AccountItems";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

beforeEach(() => replace.mockReset());
afterEach(() => document.documentElement.classList.remove("light", "dark"));

async function typeAndDelete() {
  await userEvent.click(screen.getByTestId("delete-account-open"));
  await userEvent.type(await screen.findByLabelText("Digite EXCLUIR para confirmar"), "EXCLUIR");
  await userEvent.click(screen.getByTestId("delete-account-dialog-confirm"));
}

describe("U7 Perfil items (F6–F8)", () => {
  it("Sair is a button that signs out and goes to Entrar", async () => {
    const signOutAction = vi.fn(async () => ({ ok: true as const, value: null }));
    render(<SignOutItem signOutAction={signOutAction} />);
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar"));
  });

  it("Sair shows the message when the action refuses", async () => {
    const signOutAction = vi.fn(async () => ({
      ok: false as const,
      kind: "forbidden" as const,
      message: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
    }));
    render(<SignOutItem signOutAction={signOutAction} />);
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Recarregue a página");
    expect(replace).not.toHaveBeenCalled();
  });

  it("Tema keeps the choice through the action", async () => {
    const setThemeAction = vi.fn(async () => ({
      ok: true as const,
      value: { theme: "dark" as const },
    }));
    render(<ThemeItem theme="automatic" setThemeAction={setThemeAction} />);
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    await waitFor(() => expect(setThemeAction).toHaveBeenCalledWith({ theme: "dark" }));
  });

  it("a finished deletion goes to Entrar with 'Sua conta foi excluída.'", async () => {
    const deleteAccountAction = vi.fn(async () => ({
      ok: true as const,
      value: { deleted: true },
    }));
    render(<DeleteAccountItem deleteAccountAction={deleteAccountAction} />);
    await typeAndDelete();
    expect(deleteAccountAction).toHaveBeenCalledWith({ confirmation: "EXCLUIR" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar?aviso=conta-excluida"));
  });

  it("an account already deleted goes the same way, without a technical error", async () => {
    const deleteAccountAction = vi.fn(async () => ({
      ok: true as const,
      value: { deleted: false },
    }));
    render(<DeleteAccountItem deleteAccountAction={deleteAccountAction} />);
    await typeAndDelete();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar?aviso=conta-excluida"));
  });

  it("a failed deletion keeps the dialog with 'Nada foi apagado.'", async () => {
    const deleteAccountAction = vi.fn(async () => ({
      ok: false as const,
      kind: "unexpected" as const,
      message: "x",
      correlationId: "c",
    }));
    render(<DeleteAccountItem deleteAccountAction={deleteAccountAction} />);
    await typeAndDelete();
    expect(await screen.findByTestId("delete-account-dialog-error")).toHaveTextContent(
      "Nada foi apagado.",
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
