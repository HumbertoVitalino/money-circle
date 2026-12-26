// @vitest-environment jsdom
// Intent 261214 (FR3.1, NFR7): the signature of the product and the central column.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell, BrandLockup } from "./AppShell";

describe("BrandLockup", () => {
  it("writes the name in lower case, as text, in the hand-lettered font", () => {
    render(<BrandLockup />);
    const name = screen.getByText("orçabeto");
    expect(name.tagName).toBe("SPAN");
    expect(name).toHaveClass("font-display");
    // The symbol says nothing: the text is the whole name.
    expect(screen.getByTestId("brand-lockup")).toHaveTextContent(/^orçabeto$/);
  });

  it("has the face of the kitten, still and decorative", () => {
    render(<BrandLockup />);
    const symbol = screen.getByTestId("brand-mascot");
    expect(symbol).toHaveAttribute("data-pose", "face");
    expect(symbol).toHaveAttribute("data-animated", "false");
    expect(symbol).toHaveAttribute("aria-hidden", "true");
  });

  it("has a small size for the top of the panel", () => {
    render(<BrandLockup size="small" />);
    expect(screen.getByText("orçabeto")).toHaveClass("text-xl");
    expect(screen.getByTestId("brand-mascot")).toHaveClass("size-[30px]");
  });
});

describe("AppShell", () => {
  it("has a place in the top right corner, only when asked", () => {
    const { rerender } = render(<AppShell corner={<button>canto</button>}>tela</AppShell>);
    expect(screen.getByRole("button", { name: "canto" }).parentElement).toHaveClass(
      "absolute",
      "top-4",
      "right-4",
    );
    rerender(<AppShell>tela</AppShell>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("keeps the central column of 480 px, clear of the bottom bar", () => {
    const { container } = render(
      <AppShell>
        <p>conteúdo</p>
      </AppShell>,
    );
    expect(screen.getByText("conteúdo")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("max-w-[480px]");
    expect(container.firstElementChild?.className).toContain("--bottom-nav-offset");
  });
});
