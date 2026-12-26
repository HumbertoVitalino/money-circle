// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button, buttonVariants, INLINE_LINK, TEXT_ACTION } from "./Button";

// Intent 261214 (FR1.4, decision 6): the button of the Aconchego identity, always a pill, with the
// `accent` call to action in place of the old one and neutral hovers.
describe("Button", () => {
  it("is a primary button that never submits a form by accident", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("draws `primary` as a 1.5 px outline in the colour of the text, without the apricot (U3)", () => {
    render(<Button>Salvar</Button>);
    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).toHaveClass(
      "border-[1.5px]",
      "border-foreground",
      "bg-transparent",
      "text-foreground",
    );
    expect(button).not.toHaveClass("bg-primary");
    expect(buttonVariants({ variant: "primary" })).not.toMatch(/accent/);
  });

  it("shrinks a little while pressed, in every variant, moving only `transform` (U3, FR9.1)", () => {
    for (const variant of [
      "primary",
      "accent",
      "secondary",
      "outline",
      "ghost",
      "destructive",
      "link",
    ] as const) {
      expect(buttonVariants({ variant }), variant).toContain("motion-press");
      // The colours change at once: only transform, opacity and the root's colours are animated.
      expect(buttonVariants({ variant }), variant).not.toMatch(/\btransition-/);
    }
  });

  it("draws the call to action in apricot with the ink text", () => {
    render(<Button variant="accent">Registrar</Button>);
    const button = screen.getByRole("button", { name: "Registrar" });
    expect(button).toHaveClass("bg-accent", "text-accent-foreground");
    expect(button).not.toHaveClass("bg-primary");
  });

  it("is a pill in every variant and size", () => {
    for (const variant of [
      "primary",
      "accent",
      "secondary",
      "outline",
      "ghost",
      "destructive",
      "link",
    ] as const) {
      expect(buttonVariants({ variant }), variant).toContain("rounded-full");
      expect(buttonVariants({ variant }), variant).not.toContain("rounded-md");
    }
    expect(buttonVariants({ size: "fab" })).toContain("rounded-full");
  });

  it("only the call to action gets the apricot: the hovers of the others are neutral", () => {
    for (const variant of ["primary", "secondary", "outline", "ghost", "destructive"] as const) {
      expect(buttonVariants({ variant }), variant).not.toMatch(/accent/);
    }
    expect(buttonVariants({ variant: "outline" })).toContain("hover:bg-muted");
    expect(buttonVariants({ variant: "ghost" })).toContain("hover:bg-muted");
  });

  it("`link` is text in the dark apricot, without a fill or a border (U4)", () => {
    render(<Button variant="link">Fazer depois</Button>);
    const button = screen.getByRole("button", { name: "Fazer depois" });
    expect(button).toHaveClass("text-accent-ink");
    expect(button).not.toHaveClass("text-primary");
    expect(button.className).not.toMatch(/(^|\s)(bg|border)-/);
  });

  it("`lg` is the 48 px action of the entry screens, and the text action is as tall (U4)", () => {
    render(
      <Button variant="accent" size="lg">
        Entrar
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Entrar" });
    expect(button).toHaveClass("h-12", "text-base", "font-bold");
    expect(button).not.toHaveClass("h-10", "text-sm");
    const textAction = TEXT_ACTION.split(" ");
    expect(textAction).toEqual(expect.arrayContaining(["h-12", "w-full", "text-accent-ink"]));
    expect(textAction).not.toContain("h-auto");
  });

  it("a link inside a sentence is underlined, so it never depends on colour alone (NFR1)", () => {
    expect(INLINE_LINK.split(" ")).toEqual(
      expect.arrayContaining(["text-accent-ink", "underline"]),
    );
  });

  it("shows a 3 px focus ring in the ring colour (NFR1)", () => {
    expect(buttonVariants()).toContain("focus-visible:outline-3");
    expect(buttonVariants()).toContain("focus-visible:outline-ring");
  });

  it("disabled, it does not answer to a click", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Salvar
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("takes the whole width with `block`, and the classes of the caller", () => {
    render(
      <Button block type="submit" className="mt-4">
        Entrar
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Entrar" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toHaveClass("w-full", "mt-4");
  });
});
