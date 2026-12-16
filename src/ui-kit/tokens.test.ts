import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261214 (FR1.1 to FR1.5, NFR1): the "Aconchego" tokens of src/ui-kit/tokens.css. The text
// pairs keep at least 4.5:1 of contrast in both themes and the shapes 3:1 (WCAG 2.x relative
// luminance, the whole table of accessibility-checklist.md), the two dark blocks (device
// preference and "Escuro") stay equal, and the rules of the roles hold: the dark apricot never
// over the sand, and the old greens nowhere. The scans of fixed colours live in
// src/ui-kit/brand/brand-rules.test.ts.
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

function ratio(tokens: Tokens, mark: string, surface: string): number {
  return contrast(resolve(tokens, mark), resolve(tokens, surface));
}

/** [text, surface] pairs that carry text in the app: 4.5:1 (NFR1). */
const TEXT_PAIRS: [string, string][] = [
  ["--foreground", "--background"],
  ["--foreground", "--card"],
  ["--foreground", "--muted"],
  ["--card-foreground", "--card"],
  ["--card-foreground", "--card-hero"],
  ["--popover-foreground", "--popover"],
  ["--primary-foreground", "--primary"],
  ["--secondary-foreground", "--secondary"],
  ["--muted-foreground", "--background"],
  ["--muted-foreground", "--card"],
  ["--muted-foreground", "--muted"],
  ["--muted-foreground", "--card-hero"],
  ["--accent-foreground", "--accent"],
  ["--accent-ink", "--background"],
  ["--accent-ink", "--card"],
  ["--destructive", "--background"],
  ["--destructive", "--card"],
  ["--destructive", "--card-hero"],
  ["--income", "--background"],
  ["--income", "--card"],
  ["--income", "--card-hero"],
  ["--expense", "--background"],
  ["--expense", "--card"],
  ["--expense", "--card-hero"],
];

/** Shapes, field borders, focus ring and chart bars: 3:1 (WCAG 1.4.11, NFR1). */
const NON_TEXT_PAIRS: [string, string][] = [
  ["--accent", "--background"],
  ["--accent", "--card"],
  ["--input", "--background"],
  ["--input", "--card"],
  ["--input", "--card-hero"],
  ["--ring", "--background"],
  ["--ring", "--card"],
  ["--ring", "--muted"],
  ["--chart-1", "--card"],
  ["--chart-2", "--card"],
  ["--chart-3", "--card"],
  ["--chart-4", "--card"],
  ["--chart-5", "--card"],
];

