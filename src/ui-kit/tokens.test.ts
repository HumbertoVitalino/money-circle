import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261209 (FR1.1 to FR1.4, NFR2): the "Grafite e coral" tokens of src/ui-kit/tokens.css.
// The text pairs keep at least 4.5:1 of contrast in both themes (WCAG 2.x relative luminance),
// the two dark blocks (device preference and "Escuro") stay equal, and none of the old greens is
// left in src/ outside the invitation email, which keeps its colours in this delivery.
const SRC = join(process.cwd(), "src");
const TEMPLATES = join(process.cwd(), "supabase", "templates");
const TOKENS = readFileSync(join(SRC, "ui-kit", "tokens.css"), "utf8");

type Tokens = Record<string, string>;

/** The custom properties declared in the block that starts right after `selector {`. */
function block(selector: string): Tokens {
  const start = TOKENS.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`block not found: ${selector}`);
  const open = TOKENS.indexOf("{", start);
  const close = TOKENS.indexOf("}", open);
  const body = TOKENS.slice(open + 1, close);
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

const light = block(":root");
const darkDevice = block(":root:not(.light)");
const darkChosen = block(":root.dark");
const dark: Tokens = { ...light, ...darkChosen };

/** Follows `var(--x)` until a hex colour. */
function resolve(tokens: Tokens, name: string, depth = 0): string {
  const value = tokens[name];
  if (value === undefined) throw new Error(`token not declared: ${name}`);
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  if (ref && depth < 10) return resolve(tokens, ref[1]!, depth + 1);
  return value.toLowerCase();
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/.exec(hex);
  if (!match) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const channels = [0, 2, 4].map((i) => parseInt(match[1]!.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** [text, surface] pairs that carry text in the app. */
const TEXT_PAIRS: [string, string][] = [
  ["--foreground", "--background"],
  ["--foreground", "--card"],
  ["--card-foreground", "--card"],
  ["--popover-foreground", "--popover"],
  ["--primary-foreground", "--primary"],
  ["--secondary-foreground", "--secondary"],
  ["--accent-foreground", "--accent"],
  ["--muted-foreground", "--background"],
  ["--muted-foreground", "--card"],
  ["--muted-foreground", "--muted"],
  ["--muted-foreground", "--accent"],
  ["--gold-foreground", "--gold"],
  ["--gold-ink", "--card"],
  ["--gold-ink", "--background"],
  ["--destructive", "--card"],
  ["--destructive", "--background"],
  ["--income", "--card"],
  ["--expense", "--card"],
  ["--card-foreground", "--card-hero"],
  ["--muted-foreground", "--card-hero"],
  ["--gold-ink", "--card-hero"],
  ["--income", "--card-hero"],
  ["--expense", "--card-hero"],
];

/** Non-text pairs (field borders, focus ring, chart bars) need 3:1 (WCAG 1.4.11). */
const NON_TEXT_PAIRS: [string, string][] = [
  ["--input", "--card"],
  ["--ring", "--background"],
  ["--chart-1", "--card"],
  ["--chart-2", "--card"],
  ["--chart-3", "--card"],
  ["--chart-4", "--card"],
  ["--chart-5", "--card"],
];

describe("Grafite e coral tokens (intent 261209, FR1)", () => {
  it("uses the approved palette in the light theme (FR1.1)", () => {
    expect(resolve(light, "--background")).toBe("#f5f4f2");
    expect(resolve(light, "--foreground")).toBe("#1c1c1e");
    expect(resolve(light, "--card")).toBe("#ffffff");
    expect(resolve(light, "--primary")).toBe("#26262a");
    expect(resolve(light, "--gold")).toBe("#c2492a");
    expect(resolve(light, "--accent")).toBe("#fbe7e0");
    expect(resolve(light, "--accent-foreground")).toBe("#a63e22");
    expect(resolve(light, "--muted-foreground")).toBe("#5f5e5b");
    expect(resolve(light, "--border")).toBe("#e2dfda");
  });

  it("uses the approved palette in the dark theme (FR1.2)", () => {
    expect(resolve(dark, "--background")).toBe("#141416");
    expect(resolve(dark, "--card")).toBe("#1d1d20");
    expect(resolve(dark, "--card-hero")).toBe("#2c2c31");
    expect(resolve(dark, "--foreground")).toBe("#f2f1ee");
    expect(resolve(dark, "--gold")).toBe("#ff8a65");
    expect(resolve(dark, "--accent")).toBe("#3a221b");
    expect(resolve(dark, "--accent-foreground")).toBe("#ffb59d");
    expect(resolve(dark, "--muted-foreground")).toBe("#a5a39f");
    expect(resolve(dark, "--border")).toBe("#2e2e33");
  });

  it("declares the same dark values for the device preference and for 'Escuro' (FR1.2)", () => {
    expect(Object.keys(darkDevice).length).toBeGreaterThan(10);
    expect(darkDevice).toEqual(darkChosen);
  });

  for (const [theme, tokens] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it.each(TEXT_PAIRS)(`${theme}: %s on %s has at least 4.5:1 (NFR2)`, (text, surface) => {
      expect(contrast(resolve(tokens, text), resolve(tokens, surface))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(NON_TEXT_PAIRS)(`${theme}: %s on %s has at least 3:1 (NFR2)`, (mark, surface) => {
      expect(contrast(resolve(tokens, mark), resolve(tokens, surface))).toBeGreaterThanOrEqual(3);
    });
  }

  it("computes the WCAG contrast (black on white is 21:1, a colour on itself is 1:1)", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#c2492a", "#c2492a")).toBe(1);
    expect(() => contrast("#fff", "#000000")).toThrow("not a 6-digit hex colour");
  });

  it("fails on a token that is not declared", () => {
    expect(() => resolve(light, "--does-not-exist")).toThrow("token not declared");
  });

  it("leaves none of the old greens in src/ nor in the Auth email templates (FR1.4)", () => {
    // Built from parts, so this file does not hold the colours it looks for.
    const oldGreens = ["0f5a47", "4cc29a", "0b3d31"].map((hex) => `#${hex}`);
    const files = (function walk(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return walk(path);
        return /\.(ts|tsx|css|svg|json|md)$/.test(entry.name) ? [path] : [];
      });
    })(SRC);
    expect(files.length).toBeGreaterThan(100);
    const offenders = files
      .map((file) => relative(SRC, file).replaceAll("\\", "/"))
      .filter((file) => {
        const text = readFileSync(join(SRC, file), "utf8").toLowerCase();
        return oldGreens.some((green) => text.includes(green));
      });
    expect(offenders).toEqual([]);
    for (const name of ["confirmation.html", "recovery.html"]) {
      const text = readFileSync(join(TEMPLATES, name), "utf8").toLowerCase();
      expect(oldGreens.filter((green) => text.includes(green))).toEqual([]);
    }
  });
});
