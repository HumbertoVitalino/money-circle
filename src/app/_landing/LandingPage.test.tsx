// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { hasCatName } from "@/ui-kit/brand/brand-scan";
import {
  LANDING_FEATURE_IDS,
  LANDING_FEATURES,
  LANDING_META,
  LANDING_SCREEN_ALT,
} from "./landing-content";
import { LandingPage } from "./LandingPage";

// In the unit run a PNG import is a plain URL; next/image needs the size of a static import.
vi.mock("./screens", () => {
  const image = (name: string) => ({ src: `/_landing/${name}.png`, width: 1082, height: 2402 });
  return {
    LANDING_SCREEN_IMAGES: {
      painel: image("painel"),
      "registro-rapido": image("registro-rapido"),
      divisao: image("divisao"),
      fatura: image("fatura"),
    },
  };
});

function renderPage(contactEmail: string | null = "privacidade@orcabeto.com.br") {
  return render(<LandingPage contactEmail={contactEmail} />);
}

describe("the short descriptions (intent 261213, FR5.1, FR5.2)", () => {
  it("say free during the launch and financial data kept in Brazil, never only 'Grátis'", () => {
    for (const text of [
      LANDING_META.description,
      LANDING_META.ogTagline,
      LANDING_META.ogImageAlt,
    ]) {
      expect(text).toContain("Grátis durante o lançamento");
      expect(text.toLowerCase()).toContain("dados financeiros guardados no brasil");
      expect(text).not.toMatch(/Grátis(?! durante o lançamento)/);
    }
  });

  it("keep the split by income in the description, under the broad title (intent 261214, FR5.2)", () => {
    expect(LANDING_META.title).toBe("Orçabeto · Seu dinheiro em ordem. Sozinho ou junto.");
    expect(LANDING_META.description).toContain("dividam as contas pela renda de cada um");
  });
});

