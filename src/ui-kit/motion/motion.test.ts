import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261214, U3 (FR9.1, FR9.2, NFR4; interaction-spec.md, "Regras de movimento"): the motion of
// the app lives in two CSS files. Nothing lasts more than 300 ms, only `transform` and `opacity`
// move (plus the colours of the root when the theme changes), the balance card of the Painel is
// never transparent, and with "reduzir movimento" no animation and no transition runs.
const ROOT = process.cwd();
const TOKENS = readFileSync(join(ROOT, "src", "ui-kit", "tokens.css"), "utf8");
const GLOBALS = readFileSync(join(ROOT, "src", "app", "globals.css"), "utf8");
const CSS = { tokens: TOKENS, globals: GLOBALS };

/** The body of the block that starts at `open` (the index of its `{`). */
function blockAt(css: string, open: number): string {
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") depth -= 1;
    if (depth === 0) return css.slice(open + 1, index);
  }
  throw new Error("unbalanced braces");
}

/** Every `@keyframes` of a text, by name. */
function keyframesOf(css: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    found.set(match[1]!, blockAt(css, match.index + match[0].length - 1));
  }
  return found;
}

/** The properties a keyframes body sets. */
function propertiesOf(body: string): Set<string> {
  return new Set([...body.matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1]!));
}

/** Every duration written in a text, in milliseconds. */
function durationsOf(css: string): number[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...withoutComments.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)(ms|s)\b/g)].map((match) =>
    match[2] === "s" ? Number(match[1]) * 1000 : Number(match[1]),
  );
}

/** The selector and the value of every `transition` declaration. */
function transitionsOf(css: string): { selector: string; value: string }[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...withoutComments.matchAll(/([^{};]+)\{([^{}]*)\}/g)].flatMap((rule) =>
    [...rule[2]!.matchAll(/transition(?:-property)?\s*:\s*([^;]+);/g)].map((declaration) => ({
      selector: rule[1]!.trim(),
      value: declaration[1]!.trim(),
    })),
  );
}

describe("motion of the app (FR9.1, FR9.2, NFR4)", () => {
  it("lasts at most 300 ms everywhere", () => {
    expect(durationsOf(TOKENS).length).toBeGreaterThan(5);
    for (const [file, css] of Object.entries(CSS)) {
      const durations = durationsOf(css);
      expect(
        durations.filter((ms) => ms > 300),
        file,
      ).toEqual([]);
    }
    // The values of interaction-spec.md.
    for (const [token, value] of [
      ["--motion-enter", "240ms"],
      ["--motion-exit", "180ms"],
      ["--motion-quick", "120ms"],
      ["--motion-notice", "200ms"],
      ["--motion-settle", "220ms"],
      ["--motion-settle-step", "40ms"],
      ["--motion-theme", "200ms"],
    ]) {
      expect(TOKENS, token).toContain(`${token}: ${value};`);
    }
  });

  it("the scan of durations catches a long one", () => {
    expect(durationsOf("a { animation: x 0.4s; transition: color 500ms }")).toEqual([400, 500]);
    expect(durationsOf("/* 2s in a comment */ a { width: 10rem }")).toEqual([]);
  });

  it("animates only transform and opacity", () => {
    const keyframes = keyframesOf(GLOBALS);
    expect([...keyframes.keys()].sort()).toEqual([
      "motion-fade-in",
      "motion-fade-out",
      "motion-notice-in",
      "motion-notice-out",
      "motion-rise-in",
      "motion-rise-out",
      "motion-settle-in",
      "motion-settle-in-solid",
    ]);
    for (const [name, body] of keyframes) {
      const properties = [...propertiesOf(body)];
      expect(properties.length, name).toBeGreaterThan(0);
      expect(
        properties.filter((property) => !["transform", "opacity"].includes(property)),
        name,
      ).toEqual([]);
    }
    expect(keyframesOf(TOKENS).size).toBe(0);
  });

  it("transitions only transform, and the colours of the root for the theme", () => {
    const transitions = transitionsOf(GLOBALS).filter((t) => t.value !== "none !important");
    expect(transitions.length).toBeGreaterThan(0);
    for (const { selector, value } of transitions) {
      const properties = value.split(",").map((part) => part.trim().split(/\s+/)[0]);
      if (selector.replace(/\s+/g, " ") === "html, body") {
        expect(properties, selector).toEqual(["background-color", "color"]);
        expect(value, selector).toContain("linear");
      } else {
        expect(properties, selector).toEqual(["transform"]);
      }
    }
    expect(transitionsOf(TOKENS)).toEqual([]);
  });

  it("never starts the balance card of the Painel transparent (its LCP)", () => {
    const keyframes = keyframesOf(GLOBALS);
    expect(propertiesOf(keyframes.get("motion-settle-in-solid")!)).toEqual(new Set(["transform"]));
    expect(GLOBALS).toMatch(
      /\.motion-settle > :first-child \{\s*animation-name: motion-settle-in-solid;/,
    );
    // Up to five cards settle, 40 ms apart.
    expect(GLOBALS).toContain(".motion-settle > :nth-child(-n + 5)");
    expect(GLOBALS).toContain("calc(var(--motion-settle-step) * 4)");
  });

  it("with reduced motion, turns off every animation and transition", () => {
    const start = GLOBALS.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(start).toBeGreaterThan(-1);
    const body = blockAt(GLOBALS, GLOBALS.indexOf("{", start));
    expect(body).toContain("animation: none !important;");
    expect(body).toContain("transition: none !important;");
    expect(body).toMatch(/\*,\s*\*::before,\s*\*::after/);
    // Not the old shortcut, which only made them very short.
    expect(GLOBALS).not.toContain("0.01ms");
  });

  it("names the fixed layers from the bottom up: bar, cookie notice, (+), toast, sheets", () => {
    const layer = (name: string) =>
      Number(new RegExp(`--layer-${name}: (\\d+);`).exec(TOKENS)?.[1] ?? Number.NaN);
    const order = ["bar", "cookie-notice", "fab", "toast", "sheet"].map(layer);
    expect(order.every(Number.isInteger)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
  });
});
