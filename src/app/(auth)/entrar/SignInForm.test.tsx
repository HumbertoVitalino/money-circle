// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnlyAccent } from "@/testing/sheet-expectations";
import type { AuthAction } from "../auth-state";
import { GoogleSignIn, SignInForm } from "./SignInForm";

describe("SignInForm (F3, BR1.5, BR1.7)", () => {
  it("shows the same message for any wrong credential and keeps the email", async () => {
    const signInAction = vi.fn<AuthAction>(async () => ({
      status: "wrong_credentials",
      message: "Email ou senha incorretos.",
      values: { email: "ana@exemplo.com" },
    }));
    render(<SignInForm signInAction={signInAction} resendAction={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "errada123");
    await userEvent.click(screen.getByTestId("signin-submit"));
    expect(await screen.findByTestId("signin-message")).toHaveTextContent(
      "Email ou senha incorretos.",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("ana@exemplo.com");
    expect(screen.queryByTestId("resend-link")).not.toBeInTheDocument();
  });

  it("offers Reenviar link for an unconfirmed email (AC1.1.2)", async () => {
    const signInAction = vi.fn<AuthAction>(async () => ({
      status: "unconfirmed",
      message: "Confirme seu email para entrar.",
      values: { email: "ana@exemplo.com" },
    }));
    const resendAction = vi.fn<AuthAction>(async () => ({
      status: "resent",
      message: "ok",
      values: { email: "" },
    }));
    render(<SignInForm signInAction={signInAction} resendAction={resendAction} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.click(screen.getByTestId("signin-submit"));
    expect(await screen.findByTestId("signin-message")).toHaveTextContent(
      "Confirme seu email para entrar.",
    );
    await userEvent.click(screen.getByTestId("resend-link"));
    expect(resendAction.mock.calls[0]?.[1].get("email")).toBe("ana@exemplo.com");
  });

  it("validates the email when leaving the field", async () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana");
    await userEvent.tab();
    expect(screen.getByText("Digite um email válido")).toBeInTheDocument();
  });

  it("explains an expired or used link and offers to resend it", () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} linkNotice="invalido" />);
    expect(screen.getByTestId("link-notice")).toHaveTextContent("Este link não vale mais.");
    expect(screen.getByTestId("resend-link")).toBeInTheDocument();
  });

  it("says when the confirmation could not be checked now", () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} linkNotice="indisponivel" />);
    expect(screen.getByTestId("link-notice")).toHaveTextContent(
      "Não foi possível confirmar agora.",
    );
  });
});

describe("SignInForm, U7 (F2, F4.1; BR21.20)", () => {
  it("shows a fixed notice chosen by the page", () => {
    render(
      <SignInForm signInAction={vi.fn()} resendAction={vi.fn()} notice="Sua conta foi excluída." />,
    );
    expect(screen.getByTestId("signin-notice")).toHaveTextContent("Sua conta foi excluída.");
  });

  it("takes the typed email to T2 through this tab's storage, not the address", async () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    const link = screen.getByTestId("forgot-password");
    expect(link).toHaveAttribute("href", "/recuperar-senha");
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    expect(sessionStorage.getItem("orcabeto:recovery-email")).toBe("ana@exemplo.com");
    sessionStorage.clear();
  });

  it("starts Google with a POST form to /auth/google", () => {
    render(<GoogleSignIn />);
    const form = screen.getByTestId("google-form");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/auth/google");
    expect(screen.getByRole("button", { name: "Entrar com Google" })).toBeInTheDocument();
  });
});

describe("SignInForm, intent 261214 (FR6.1, FR6.2; mockups.md 'Entrar e criar conta')", () => {
  it("has Entrar in apricot, Google as an outline and the two links as text", () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} />);
    expectOnlyAccent("signin-submit");
    expect(screen.getByTestId("google-sign-in")).toHaveClass("border-foreground", "bg-transparent");
    expect(screen.getByTestId("forgot-password")).toHaveClass("text-accent-ink");
    expect(screen.getByTestId("go-sign-up")).toHaveClass("text-accent-ink", "underline");
    expect(screen.getByTestId("go-sign-up")).toHaveAttribute("href", "/criar-conta");
  });

  it("goes from Entrar to Google, then to Esqueci minha senha and Criar conta, never a form in a form", () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} />);
    const order = ["signin-submit", "google-sign-in", "forgot-password", "go-sign-up"].map((id) =>
      screen.getByTestId(id),
    );
    for (let i = 1; i < order.length; i += 1) {
      expect(comesBefore(order[i - 1]!, order[i]!)).toBe(true);
    }
    expect(document.querySelector("form form")).toBeNull();
    expect(screen.getByTestId("signin-form")).not.toContainElement(
      screen.getByTestId("google-sign-in"),
    );
  });

  it("keeps Entrar as the only apricot when it offers Reenviar link", () => {
    render(<SignInForm signInAction={vi.fn()} resendAction={vi.fn()} linkNotice="invalido" />);
    expectOnlyAccent("signin-submit");
    expect(screen.getByTestId("resend-link")).toHaveClass("border-foreground");
  });
});