/** Every file of the app that carries classes, without the tests. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|css|svg|json|md)$/.test(entry.name) ? [path] : [];
  });
}

/** Decision 3 of the plan: a class list that puts the dark apricot text over the sand. */
function inkOverSand(text: string): boolean {
  return [...text.matchAll(/["'`]([^"'`\n]*)["'`]/g)].some(
    ([, classes]) =>
      /(^|\s)text-accent-ink(\s|$)/.test(classes!) &&
      /(^|\s)bg-(muted|secondary|card-hero)(\s|$)/.test(classes!),
  );
}

describe("Aconchego tokens (intent 261214, FR1)", () => {
  it("uses the approved palette in the light theme (FR1.1)", () => {
    expect(resolve(light, "--background")).toBe("#fbf5ec");
    expect(resolve(light, "--foreground")).toBe("#2b2320");
    expect(resolve(light, "--card")).toBe("#fffdf8");
    expect(resolve(light, "--card-hero")).toBe("#efe2cf");
    expect(resolve(light, "--accent")).toBe("#db6b31");
    expect(resolve(light, "--accent-ink")).toBe("#a84a17");
    expect(resolve(light, "--muted-foreground")).toBe("#6b5a50");
    expect(resolve(light, "--income")).toBe("#3d7050");
    expect(resolve(light, "--destructive")).toBe("#b42318");
    // Decision 2: a quiet divider, and a solid border for the fields.
    expect(resolve(light, "--border")).toBe("rgba(43, 35, 32, 0.12)");
    expect(resolve(light, "--input")).toBe("#8c7a6c");
  });

  it("uses the approved palette in the dark theme (FR1.2)", () => {
    expect(resolve(dark, "--background")).toBe("#141414");
    expect(resolve(dark, "--foreground")).toBe("#f5f2ee");
    expect(resolve(dark, "--card")).toBe("#1e1e1e");
    expect(resolve(dark, "--card-hero")).toBe("#2a2a2a");
    expect(resolve(dark, "--accent")).toBe("#f08a50");
    expect(resolve(dark, "--accent-ink")).toBe("#f5a36f");
    expect(resolve(dark, "--muted-foreground")).toBe("#a9a29c");
    expect(resolve(dark, "--income")).toBe("#8fc79e");
    expect(resolve(dark, "--destructive")).toBe("#f2867a");
    expect(resolve(dark, "--border")).toBe("rgba(255, 255, 255, 0.1)");
    expect(resolve(dark, "--input")).toBe("#7a746e");
  });

  it("declares the same dark values for the device preference and for 'Escuro' (FR1.2)", () => {
    expect(Object.keys(darkDevice).length).toBeGreaterThan(10);
    expect(darkDevice).toEqual(darkChosen);
  });

  it("declares the named scale of texts, corners, spaces and motion (FR1.5)", () => {
    for (const name of ["display", "title", "section", "amount-hero", "body", "label", "caption"]) {
      expect(light[`--text-${name}`], name).toBeDefined();
      expect(light[`--text-${name}--line-height`], name).toBeDefined();
    }
    expect([
      light["--radius-field"],
      light["--radius-card"],
      light["--radius-sheet"],
      light["--radius-full"],
    ]).toEqual(["14px", "20px", "28px", "999px"]);
    expect(
      [1, 2, 3, 4, 6, 8, 12].every((step) => light[`--space-${step}`] === `${step * 4}px`),
    ).toBe(true);
    expect([light["--motion-enter"], light["--motion-exit"], light["--motion-quick"]]).toEqual([
      "240ms",
      "180ms",
      "120ms",
    ]);
  });

  for (const [theme, tokens] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it.each(TEXT_PAIRS)(`${theme}: %s on %s has at least 4.5:1 (NFR1)`, (text, surface) => {
      expect(ratio(tokens, text, surface)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(NON_TEXT_PAIRS)(`${theme}: %s on %s has at least 3:1 (NFR1)`, (mark, surface) => {
      expect(ratio(tokens, mark, surface)).toBeGreaterThanOrEqual(3);
    });
  }

  it("keeps the dark apricot text off the sand, where it is under 4.5:1 (decision 3)", () => {
    // The pair that the rule exists for: if the palette ever fixes it, the rule can go.
    expect(ratio(light, "--accent-ink", "--muted")).toBeLessThan(4.5);
    const offenders = sourceFiles(SRC)
      .filter((file) => !/\.test\.tsx?$/.test(file))
      .filter((file) => inkOverSand(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file).replaceAll("\\", "/"));
    expect(offenders).toEqual([]);
    // The scan itself catches a wrong class list, and lets the allowed ones through.
    expect(inkOverSand('className="bg-muted p-4 text-accent-ink"')).toBe(true);
    expect(inkOverSand('className="bg-card p-4 text-accent-ink"')).toBe(false);
  });

  it("computes the WCAG contrast (black on white is 21:1, a colour on itself is 1:1)", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#db6b31", "#db6b31")).toBe(1);
    expect(() => contrast("#fff", "#000000")).toThrow("not a 6-digit hex colour");
  });

  it("fails on a token that is not declared", () => {
    expect(() => resolve(light, "--does-not-exist")).toThrow("token not declared");
    // The primitives of the previous identity are gone.
    for (const name of ["--graphite-950", "--coral-500", "--gold", "--gold-ink", "--ivory-100"]) {
      expect(() => resolve(light, name), name).toThrow("token not declared");
    }
  });

  it("leaves none of the old greens in src/ nor in the Auth email templates (FR1.4)", () => {
    // Built from parts, so this file does not hold the colours it looks for.
    const oldGreens = ["0f5a47", "4cc29a", "0b3d31"].map((hex) => `#${hex}`);
    const files = sourceFiles(SRC);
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
