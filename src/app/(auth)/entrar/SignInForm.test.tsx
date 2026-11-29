// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AuthAction } from "../auth-state";
import { SignInForm } from "./SignInForm";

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
