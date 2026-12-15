import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_COLORS } from "./brand-colors";
import { MASCOT_POSES } from "./mascot-art";
import { brandIconSvg, mascotSvg } from "./mascot-svg";

// Intent 261214: the rules of the brand that no component test sees. Every colour comes from the
// tokens (FR1.3), nothing of the previous identities is left in the code (FR1.4), the colours for
// code that cannot read CSS are the same as the tokens, and the name of the kitten is nowhere in
// the product (FR3.2). Each scan is also proven with a text that must fail.
const ROOT = process.cwd();
const SRC = join(ROOT, "src");

/** Every file under `dir`; nothing when the folder does not exist. */
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const name = (path: string) => relative(ROOT, path).replaceAll("\\", "/");
const isText = (path: string) => /\.(ts|tsx|css|svg|json|md|html|txt|mjs)$/.test(path);
const isTest = (path: string) => /\.test\.tsx?$/.test(path);
const read = (path: string) => readFileSync(path, "utf8");

/** The code of the app, without its tests. */
const APP_FILES = walk(SRC).filter((path) => isText(path) && !isTest(path));

/** FR1.3: a colour written by hand, or Tailwind's black and white with opacity. */
const FIXED_COLOR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(?<![a-z])rgba?\(|\b(?:bg|ring|text|border)-(?:black|white)(?:\/|\b)/i;
const COLOR_SOURCES = ["src/ui-kit/tokens.css", "src/ui-kit/brand/brand-colors.ts"];
/** Generated from brand-colors.ts by scripts/brand-icon.mjs. */
const GENERATED = ["src/app/icon.svg"];

/** FR1.4: the names and the values of the previous palettes ("Esmeralda", "Grafite e coral"). */
const OLD_NAMES = /graphite|coral|emerald|esmeralda|grafite|\bgold\b|gold-|\bivory\b/i;
const OLD_VALUES = [
  "26262a",
  "ff8a65",
  "f5f4f2",
  "c2492a",
  "a63e22",
  "fbe7e0",
  "1c1c1e",
  "141416",
  "1d1d20",
  "2c2c31",
  "3a221b",
  "ffb59d",
  "0f5a47",
  "4cc29a",
  "0b3d31",
];
function hasOldIdentity(text: string): boolean {
  const lower = text.toLowerCase();
  return OLD_NAMES.test(text) || OLD_VALUES.some((value) => lower.includes(`#${value}`));
}

/** FR3.2: the name is built from parts, so this test does not hold it either. */
const CAT_NAME = ["oce", "ana"].join("");
const hasCatName = (text: string) => text.toLowerCase().includes(CAT_NAME);

describe("colours (FR1.3, FR1.4)", () => {
  it("has no fixed colour in src/ outside the sources of the palette", () => {
    expect(APP_FILES.length).toBeGreaterThan(100);
    const offenders = APP_FILES.filter(
      (path) => ![...COLOR_SOURCES, ...GENERATED].includes(name(path)),
    )
      .filter((path) => FIXED_COLOR.test(read(path)))
      .map(name);
    expect(offenders).toEqual([]);
  });

  it("the scan of fixed colours catches each form, and lets the tokens through", () => {
    for (const text of [
      'fill="#fff"',
      'color: "#db6b31"',
      "shadow-[0_0_1px_rgba(0,0,0,0.4)]",
      "background: rgb(0 0 0)",
      "fixed inset-0 bg-black/40",
      "bg-white/10",
      "ring-1 ring-black/5",
      "dark:ring-white/15",
    ]) {
      expect(FIXED_COLOR.test(text), text).toBe(true);
    }
    for (const text of ["bg-overlay", "text-foreground/40", 'href="/perfil#patrimonio"', "&#39;"]) {
      expect(FIXED_COLOR.test(text), text).toBe(false);
    }
  });

  it("has no colour of the previous identities in src/", () => {
    expect(APP_FILES.filter((path) => hasOldIdentity(read(path))).map(name)).toEqual([]);
    for (const text of ["text-gold-ink", "var(--graphite-950)", "#C2492A", "Grafite e coral"]) {
      expect(hasOldIdentity(text), text).toBe(true);
    }
    expect(hasOldIdentity("bg-accent text-accent-foreground")).toBe(false);
  });

  it("uses the apricot only in the call to action and in the charts, never as a quiet background", () => {
    // Regression of decision 6: in the previous identity `bg-accent` was the quiet background of
    // notices and hovered items; a place left behind would turn orange.
    const allowed = ["src/app/_landing/SplitSimulator.tsx", "src/ui-kit/Button/Button.tsx"];
    const apricot = /\bbg-accent(?![\w-])/;
    const offenders = APP_FILES.filter((path) => /\.tsx?$/.test(path))
      .filter((path) => apricot.test(read(path)))
      .map(name);
    expect(offenders.sort()).toEqual(allowed);
    expect(apricot.test("rounded-md hover:bg-accent")).toBe(true);
    expect(apricot.test("data-highlighted:bg-accent")).toBe(true);
  });

  it("brand-colors.ts has the same primitives as tokens.css", () => {
    const css = read(join(SRC, "ui-kit", "tokens.css"));
    const root = css.slice(css.indexOf(":root {"), css.indexOf("--background:"));
    const primitives = Object.fromEntries(
      [...root.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]),
    );
    expect(Object.keys(primitives).length).toBeGreaterThan(15);
    expect(BRAND_COLORS).toEqual(primitives);
  });
});