describe("LandingPage (intent 261211, Step 18; intent 261214, U2)", () => {
  it("leads to the sign-up from the header, the opening and the end, and to Entrar (FR1.3, FR5.5)", () => {
    renderPage();
    for (const testId of [
      "landing-header-signup",
      "landing-signup",
      "landing-signup-bottom",
      "landing-footer-signup",
    ]) {
      expect(screen.getByTestId(testId)).toHaveAttribute("href", "/criar-conta");
    }
    expect(screen.getByTestId("landing-signup-bottom")).toHaveTextContent("Criar conta grátis");
    for (const testId of ["landing-header-signin", "landing-signin", "landing-footer-signin"]) {
      expect(screen.getByTestId(testId)).toHaveAttribute("href", "/entrar");
    }
    expect(screen.getByTestId("landing-signin")).toHaveTextContent(/^Entrar$/);
  });

  it("writes 'Criar conta grátis' with its spaces in the header and in the opening (FR5.6)", () => {
    // Regression: the header used to render "Criar conta" and "grátis" with no space between them.
    renderPage();
    for (const testId of ["landing-header-signup", "landing-signup"]) {
      const link = screen.getByTestId(testId);
      expect(link.textContent).toBe("Criar conta grátis");
      expect(link.querySelector("span")).toBeNull();
    }
  });

  it("puts the apricot only on the actions that create an account (FR5.1, decision 7)", () => {
    const { container } = renderPage();
    for (const testId of ["landing-header-signup", "landing-signup", "landing-signup-bottom"]) {
      expect(screen.getByTestId(testId)).toHaveClass("bg-accent");
    }
    expect(screen.getByTestId("landing-signin")).not.toHaveClass("bg-accent");
    // The title is highlighted by the hand-lettered font, not by a coloured word.
    expect(container.querySelector(".text-accent-ink")).toBeNull();
  });

  it("opens with the broad message as the only h1, the guarantees, and no simulator (FR5.2, FR5.5)", () => {
    renderPage();
    const title = screen.getByRole("heading", { level: 1 });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(title).toHaveTextContent("Seu dinheiro em ordem. Sozinho ou junto.");
    expect(title).toHaveClass("type-display");
    expect(screen.getByTestId("landing-hero-support")).toHaveTextContent(
      "divida as contas pela renda de cada um",
    );
    const guarantees = screen.getByTestId("landing-guarantees");
    expect(
      within(guarantees)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Grátis durante o lançamento", "Dados guardados no Brasil"]);
    // Intent 261213 (FR5.1): free during the launch, kept by the last call to action.
    expect(screen.getByTestId("landing-microcopy")).toHaveTextContent(
      "Grátis durante o lançamento. Sem cartão de crédito.",
    );
    const hero = screen.getByTestId("landing-hero");
    expect(within(hero).queryByTestId("landing-simulator")).not.toBeInTheDocument();
  });

  it("shows the kitten lying down, decorative, and never names her (FR9.1, FR3.2)", () => {
    const { container } = renderPage();
    const patch = screen.getByTestId("landing-hero-mascot");
    expect(patch).toHaveClass("bg-muted");
    const mascot = within(patch).getByTestId("brand-mascot");
    expect(mascot).toHaveAttribute("data-pose", "lying");
    expect(mascot).toHaveAttribute("data-animated", "true");
    expect(mascot).toHaveAttribute("aria-hidden", "true");
    expect(mascot.querySelector(".mascot-tail")).not.toBeNull();
    expect(hasCatName(container.textContent ?? "")).toBe(false);
    for (const element of container.querySelectorAll("[alt], [aria-label], [title]")) {
      for (const attribute of ["alt", "aria-label", "title"]) {
        expect(hasCatName(element.getAttribute(attribute) ?? "")).toBe(false);
      }
    }
  });

  it("puts the simulator in the sand band of the fair split, with the label 'Exemplo' (FR5.2)", () => {
    renderPage();
    const band = screen.getByTestId("landing-split-band");
    expect(band).toHaveClass("bg-muted");
    expect(
      within(band).getByRole("heading", {
        level: 2,
        name: "As contas da casa, divididas do jeito justo.",
      }),
    ).toBeInTheDocument();
    const simulator = within(band).getByTestId("landing-simulator");
    expect(within(simulator).getByTestId("simulator-example-label")).toHaveTextContent("Exemplo");
    expect(within(simulator).getByTestId("simulator-share-higher")).toHaveTextContent("1.181,82");
    // The band comes right after the opening.
    expect(screen.getByTestId("landing-hero").nextElementSibling).toBe(band);
  });

  it("shows the three features with an icon, a title, a text and a described screenshot (FR5.1)", () => {
    renderPage();
    const features = screen.getByTestId("landing-features");
    for (const item of LANDING_FEATURES) {
      const column = within(features).getByTestId(`landing-feature-${item.feature}`);
      const icon = within(column).getByTestId(`landing-feature-${item.feature}-icon`);
      expect(icon.querySelector("svg")).toHaveAttribute("data-icon", item.icon);
      expect(within(column).getByRole("heading", { level: 2, name: item.title })).toBeVisible();
      expect(column).toHaveTextContent(item.text);
      expect(within(column).getByTestId(`landing-screen-${item.screen}`)).toHaveAttribute(
        "alt",
        LANDING_SCREEN_ALT[item.screen],
      );
    }
  });

  it("drops the template patterns: no uppercase labels, badges, tabs, numbered steps or sticky bar", () => {
    const { container } = renderPage();
    expect(container.querySelector(".uppercase")).toBeNull();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    for (const testId of ["landing-badges", "landing-steps", "landing-sticky-bar"]) {
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    }
    expect(screen.queryByText(/^Prontos para/)).not.toBeInTheDocument();
  });

  it("gives one idea per section, each with a short, concrete title (FR2.2)", () => {
    renderPage();
    for (const title of [
      "As contas da casa, divididas do jeito justo.",
      "Registre em segundos.",
      "Cada um paga o que cabe no bolso.",
      "A fatura da casa, sem planilha.",
      "E mais",
      "O que é de vocês fica com vocês.",
      "Perguntas frequentes",
      "Que tal pôr o mês em ordem hoje?",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
  });

  it("mentions the six features that exist in the product (FR2.2)", () => {
    renderPage();
    for (const id of LANDING_FEATURE_IDS) {
      expect(screen.getByTestId(`landing-feature-${id}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId("landing-feature-registro-rapido")).toHaveTextContent(
      "Registre em segundos.",
    );
    expect(screen.getByTestId("landing-feature-divisao-pela-renda")).toHaveTextContent(
      "a Divisão do mês mostra em reais a parte de cada um",
    );
    expect(screen.getByTestId("landing-feature-cartoes-compartilhados")).toHaveTextContent(
      "cartão compartilhado",
    );
    expect(screen.getByTestId("landing-feature-organizador-compartilhado")).toHaveTextContent(
      "com convite por email",
    );
    expect(screen.getByTestId("landing-feature-investimentos")).toHaveTextContent("Caixinhas");
    expect(screen.getByTestId("landing-feature-vr-va")).toHaveTextContent("VR e do VA");
  });

  it("states the privacy commitments on the card, with links to the policy and the terms (FR2.3, FR5.5)", () => {
    renderPage();
    const section = screen.getByTestId("landing-section-privacidade");
    // Intent 261214 (FR5.1): on the card, no longer the inverted section.
    expect(section).toHaveClass("bg-card", "text-card-foreground");
    expect(section).not.toHaveClass("bg-foreground");
    const privacy = screen.getByTestId("landing-privacy");
    // Intent 261213 (FR5.2).
    expect(privacy).toHaveTextContent(
      "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo.",
    );
    expect(privacy).toHaveTextContent("Não mostramos anúncios.");
    expect(privacy).toHaveTextContent("Não vendemos os seus dados.");
    expect(privacy).toHaveTextContent("excluir a conta e todos os dados quando quiser");
    expect(within(privacy).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByTestId("landing-privacy-policy")).toHaveAttribute(
      "href",
      "/politica-de-privacidade",
    );
    expect(screen.getByTestId("landing-privacy-terms")).toHaveAttribute("href", "/termos-de-uso");
    expect(screen.getByTestId("landing-footer-privacy")).toHaveAttribute(
      "href",
      "/politica-de-privacidade",
    );
    expect(screen.getByTestId("landing-footer-terms")).toHaveAttribute("href", "/termos-de-uso");
  });

  it("answers the questions in <details>, with 'Quanto custa?' saying it is free (FR2.4)", async () => {
    renderPage();
    const question = screen.getByTestId("landing-faq-custo-question");
    expect(question).toHaveTextContent("Quanto custa?");
    expect(screen.getByTestId("landing-faq-custo")).not.toHaveAttribute("open");
    await userEvent.click(question);
    expect(screen.getByTestId("landing-faq-custo")).toHaveAttribute("open");
    // Intent 261213 (FR5.1): free today, told before any paid plan, nothing without her consent.
    const answer = screen.getByTestId("landing-faq-custo-answer");
    expect(answer).toHaveTextContent("Hoje o Orçabeto não custa nada");
    expect(answer).toHaveTextContent("Se um dia houver um plano pago, você fica sabendo antes");
    expect(answer).toHaveTextContent("nada muda sem o seu aceite");
    // FR5.2: the FAQ says where the financial data are kept.
    expect(screen.getByTestId("landing-faq-seguranca")).toHaveTextContent(
      "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo",
    );
    for (const text of [
      "Meus dados estão seguros?",
      "Como funciona a divisão pela renda?",
      "Preciso que a outra pessoa também crie conta?",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("offers the contact email after the questions, and hides it when it is not configured", () => {
    const { unmount } = renderPage("privacidade@orcabeto.com.br");
    expect(screen.getByTestId("landing-help-contact")).toHaveAttribute(
      "href",
      "mailto:privacidade@orcabeto.com.br",
    );
    expect(screen.getByTestId("landing-help-policy")).toHaveAttribute(
      "href",
      "/politica-de-privacidade",
    );
    unmount();
    renderPage(null);
    expect(screen.queryByTestId("landing-help-contact")).not.toBeInTheDocument();
    expect(screen.getByTestId("landing-help")).toHaveTextContent("Ainda com dúvidas?");
  });

  it("shows the four real screenshots, each with a descriptive alternative text (FR2.5)", () => {
    renderPage();
    const images = screen
      .getAllByRole("img", { hidden: true })
      .filter((el) => el.tagName === "IMG");
    expect(images).toHaveLength(4);
    for (const image of images) {
      expect(image.getAttribute("alt")?.trim().length).toBeGreaterThan(20);
    }
    expect(screen.getByTestId("landing-screen-divisao")).toHaveAttribute(
      "alt",
      LANDING_SCREEN_ALT.divisao,
    );
  });

  it("gives the header its background only after the page scrolls", () => {
    renderPage();
    const header = screen.getByTestId("landing-header");
    expect(header).toHaveAttribute("data-scrolled", "false");
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 200, configurable: true });
      fireEvent.scroll(window);
    });
    expect(header).toHaveAttribute("data-scrolled", "true");
    expect(header).toHaveClass("bg-background");
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
      fireEvent.scroll(window);
    });
    expect(header).toHaveAttribute("data-scrolled", "false");
  });

  it("has a footer with the positioning sentence and the year in Brasília", () => {
    renderPage();
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Seu dinheiro em ordem. Sozinho ou junto.");
    expect(footer).toHaveTextContent(/© \d{4} Orçabeto/);
  });
});
