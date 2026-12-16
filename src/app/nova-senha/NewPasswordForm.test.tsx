// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { NewPasswordState } from "./new-password";
import { NewPasswordForm, type SavePasswordAction } from "./NewPasswordForm";

// F4.4; BR1.2, BR21.11.
function setup(answer: NewPasswordState) {
  const saveAction = vi.fn<SavePasswordAction>(async () => answer);
  render(<NewPasswordForm saveAction={saveAction} />);
  return saveAction;
}

describe("NewPasswordForm", () => {
  it("validates the password when leaving the field", async () => {
    setup({ status: "idle" });
    await userEvent.type(screen.getByLabelText("Nova senha"), "curta");
    await userEvent.tab();
    expect(
      screen.getByText("A senha precisa ter pelo menos 8 caracteres, com letras e números"),
    ).toBeInTheDocument();
  });

  it("does not send an invalid password", async () => {
    const saveAction = setup({ status: "idle" });
    await userEvent.type(screen.getByLabelText("Nova senha"), "semnumero");
    await userEvent.click(screen.getByTestId("new-password-submit"));
    expect(saveAction).not.toHaveBeenCalled();
  });

  it("sends a valid password", async () => {
    const saveAction = setup({ status: "saved", message: "Senha alterada." });
    await userEvent.type(screen.getByLabelText("Nova senha"), "novaSenha1");
    await userEvent.click(screen.getByTestId("new-password-submit"));
    expect(saveAction.mock.calls[0]?.[1].get("password")).toBe("novaSenha1");
  });

  it("shows the provider's answer for the same password under the field", async () => {
    setup({
      status: "invalid",
      fieldErrors: { password: "Escolha uma senha diferente da atual." },
    });
    await userEvent.type(screen.getByLabelText("Nova senha"), "novaSenha1");
    await userEvent.click(screen.getByTestId("new-password-submit"));
    expect(await screen.findByText("Escolha uma senha diferente da atual.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("aria-invalid", "true");
  });

  it("offers Entrar when the recovery session ended", async () => {
    setup({
      status: "unauthenticated",
      message: "Sua sessão terminou. Entre de novo para continuar.",
    });
    await userEvent.type(screen.getByLabelText("Nova senha"), "novaSenha1");
    await userEvent.click(screen.getByTestId("new-password-submit"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sua sessão terminou.");
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
    // Intent 261214 (FR6.2): the way out is text, and Salvar is still the only apricot.
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveClass("text-accent-ink");
    expectOnlyAccent("new-password-submit");
  });
});
