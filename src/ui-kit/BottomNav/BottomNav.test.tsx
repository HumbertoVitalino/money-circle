// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR2.1 to FR2.3, NFR1): the bottom navigation bar.
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BottomNav } from "./BottomNav";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

let pathname = "/painel";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

function marked() {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
}

describe("BottomNav", () => {
  beforeEach(() => {
    pathname = "/painel";
  });

  it("is a nav named Navegação principal with the four destinations (FR2.1, NFR1)", () => {
    render(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    expect(nav).toHaveAttribute("data-testid", "bottom-nav");
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Painel", "/painel"],
      ["Lançamentos", "/inicio"],
      ["Cartões", "/cartoes"],
      ["Perfil", "/perfil"],
    ]);
    // NFR1: touch targets of at least 44 × 44 px.
    for (const link of links) expect(link).toHaveClass("min-h-11", "min-w-11");
    expect(marked()).toEqual(["Painel"]);
  });

  it.each([
    ["/cartoes/00000000-0000-4000-8000-0000000000cc/fatura", "Cartões"],
    ["/resumo", "Lançamentos"],
    ["/divisao", "Lançamentos"],
    ["/perfil/rendimentos", "Perfil"],
  ])("marks the destination of %s as %s (FR2.2)", (path, label) => {
    pathname = path;
    render(<BottomNav />);
    expect(marked()).toEqual([label]);
  });

  it("has the icons of the brand, with the pill only behind the current one (intent 261214, FR6.1)", () => {
    pathname = "/cartoes";
    render(<BottomNav />);
    const links = screen.getAllByRole("link");
    const icons = links.map((link) => link.querySelector("svg")!);
    expect(icons.map((icon) => icon.getAttribute("data-icon"))).toEqual([
      "dashboard",
      "transactions",
      "cards",
      "profile",
    ]);
    const withPill = icons.filter((icon) => icon.parentElement!.classList.contains("bg-secondary"));
    expect(withPill.map((icon) => icon.getAttribute("data-icon"))).toEqual(["cards"]);
    // Never only the colour: the label of the current one is also bold.
    expect(screen.getByTestId("bottom-nav-cartoes")).toHaveClass("font-bold");
    expect(screen.getByTestId("bottom-nav-painel")).not.toHaveClass("font-bold");
  });

  it("marks nothing on Pendências", () => {
    pathname = "/pendencias";
    render(<BottomNav />);
    expect(screen.getByTestId("bottom-nav")).toBeInTheDocument();
    expect(marked()).toEqual([]);
  });

  it("is not shown on the detail of a transaction (FR2.3)", () => {
    pathname = "/lancamentos/00000000-0000-4000-8000-000000000001";
    render(<BottomNav />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
