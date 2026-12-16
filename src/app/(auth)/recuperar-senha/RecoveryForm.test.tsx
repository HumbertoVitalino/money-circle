// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { rememberRecoveryEmail } from "../recovery-email";
import type { RecoveryFormState } from "./recovery-handlers";
import { type RecoveryAction, RecoveryForm } from "./RecoveryForm";

// T2 (F4; BR21.9, BR21.20).
const SENT = "Se houver uma conta com este email, enviamos um link para criar uma nova senha.";
const sent = (email: string): RecoveryFormState => ({
  status: "sent",
  message: SENT,
  values: { email },
});

afterEach(() => sessionStorage.clear());

describe("RecoveryForm (T2)", () => {
  it("has Enviar link in apricot and Voltar para Entrar as text (intent 261214, FR6.2)", () => {
    render(<RecoveryForm requestAction={vi.fn()} />);
    expectOnlyAccent("recovery-submit");
    const back = screen.getByRole("link", { name: "Voltar para Entrar" });
    expect(back).toHaveAttribute("href", "/entrar");
    expect(back).toHaveClass("text-accent-ink");
  });

  it("comes filled with the email typed on T1, read once from this tab and never from the URL", async () => {
    rememberRecoveryEmail("ana@exemplo.com");
    render(<RecoveryForm requestAction={vi.fn()} />);
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveValue("ana@exemplo.com"));
    expect(sessionStorage.length).toBe(0);
  });

  it("opens empty without a remembered email", () => {
    render(<RecoveryForm requestAction={vi.fn()} />);
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("sends the email and shows the same neutral answer", async () => {
    const requestAction = vi.fn<RecoveryAction>(async (_p, form) =>
      sent(String(form.get("email"))),
    );
    render(<RecoveryForm requestAction={requestAction} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.click(screen.getByTestId("recovery-submit"));
    expect(await screen.findByRole("status")).toHaveTextContent(SENT);
    expect(requestAction.mock.calls[0]?.[1].get("email")).toBe("ana@exemplo.com");
  });

  it("asks for a valid email without sending", async () => {
    const requestAction = vi.fn<RecoveryAction>();
    render(<RecoveryForm requestAction={requestAction} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@");
    await userEvent.click(screen.getByTestId("recovery-submit"));
    expect(screen.getByText("Digite um email válido")).toBeInTheDocument();
    expect(requestAction).not.toHaveBeenCalled();
  });

  it("shows a refusal as an alert, keeping the email", async () => {
    const requestAction = vi.fn<RecoveryAction>(async () => ({
      status: "forbidden",
      message: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
      values: { email: "ana@exemplo.com" },
    }));
    render(<RecoveryForm requestAction={requestAction} />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@exemplo.com");
    await userEvent.click(screen.getByTestId("recovery-submit"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Recarregue a página");
    expect(screen.getByLabelText("Email")).toHaveValue("ana@exemplo.com");
  });
});
