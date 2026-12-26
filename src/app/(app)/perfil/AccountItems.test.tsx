// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { DeleteAccountItem, FeedbackItem, SignOutItem, ThemeItem } from "./AccountItems";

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
    const button = screen.getByRole("button", { name: "Sair" });
    // Intent 261214, U4 (FR6.2): outlined, never the apricot action of the screen.
    expect(button).toHaveClass("border-foreground");
    expect(button).not.toHaveClass("bg-accent");
    await userEvent.click(button);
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

  it("Tema keeps the choice through the action, the same of the theme button (FR4.4)", async () => {
    const setThemeAction = vi.fn(async () => ({
      ok: true as const,
      value: { theme: "dark" as const },
    }));
    render(
      <ThemeProvider initial="automatic" save={setThemeAction} formAction={async () => undefined}>
        <ThemeToggle />
        <ThemeItem />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    await waitFor(() => expect(setThemeAction).toHaveBeenCalledWith({ theme: "dark" }));
    expect(screen.getByRole("button", { name: "Usar tema claro" })).toBeInTheDocument();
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

describe("Enviar sugestão ou relatar problema (intent 261213, FR6)", () => {
  it("opens the mail app to contato@orcabeto.com.br with the subject filled in", () => {
    render(<FeedbackItem />);
    const link = screen.getByRole("link", { name: "Enviar sugestão ou relatar problema" });
    const href = link.getAttribute("href") ?? "";
    expect(href).toBe(
      "mailto:contato@orcabeto.com.br?subject=Sugest%C3%A3o%20ou%20problema%20no%20Or%C3%A7abeto",
    );
    const url = new URL(href);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("contato@orcabeto.com.br");
    expect(url.searchParams.get("subject")).toBe("Sugestão ou problema no Orçabeto");
  });

  it("carries nothing of the person: no body, no other field", () => {
    render(<FeedbackItem />);
    const url = new URL(screen.getByTestId("profile-feedback").getAttribute("href") ?? "");
    expect([...url.searchParams.keys()]).toEqual(["subject"]);
    expect(url.href).not.toMatch(/body=|cc=|bcc=|[0-9a-f]{8}-[0-9a-f]{4}/i);
  });

  it("is a plain link that sends nothing through the app", () => {
    render(<FeedbackItem />);
    const link = screen.getByTestId("profile-feedback");
    expect(link.tagName).toBe("A");
    expect(link.closest("form")).toBeNull();
    expect(link).not.toHaveAttribute("target");
  });
});
