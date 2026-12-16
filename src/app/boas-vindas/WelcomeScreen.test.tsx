// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR4.1): the welcome for whoever just arrived.
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { WelcomeScreen } from "./WelcomeScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

describe("WelcomeScreen (FR4)", () => {
  beforeEach(() => push.mockClear());

  it("greets whoever just arrived, with the new title and text and the same buttons (FR4.1)", () => {
    render(<WelcomeScreen deferAction={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Que bom ter você aqui!");
    expect(screen.getByTestId("welcome-text")).toHaveTextContent(
      "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto.",
    );
    const welcome = screen.getByTestId("welcome");
    expect(welcome).not.toHaveTextContent("novo Orçabeto");
    expect(welcome).not.toHaveTextContent("Agora sua renda");
    expect(screen.getByRole("link", { name: "Configurar rendimentos" })).toHaveAttribute(
      "href",
      "/perfil/rendimentos",
    );
    expect(screen.getByRole("button", { name: "Fazer depois" })).toBeInTheDocument();
  });

  it("has the kitten playing, as a decoration (intent 261214, FR7.1)", () => {
    render(<WelcomeScreen deferAction={vi.fn()} />);
    const kitten = screen.getByTestId("brand-mascot");
    expect(kitten).toHaveAttribute("data-pose", "playing");
    expect(kitten).toHaveAttribute("data-animated", "true");
    expect(kitten).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("type-title");
  });

  it("has Configurar rendimentos in apricot and Fazer depois as text (intent 261214, FR6.2)", () => {
    render(<WelcomeScreen deferAction={vi.fn()} />);
    expectOnlyAccent("welcome-configure");
    expect(screen.getByTestId("welcome-defer")).toHaveClass("text-accent-ink");
  });

  it("goes to the panel after Fazer depois", async () => {
    const deferAction = vi.fn(async () => ({ ok: true as const, value: undefined }));
    render(<WelcomeScreen deferAction={deferAction} />);
    await userEvent.click(screen.getByTestId("welcome-defer"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/painel"));
  });

  it("keeps her here with the message, the code and Tentar de novo on a failure", async () => {
    const deferAction = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        kind: "unexpected",
        message: "Algo deu errado. Tente de novo.",
        correlationId: "abc-123",
      })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<WelcomeScreen deferAction={deferAction} />);
    await userEvent.click(screen.getByTestId("welcome-defer"));
    expect(await screen.findByTestId("welcome-error")).toHaveTextContent("Código: abc-123");
    await userEvent.click(screen.getByTestId("welcome-retry"));
    await waitFor(() =>
      expect(screen.getByTestId("welcome-error")).toHaveTextContent(
        "Algo deu errado. Tente de novo.",
      ),
    );
    expect(push).not.toHaveBeenCalled();
  });
});
