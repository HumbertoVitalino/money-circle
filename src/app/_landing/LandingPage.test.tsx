// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LANDING_FEATURE_IDS, LANDING_META, LANDING_SCREEN_ALT } from "./landing-content";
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

  it("keep the proposal of the page as it was (FR5.3)", () => {
    expect(LANDING_META.title).toBe("Orçabeto · As contas da casa, divididas do jeito justo");
    expect(LANDING_META.description).toContain("dividam as contas pela renda de cada um");
  });
});

describe("LandingPage (intent 261211, Step 18)", () => {
  it("leads to the sign-up from the header, the opening and the end, and to Entrar (FR1.3)", () => {
    renderPage();
    for (const testId of [
      "landing-header-signup",
      "landing-signup",
      "landing-signup-bottom",
      "landing-footer-signup",
    ]) {
      expect(screen.getByTestId(testId)).toHaveAttribute("href", "/criar-conta");
    }
    expect(screen.getByTestId("landing-signup")).toHaveTextContent("Criar conta grátis");
    expect(screen.getByTestId("landing-signup-bottom")).toHaveTextContent("Criar conta grátis");
    for (const testId of ["landing-header-signin", "landing-signin", "landing-footer-signin"]) {
      expect(screen.getByTestId(testId)).toHaveAttribute("href", "/entrar");
    }
    expect(screen.getByTestId("landing-signin").parentElement).toHaveTextContent(
      "Já tem conta? Entrar",
    );
  });

  it("opens with a point of view for couples, one word in apricot, and the simulator (FR2.1)", () => {
    renderPage();
    const title = screen.getByRole("heading", { level: 1 });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(title).toHaveTextContent("Metade-metade nem sempre é justo.");
    expect(within(title).getByText("justo")).toHaveClass("text-accent-ink");
    expect(screen.getByTestId("landing-hero-support")).toHaveTextContent(
      "na proporção da renda de cada um",
    );
    // Intent 261213 (FR5.1): free during the launch.
    expect(screen.getByTestId("landing-microcopy")).toHaveTextContent(
      "Grátis durante o lançamento. Sem cartão de crédito.",
    );
    const hero = screen.getByTestId("landing-hero");
    expect(within(hero).getByTestId("landing-simulator")).toBeInTheDocument();
    expect(within(hero).getByTestId("simulator-share-higher")).toHaveTextContent("1.181,82");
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
      "Um gasto, um toque.",
      "Cada um paga o que cabe no seu bolso.",
      "A fatura do cartão da casa, sem planilha.",
      "E mais",
      "O que é de vocês fica com vocês.",
      "Perguntas frequentes",
      "Comecem pela conta deste mês.",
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
      "Um gasto, um toque.",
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

  it("states the privacy commitments in the dark section, with links to the policy and the terms (FR2.3)", () => {
    renderPage();
    const section = screen.getByTestId("landing-section-privacidade");
    expect(section).toHaveClass("bg-foreground", "text-background");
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
    expect(footer).toHaveTextContent("As contas da casa, organizadas a dois.");
    expect(footer).toHaveTextContent(/© \d{4} Orçabeto/);
  });
});