describe("fonts (FR2.1 to FR2.3, NFR5, NFR8)", () => {
  // As a word: "Inter" is also a bank in the tests and the start of many other words.
  const OLD_FONTS = /\bFraunces\b|font-fraunces|\bInter\b|font-inter\b/;

  it("uses Shantell Sans and Atkinson Hyperlegible Next, and nothing of the old pair", () => {
    const layout = read(join(SRC, "app", "layout.tsx"));
    expect(layout).toContain("Shantell_Sans(");
    expect(layout).toContain("Atkinson_Hyperlegible_Next(");
    // Latin only, and the text shows while the font loads.
    expect(layout.match(/subsets: \["latin"\]/g)).toHaveLength(2);
    expect(layout.match(/display: "swap"/g)).toHaveLength(2);
    const offenders = APP_FILES.filter((path) => OLD_FONTS.test(read(path)));
    expect(offenders.map(name)).toEqual([]);
    expect(OLD_FONTS.test('import { Inter } from "next/font/google"')).toBe(true);
    expect(OLD_FONTS.test("var(--font-fraunces)")).toBe(true);
    expect(OLD_FONTS.test("export interface Internal {}")).toBe(false);
  });

  it("never writes money in the hand-lettered font (FR2.2)", () => {
    const mixed =
      /["'`][^"'`\n]*(?:font-display[^"'`\n]*tabular-nums|tabular-nums[^"'`\n]*font-display)/;
    expect(APP_FILES.filter((path) => mixed.test(read(path))).map(name)).toEqual([]);
    expect(mixed.test('className="font-display text-2xl tabular-nums"')).toBe(true);
  });

  it("keeps the OFL licence of both families next to the font file used to draw images", () => {
    const folder = join(ROOT, "docs", "marca", "fontes");
    for (const [file, family] of [
      ["OFL-Shantell-Sans.txt", "Shantell Sans"],
      ["OFL-Atkinson-Hyperlegible-Next.txt", "Atkinson Hyperlegible Next"],
    ] as const) {
      const licence = read(join(folder, file));
      expect(licence).toContain(family);
      expect(licence).toContain("SIL Open Font License, Version 1.1");
    }
    expect(existsSync(join(folder, "ShantellSans-ExtraBold.ttf"))).toBe(true);
  });
});

describe("the symbol (FR3.1)", () => {
  it("the favicon is the one generated from the drawing: run `node scripts/brand-icon.mjs`", () => {
    const icon = read(join(SRC, "app", "icon.svg")).trim();
    expect(icon).toBe(brandIconSvg());
    expect(icon).toContain(BRAND_COLORS["apricot-500"]);
  });

  it("writes every pose as an SVG text of its own, with nothing from outside", () => {
    for (const pose of MASCOT_POSES) {
      const svg = mascotSvg(pose);
      expect(svg.match(/<g[ >]/g)?.length, pose).toBe(svg.match(/<\/g>/g)?.length);
      expect(svg).toContain("stroke-width=");
      expect(svg).not.toMatch(/strokeWidth|undefined|href=|<image|<script/);
    }
  });

  it("the icon of the system that cuts its own corners has none", () => {
    expect(brandIconSvg()).toContain('rx="32"');
    expect(brandIconSvg({ rounded: false })).not.toContain('rx="32"');
  });
});

describe("the kitten (FR3.2)", () => {
  it("is never named in the product, in its emails or in the brand files", () => {
    const files = ["src", "public", "supabase/templates", "docs/marca"].flatMap((dir) =>
      walk(join(ROOT, dir)),
    );
    expect(files.length).toBeGreaterThan(100);
    const offenders = files.filter(
      (path) => hasCatName(name(path)) || (isText(path) && hasCatName(read(path))),
    );
    expect(offenders.map(name)).toEqual([]);
  });

  it("the scan catches the name in any case, in a text or in a file name", () => {
    expect(hasCatName(`A gatinha ${CAT_NAME.toUpperCase()} dorme`)).toBe(true);
    expect(hasCatName(`docs/marca/${CAT_NAME}-sentada.svg`)).toBe(true);
    expect(hasCatName("a gatinha do Orçabeto")).toBe(false);
  });
});
