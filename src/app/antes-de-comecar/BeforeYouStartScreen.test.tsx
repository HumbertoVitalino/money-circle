// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { BeforeYouStartScreen, type BeforeYouStartScreenProps } from "./BeforeYouStartScreen";

const replace = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));

const doc = (kind: "privacy-policy" | "terms", title: string) => ({
  kind,
  title,
  href: kind === "terms" ? "/termos-de-uso" : "/politica-de-privacidade",
  version: "2026-12-v1",
  effectiveFrom: "2026-12-01",
  blocks: [{ type: "p" as const, content: [{ text: `Texto de ${title}.`, strong: false }] }],
});

function setup(overrides: Partial<BeforeYouStartScreenProps> = {}) {
  const props: BeforeYouStartScreenProps = {
    hasProfile: false,
    policy: doc("privacy-policy", "Política de privacidade"),
    terms: doc("terms", "Termos de uso"),
    acceptAction: vi.fn(async () => ({
      ok: true as const,
      value: { activated: true, landing: "/painel" as const },
    })),
    giveUpAction: vi.fn(async () => ({ ok: true as const, value: { removed: true } })),
    signOutAction: vi.fn(async () => ({ ok: true as const, value: null })),
    deleteAccountAction: vi.fn(async () => ({ ok: true as const, value: { deleted: true } })),
    ...overrides,
  };
  render(<BeforeYouStartScreen {...props} />);
  return props;
}

beforeEach(() => {
  replace.mockReset();
  refresh.mockReset();
});

describe("BeforeYouStartScreen (F3; BR21.4, BR21.5, BR21.24)", () => {
  it("keeps Continuar disabled until the box is ticked", async () => {
    setup();
    expect(screen.getByTestId("before-continue")).toBeDisabled();
    await userEvent.click(screen.getByTestId("before-acceptance-box"));
    expect(screen.getByTestId("before-continue")).toBeEnabled();
  });

  it.each([true, false])(
    "has Continuar as the one apricot action, with a profile or not: %s (intent 261214, FR6.2)",
    (hasProfile) => {
      setup({ hasProfile });
      expectOnlyAccent("before-continue");
      if (!hasProfile) {
        expect(screen.getByTestId("before-give-up")).toHaveClass("text-accent-ink");
      }
    },
  );

  it("accepts exactly the versions shown and goes to Início", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("before-acceptance-box"));
    await userEvent.click(screen.getByTestId("before-continue"));
    expect(props.acceptAction).toHaveBeenCalledWith({
      policyVersion: "2026-12-v1",
      termsVersion: "2026-12-v1",
      accepted: true,
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/painel"));
  });

  it("goes on to the open invitation when the server says so (intent 261220, FR4.2)", async () => {
    setup({
      acceptAction: vi.fn(async () => ({
        ok: true as const,
        value: { activated: true, landing: "/convite" as const },
      })),
    });
    await userEvent.click(screen.getByTestId("before-acceptance-box"));
    await userEvent.click(screen.getByTestId("before-continue"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/convite"));
  });

  it("offers 'Não quero criar a conta' only on the first access, then goes to Entrar", async () => {
    const props = setup();
    expect(screen.queryByTestId("delete-account-open")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("before-give-up"));
    expect(props.giveUpAction).toHaveBeenCalled();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar?aviso=nada-guardado"));
  });

  it("offers 'Excluir minha conta' and the new-version text to who has a profile", () => {
    setup({ hasProfile: true });
    expect(screen.getByTestId("delete-account-open")).toHaveTextContent("Excluir minha conta");
    expect(screen.queryByTestId("before-give-up")).not.toBeInTheDocument();
    expect(screen.getByTestId("before-intro")).toHaveTextContent("01/12/2026");
  });

  it("says what the new policy covers to who accepted an earlier one (intent 261206, U7: F8.2)", () => {
    const whatChanged =
      "A política agora trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado.";
    setup({
      hasProfile: true,
      policy: {
        ...doc("privacy-policy", "Política de privacidade"),
        version: "2026-12-v2",
        effectiveFrom: "2026-12-10",
        whatChanged,
      },
    });
    const intro = screen.getByTestId("before-intro");
    expect(intro).toHaveTextContent(whatChanged);
    expect(intro).toHaveTextContent("10/12/2026");
  });

  it("does not say what changed on the first access", () => {
    setup({
      policy: { ...doc("privacy-policy", "Política de privacidade"), whatChanged: "Algo novo." },
    });
    expect(screen.getByTestId("before-intro")).not.toHaveTextContent("Algo novo.");
  });

  it("reloads the new text when the versions changed with the screen open (NFR9.33)", async () => {
    setup({
      acceptAction: vi.fn(async () => ({
        ok: false as const,
        kind: "conflict" as const,
        message: "Os textos acabaram de ser atualizados. Leia a nova versão para continuar.",
      })),
    });
    await userEvent.click(screen.getByTestId("before-acceptance-box"));
    await userEvent.click(screen.getByTestId("before-continue"));
    expect(await screen.findByTestId("before-message")).toHaveTextContent("Leia a nova versão");
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByTestId("before-acceptance-box")).not.toBeChecked();
    expect(replace).not.toHaveBeenCalled();
  });

  it("signs out to Entrar", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("sign-out"));
    expect(props.signOutAction).toHaveBeenCalled();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar"));
  });
});
