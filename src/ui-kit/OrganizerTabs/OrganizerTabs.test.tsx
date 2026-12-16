// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrganizerTabs } from "./OrganizerTabs";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// T5 (contract 8), U5 (BR19.6), U6 (BR20.1). Intent 261214, U3 (design-system-mapping.md): the
// current tab has the 3 px apricot underline and bold text.
describe("OrganizerTabs", () => {
  it("marks the current tab with the apricot underline, bold text and aria-current", () => {
    render(<OrganizerTabs current="transactions" organizerKind="personal" activeMemberCount={1} />);
    const current = screen.getByTestId("tab-transactions");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("border-b-[3px]", "border-accent", "font-bold", "text-foreground");
    expect(current.tagName).toBe("SPAN");
  });

  it("draws the other tabs as links, with no underline colour and the quiet text", () => {
    render(<OrganizerTabs current="transactions" organizerKind="personal" activeMemberCount={1} />);
    const summary = screen.getByRole("link", { name: "Resumo" });
    expect(summary).toHaveClass("border-transparent", "text-muted-foreground");
    expect(summary).not.toHaveClass("border-accent");
    expect(summary).not.toHaveAttribute("aria-current");
  });

  it("is a navigation with a name, with 44 px of touch in each tab", () => {
    render(<OrganizerTabs current="summary" organizerKind="personal" activeMemberCount={1} />);
    expect(screen.getByRole("navigation", { name: "Seções do organizador" })).toBeInTheDocument();
    for (const tab of [screen.getByTestId("tab-transactions"), screen.getByTestId("tab-summary")]) {
      expect(tab).toHaveClass("min-h-11");
    }
  });

  it("shows Divisão and Membros only in a shared organizer with two members (BR20.1)", () => {
    const { rerender } = render(
      <OrganizerTabs current="transactions" organizerKind="personal" activeMemberCount={1} />,
    );
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Lançamentos",
      "Resumo",
    ]);
    rerender(<OrganizerTabs current="transactions" organizerKind="shared" activeMemberCount={2} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Lançamentos",
      "Resumo",
      "Divisão",
      "Membros",
    ]);
  });

  it("carries the chosen month to the month tabs only (BR19.6)", () => {
    render(
      <OrganizerTabs
        current="transactions"
        organizerKind="shared"
        activeMemberCount={2}
        month="2026-11"
      />,
    );
    expect(screen.getByRole("link", { name: "Resumo" }).getAttribute("href")).toMatch(
      /\?mes=2026-11$/,
    );
    expect(screen.getByRole("link", { name: "Divisão" }).getAttribute("href")).toMatch(
      /\?mes=2026-11$/,
    );
    expect(screen.getByRole("link", { name: "Membros" }).getAttribute("href")).not.toContain(
      "?mes=",
    );
  });
});
