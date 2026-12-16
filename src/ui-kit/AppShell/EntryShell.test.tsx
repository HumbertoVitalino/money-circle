// @vitest-environment jsdom
// Intent 261214, U4 (FR4.3, FR6.1, FR13.1; mockups.md "Entrar e criar conta"): the frame of the
// entry screens.
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDeviceTheme } from "@/testing/device-theme";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { EntryShell } from "./EntryShell";

beforeEach(() => fakeDeviceTheme(false));
afterEach(() => vi.unstubAllGlobals());

function setup() {
  return render(
    <ThemeProvider initial="light" save={vi.fn()} formAction={vi.fn()}>
      <EntryShell>
        <h1>Entrar</h1>
      </EntryShell>
    </ThemeProvider>,
  );
}

describe("EntryShell", () => {
  it("signs with the face of the kitten at 72 px, still and decorative, and the name as text", () => {
    setup();
    const face = screen.getByTestId("brand-mascot");
    expect(face).toHaveAttribute("data-pose", "face");
    expect(face).toHaveAttribute("data-animated", "false");
    expect(face).toHaveAttribute("aria-hidden", "true");
    expect(face).toHaveClass("size-[72px]");
    expect(screen.getByTestId("brand-lockup")).toHaveTextContent(/^orçabeto$/);
    expect(screen.getByText("orçabeto")).toHaveClass("font-display");
  });

  it("says the line of the brand as the guide writes it", () => {
    setup();
    expect(screen.getByRole("banner")).toHaveTextContent(
      "Seu dinheiro em ordem. Sozinho ou junto.",
    );
  });

  it("has the theme button in the top right corner", () => {
    setup();
    const toggle = screen.getByRole("button", { name: "Usar tema escuro" });
    expect(screen.getByTestId("theme-toggle").parentElement).toHaveClass("absolute", "right-4");
    expect(toggle).toBeInTheDocument();
  });

  it("leaves the title of the page to the screen, inside the main landmark", () => {
    setup();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(screen.getByRole("main")).toContainElement(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    );
  });

  it("keeps the central column of 480 px (FR6.3)", () => {
    const { container } = setup();
    expect(container.firstElementChild).toHaveClass("max-w-[480px]");
  });
});
