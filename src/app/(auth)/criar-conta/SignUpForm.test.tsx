// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { AuthAction, AuthFormState } from "../auth-state";
import { SignUpForm } from "./SignUpForm";

const sent: AuthFormState = {
  status: "sent",
  message: "Enviamos um link de confirmação para o seu email",
  values: { email: "ana@exemplo.com", displayName: "Ana" },
};

const LEGAL = {
  policy: {
    title: "Política de privacidade",
    href: "/politica-de-privacidade",
    blocks: [{ type: "p" as const, content: [{ text: "Texto da política.", strong: false }] }],
  },
  terms: {
    title: "Termos de uso",
    href: "/termos-de-uso",
    blocks: [{ type: "p" as const, content: [{ text: "Texto dos termos.", strong: false }] }],
  },
};

describe("SignUpForm, intent 261214 (FR6.1, FR6.2)", () => {
  it("has Criar conta as the one apricot action and the way to Entrar as text", () => {
    render(<SignUpForm signUpAction={vi.fn()} resendAction={vi.fn()} {...LEGAL} />);
    expectOnlyAccent("signup-submit");
    const link = screen.getByRole("link", { name: "Entrar" });
    expect(link).toHaveAttribute("href", "/entrar");
    expect(link).toHaveClass("text-accent-ink", "underline");
    expect(screen.getByRole("heading", { level: 1, name: "Criar conta" })).toHaveClass(
      "type-section",
    );
  });
});

describe("SignUpForm acceptance (U7, BR21.1, BR21.2)", () => {
  it("sends accepted only when the box is ticked", async () => {
    const signUpAction = vi.fn<AuthAction>(async () => sent);
    render(<SignUpForm signUpAction={signUpAction} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.type(screen.getByLabelText("Como você quer ser chamado?"), "Ana");
    await userEvent.click(screen.getByTestId("signup-acceptance-box"));
    await userEvent.click(screen.getByTestId("signup-submit"));
    await screen.findByTestId("signup-sent");
    expect(signUpAction.mock.calls[0]?.[1].get("accepted")).toBe("on");
  });

  it("shows the server's acceptance error tied to the box", async () => {
    const signUpAction = vi.fn<AuthAction>(async () => ({
      status: "invalid",
      message: undefined,
      fieldErrors: {
        accepted: "Para criar a conta, aceite a política de privacidade e os termos de uso.",
      },
      values: { email: "ana@exemplo.com", displayName: "Ana" },
    }));
    render(<SignUpForm signUpAction={signUpAction} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.click(screen.getByTestId("signup-submit"));
    const error = await screen.findByTestId("signup-acceptance-error");
    expect(signUpAction.mock.calls[0]?.[1].get("accepted")).toBeNull();
    expect(screen.getByTestId("signup-acceptance-box")).toHaveAttribute(
      "aria-describedby",
      error.id,
    );
  });

  it("opens the policy over the form, keeping what was typed", async () => {
    render(<SignUpForm signUpAction={vi.fn()} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.click(screen.getByTestId("signup-acceptance-policy-link"));
    expect(await screen.findByTestId("signup-acceptance-policy-dialog")).toHaveTextContent(
      "Texto da política.",
    );
    await userEvent.click(screen.getByTestId("signup-acceptance-policy-close"));
    expect(screen.getByLabelText("Email")).toHaveValue("ana@exemplo.com");
  });
});

describe("SignUpForm (F1, BR1.1–BR1.3)", () => {
  it("validates each field when leaving it, keeping what was typed", async () => {
    render(<SignUpForm signUpAction={vi.fn()} resendAction={vi.fn()} {...LEGAL} />);
    const email = screen.getByLabelText("Email");
    await userEvent.type(email, "ana@");
    await userEvent.tab();
    expect(screen.getByText("Digite um email válido")).toBeInTheDocument();
    expect(email).toHaveValue("ana@");
    expect(email).toHaveAttribute("aria-invalid", "true");

    await userEvent.type(screen.getByLabelText("Senha"), "curta");
    await userEvent.tab();
    expect(
      screen.getByText("A senha precisa ter pelo menos 8 caracteres, com letras e números"),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Como você quer ser chamado?"));
    await userEvent.tab();
    expect(screen.getByText("Diga como você quer ser chamado")).toBeInTheDocument();
  });

  it("does not validate at each key, only when leaving the field", async () => {
    render(<SignUpForm signUpAction={vi.fn()} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana");
    expect(screen.queryByText("Digite um email válido")).not.toBeInTheDocument();
  });

  it("sends the three fields and shows the same answer for any email (BR1.4)", async () => {
    const signUpAction = vi.fn<AuthAction>(async () => sent);
    render(<SignUpForm signUpAction={signUpAction} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.type(screen.getByLabelText("Como você quer ser chamado?"), "Ana");
    await userEvent.click(screen.getByTestId("signup-submit"));

    expect(await screen.findByTestId("signup-sent")).toHaveTextContent(
      "Enviamos um link de confirmação para o seu email",
    );
    const form = signUpAction.mock.calls[0]?.[1];
    expect(form?.get("email")).toBe("ana@exemplo.com");
    expect(form?.get("password")).toBe("senha123");
    expect(form?.get("displayName")).toBe("Ana");
    expect(screen.getByTestId("resend-link")).toHaveTextContent("Reenviar link");
    expect(screen.getByTestId("go-sign-in")).toHaveAttribute("href", "/entrar");
  });

  it("shows the server message and keeps the fields when sending fails", async () => {
    const signUpAction = vi.fn<AuthAction>(async () => ({
      status: "email_failed",
      message: "Não foi possível enviar o email agora. Tente reenviar em alguns minutos.",
      values: { email: "ana@exemplo.com", displayName: "Ana" },
    }));
    render(<SignUpForm signUpAction={signUpAction} resendAction={vi.fn()} {...LEGAL} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.type(screen.getByLabelText("Como você quer ser chamado?"), "Ana");
    await userEvent.click(screen.getByTestId("signup-submit"));
    expect(await screen.findByTestId("signup-message")).toHaveTextContent(
      "Não foi possível enviar o email agora.",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("ana@exemplo.com");
    expect(screen.getByLabelText("Senha")).toHaveValue("senha123");
  });

  it("resends the link with the typed email", async () => {
    const resendAction = vi.fn<AuthAction>(async () => ({
      status: "resent",
      message: "Enviamos um novo link para o seu email.",
      values: { email: "ana@exemplo.com" },
    }));
    render(
      <SignUpForm
        signUpAction={vi.fn<AuthAction>(async () => sent)}
        resendAction={resendAction}
        {...LEGAL}
      />,
    );
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha123");
    await userEvent.type(screen.getByLabelText("Como você quer ser chamado?"), "Ana");
    await userEvent.click(screen.getByTestId("signup-submit"));
    await userEvent.click(await screen.findByTestId("resend-link"));
    expect(await screen.findByTestId("resend-message")).toHaveTextContent(
      "Enviamos um novo link para o seu email.",
    );
    expect(resendAction.mock.calls[0]?.[1].get("email")).toBe("ana@exemplo.com");
  });
});
