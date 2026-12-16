// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PrivacyView } from "@/account/application/read-privacy";
import { DATA_SUBJECT_RIGHTS, PrivacyScreen } from "./PrivacyScreen";

// F7.3, BR21.14.
function view(overrides: Partial<PrivacyView> = {}): PrivacyView {
  return {
    documents: [
      {
        kind: "privacy-policy",
        title: "Política de privacidade",
        href: "/politica-de-privacidade",
        version: "2026-12-v1",
        effectiveFrom: "2026-12-01",
      },
      {
        kind: "terms",
        title: "Termos de uso",
        href: "/termos-de-uso",
        version: "2026-12-v1",
        effectiveFrom: "2026-12-01",
      },
    ],
    latest: {
      policyVersion: "2026-12-v1",
      termsVersion: "2026-12-v1",
      acceptedAt: new Date("2026-12-02T02:30:00Z"),
      channel: "signup-form",
    },
    contactEmail: "privacidade@orcabeto.com.br",
    answerDays: 15,
    ...overrides,
  } as PrivacyView;
}

describe("PrivacyScreen (F7.3, BR21.14)", () => {
  it("links the texts in force with their versions", () => {
    render(<PrivacyScreen view={view()} />);
    expect(screen.getByTestId("privacy-link-privacy-policy")).toHaveAttribute(
      "href",
      "/politica-de-privacidade",
    );
    expect(screen.getByTestId("privacy-link-terms")).toHaveAttribute("href", "/termos-de-uso");
    expect(screen.getAllByText("(versão 2026-12-v1)")).toHaveLength(2);
  });

  it("shows the date of the latest acceptance in Brasília, with the versions", () => {
    render(<PrivacyScreen view={view()} />);
    // 02:30 UTC on 2 Dec is still 1 Dec in Brasília.
    expect(screen.getByTestId("privacy-accepted")).toHaveTextContent(
      "Você aceitou em 01/12/2026 a política na versão 2026-12-v1",
    );
  });

  it("says when there is no acceptance yet", () => {
    render(<PrivacyScreen view={view({ latest: null })} />);
    expect(screen.getByTestId("privacy-accepted")).toHaveTextContent(
      "Ainda não há aceite registrado.",
    );
  });

  it("lists the data subject's rights", () => {
    render(<PrivacyScreen view={view()} />);
    for (const right of DATA_SUBJECT_RIGHTS) expect(screen.getByText(right)).toBeInTheDocument();
  });

  it("offers the request email and the 15-day answer", () => {
    render(<PrivacyScreen view={view()} />);
    expect(screen.getByRole("link", { name: "privacidade@orcabeto.com.br" })).toHaveAttribute(
      "href",
      "mailto:privacidade@orcabeto.com.br",
    );
    expect(screen.getByTestId("privacy-answer-days")).toHaveTextContent(
      "Respondemos em até 15 dias.",
    );
  });

  // Intent 261214, U4 (FR6.1, FR6.2).
  it("writes the links underlined in the dark apricot, one heading per subject and no main action", () => {
    render(<PrivacyScreen view={view()} />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveClass("text-accent-ink", "underline");
    }
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Textos em vigor", "Os seus direitos", "Pedidos"]);
    expect(document.querySelector(".bg-accent")).toBeNull();
  });

  it("hides the email line when none is configured", () => {
    render(<PrivacyScreen view={view({ contactEmail: null })} />);
    expect(screen.queryByTestId("privacy-contact")).not.toBeInTheDocument();
  });
});
