import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261206, U4 (NFR1.40; performance-design.md: "o seletor de mês e os títulos saem na
// primeira parte da resposta"; R1 "Carregando"). A loading.tsx on /painel or above it wraps the
// whole page in one fallback: the first part of the response is then that skeleton, and the
// header, the month selector and its title (the LCP element) come only after the page's awaits.
// When the browser paints the skeleton first, Lighthouse's simulated LCP of the panel went from
// about 0.9 s to above 3 s (verify on PR #8). The panel keeps one Suspense per block instead.
const APP = join(process.cwd(), "src", "app");

describe("the first part of the panel's response (NFR1.40)", () => {
  it.each([
    join(APP, "loading.tsx"),
    join(APP, "(app)", "loading.tsx"),
    join(APP, "(app)", "painel", "loading.tsx"),
  ])("has no route-level loading fallback around the panel: %s", (file) => {
    expect(existsSync(file)).toBe(false);
  });

  it("renders the month selector outside every Suspense, before the blocks", () => {
    const page = readFileSync(join(APP, "(app)", "painel", "page.tsx"), "utf8");
    const nav = page.indexOf("<PanelMonthNav");
    expect(nav).toBeGreaterThan(-1);
    expect(page.indexOf("<Suspense")).toBeGreaterThan(nav);
  });
});
