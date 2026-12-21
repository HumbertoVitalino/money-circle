// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type FirstStepsFacts, viewOf } from "@/onboarding/domain/first-steps";
import { PanelFirstSteps } from "./PanelFirstSteps";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// Intent 261220 (FR5.1 to FR5.6): the card "Primeiros passos" of the panel.
const CASA = {
  organizerId: "casa",
  name: "Casa",
  mine: true,
  otherMembers: [] as string[],
  invitation: null as { email: string; expiresAt: string } | null,
  awaitsMyIncome: false,
};

function setup(
  over: Partial<FirstStepsFacts>,
  dismissAction: () => Promise<unknown> = async () => ({ ok: true, value: undefined }),
) {
  const facts: FirstStepsFacts = {
    usageMode: "shared",
    leftGuidedSteps: true,
    dismissed: false,
    hasIncome: false,
    hasExpense: false,
    organizers: [],
    ...over,
  };
  const switchAction = vi.fn(async () => ({ ok: true as const, value: undefined }));
  render(
    <main>
      <PanelFirstSteps
        view={viewOf(facts)}
        switchAction={switchAction}
        dismissAction={dismissAction as never}
      />
    </main>,
  );
  return { switchAction };
}

const stateOf = (id: string) => {
  const item = screen.getByTestId(`first-step-${id}`);
  return item.querySelector('[data-testid="first-step-state"]')?.textContent;
};

describe("PanelFirstSteps", () => {
  beforeEach(() => push.mockClear());

  it("writes the state of each step and leads to the missing ones in one tap (FR5.1)", () => {
    setup({ organizers: [CASA] });
    expect(stateOf("organizer")).toBe("Feito");
    expect(stateOf("invite")).toBe("Falta fazer");
    expect(screen.queryByTestId("first-step-go-organizer")).not.toBeInTheDocument();
    expect(screen.getByTestId("first-step-go-invite")).toHaveAttribute(
      "href",
      "/boas-vindas?passo=convite",
    );
    expect(screen.getByTestId("first-step-go-income")).toHaveAttribute(
      "href",
      "/boas-vindas?passo=renda",
    );
    // The highlight of the panel is elsewhere.
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
    expect(screen.queryByTestId("first-steps-share")).not.toBeInTheDocument();
  });

  it("says to whom the invitation went and until when, and opens it in Membros (FR5.3)", async () => {
    const invitation = { email: "beto@exemplo.com", expiresAt: "2026-12-27T15:00:00Z" };
    const { switchAction } = setup({ organizers: [{ ...CASA, invitation }] });
    expect(stateOf("invite")).toBe("Esperando a outra pessoa");
    expect(screen.getByTestId("first-step-invite")).toHaveTextContent(
      "Convite enviado para beto@exemplo.com, vale até 27/12",
    );
    await userEvent.click(screen.getByTestId("first-step-go-invite"));
    expect(switchAction).toHaveBeenCalledWith({ organizerId: "casa" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/membros"));
  });

  it("says who entered and leads to the Divisão to release the income (FR5.2, FR5.3)", async () => {
    setup({
      hasIncome: true,
      organizers: [{ ...CASA, otherMembers: ["Beto"], awaitsMyIncome: true }],
    });
    expect(screen.getByTestId("first-step-invite")).toHaveTextContent("Beto entrou");
    await userEvent.click(screen.getByTestId("first-step-go-consent"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/divisao"));
  });

  it("offers who uses it alone to share with another person (FR5.6)", () => {
    setup({ usageMode: "solo" });
    expect(screen.getByTestId("first-step-go-first-expense")).toHaveAttribute("href", "/inicio");
    expect(screen.getByRole("link", { name: "Dividir com outra pessoa" })).toHaveAttribute(
      "href",
      "/boas-vindas?passo=organizador",
    );
  });

  it("goes away with Dispensar, giving the focus to the page (FR5.4)", async () => {
    setup({});
    await userEvent.click(screen.getByTestId("first-steps-dismiss"));
    await waitFor(() => expect(screen.queryByTestId("first-steps-card")).not.toBeInTheDocument());
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("stays, with the reason, when it could not be dismissed", async () => {
    setup({}, async () => ({
      ok: false,
      kind: "unexpected",
      message: "Algo deu errado. Tente de novo.",
      correlationId: "abc-123",
    }));
    await userEvent.click(screen.getByTestId("first-steps-dismiss"));
    expect(await screen.findByTestId("first-steps-error")).toHaveTextContent("Código: abc-123");
    expect(screen.getByTestId("first-steps-card")).toBeInTheDocument();
  });
});
