// @vitest-environment jsdom
// Intent 261214 (FR3.1, FR9.1, NFR4): the kitten in her six poses, always decorative, still when
// asked, and with motion only for who did not ask for less.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MASCOT_ART, MASCOT_POSES } from "@/ui-kit/brand/mascot-art";
import { BrandMascot } from "./BrandMascot";

const CSS = readFileSync(join(process.cwd(), "src/ui-kit/BrandMascot/mascot.css"), "utf8");
const PARTS = "[class^='mascot-']";

describe("BrandMascot", () => {
  it("has the six poses of the brand", () => {
    expect([...MASCOT_POSES].sort()).toEqual(
      ["curious", "face", "lying", "playing", "sitting", "sleeping"].sort(),
    );
  });

  it.each(MASCOT_POSES)("draws the pose %s, with its own size and hidden from readers", (pose) => {
    render(<BrandMascot pose={pose} className="h-24" />);
    const svg = screen.getByTestId("brand-mascot");
    const { width, height } = MASCOT_ART[pose];
    expect(svg).toHaveAttribute("viewBox", `0 0 ${width} ${height}`);
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(5);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("h-24");
    // Nothing to read and nothing to reach: no title, text, link or focusable part.
    expect(svg.querySelector("title, text, a, [tabindex]")).toBeNull();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("moves the parts of each pose", () => {
    const parts = (pose: (typeof MASCOT_POSES)[number]) => {
      const { container, unmount } = render(<BrandMascot pose={pose} />);
      const found = [...container.querySelectorAll(PARTS)].map((part) =>
        part.getAttribute("class"),
      );
      unmount();
      return found.sort();
    };
    expect(parts("face")).toEqual(["mascot-blink"]);
    expect(parts("lying")).toEqual(["mascot-blink", "mascot-tail"]);
    expect(parts("playing")).toEqual(["mascot-blink", "mascot-tail", "mascot-yarn"]);
    expect(parts("sleeping")).toEqual(["mascot-breathe", "mascot-zz"]);
  });

  it.each(MASCOT_POSES)("stays still in the pose %s with animated={false}", (pose) => {
    const { container } = render(<BrandMascot pose={pose} animated={false} />);
    expect(container.querySelector(PARTS)).toBeNull();
    expect(screen.getByTestId("brand-mascot")).toHaveAttribute("data-animated", "false");
  });

  it("has every animation inside prefers-reduced-motion: no-preference (NFR4)", () => {
    const query = "@media (prefers-reduced-motion: no-preference) {";
    const start = CSS.indexOf(query);
    const end = CSS.indexOf("\n}", start);
    expect(start).toBeGreaterThan(-1);
    const inside = CSS.slice(start, end);
    const outside = CSS.slice(0, start) + CSS.slice(end);
    for (const part of ["blink", "tail", "breathe", "zz", "yarn"]) {
      expect(inside).toContain(`.mascot-${part} {\n    animation: mascot-${part} `);
    }
    expect(outside).not.toMatch(/animation(-name)?:/);
    // Nothing that changes the layout around her.
    expect(outside).not.toMatch(/\b(width|height|margin|top|left|padding):/);
  });
});
