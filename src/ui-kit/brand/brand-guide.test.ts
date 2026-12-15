import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { ICON_NAMES } from "@/ui-kit/Icon/icon-paths";
import { BRAND_COLORS } from "./brand-colors";
import { hasCatName, hasOldIdentity } from "./brand-scan";
import { MASCOT_POSES } from "./mascot-art";

// Intent 261214, U5 (FR12.1, FR12.2, FR13.1): the brand guide of docs/marca/README.md describes
// what the other units built, so it must not drift from the code. Its palette has the values of
// brand-colors.ts, its poses, icons and motion are the ones of the code, every file it cites
// exists, and the old folder design-system/ holds only the notice that points to the guide.
const ROOT = process.cwd();
const GUIDE_PATH = join(ROOT, "docs", "marca", "README.md");
const GUIDE = readFileSync(GUIDE_PATH, "utf8");
const TOKENS = readFileSync(join(ROOT, "src", "ui-kit", "tokens.css"), "utf8");

/** The primitives of the palette tables: `| \`--name\` | \`#value\` |`. */
function guidePalette(text: string): Record<string, string> {
  return Object.fromEntries(
    [...text.matchAll(/^\| `--([a-z0-9-]+)` \| `(#[0-9a-f]{6})` \|/gim)].map((m) => [
      m[1]!,
      m[2]!.toLowerCase(),
    ]),
  );
}

/**
 * The files a Markdown text cites that do not exist: its links and images, relative to the text's
 * folder, and the repository paths in code spans (`src/…`, `scripts/…`, `docs/…`, …).
 */
function missingFiles(text: string, folder: string): string[] {
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((m) => m[1]!)
    .filter((target) => !/^[a-z]+:/i.test(target) && !target.startsWith("#"))
    .map((target) => join(folder, target.split("#")[0]!));
  const paths = [...text.matchAll(/`((?:src|scripts|docs|supabase|e2e|public)\/[^`\s]*)`/g)].map(
    (m) => join(ROOT, m[1]!),
  );
  return [...links, ...paths]
    .filter((path) => !existsSync(path))
    .map((path) => path.slice(ROOT.length + 1).replaceAll("\\", "/"));
}

/** The level-2 headings of a Markdown text. */
const headings = (text: string) => [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]!.trim());

describe("the brand guide (FR12.1)", () => {
  it("has every primitive of brand-colors.ts with the same value, and no other", () => {
    expect(guidePalette(GUIDE)).toEqual(BRAND_COLORS);
  });

  it("finds a colour of the guide that drifted from the palette", () => {
    const drifted = GUIDE.replace("`#db6b31`", "`#e0733a`");
    expect(guidePalette(drifted)["apricot-500"]).toBe("#e0733a");
    expect(guidePalette(drifted)).not.toEqual(BRAND_COLORS);
  });

  it("has the sections the requirement asks for", () => {
    expect(headings(GUIDE)).toEqual(
      expect.arrayContaining([
        "Conceito e posicionamento",
        "Tom de voz",
        "Paleta e tokens",
        "Tipografia",
        "A gatinha",
        "Ícones",
        "Movimento",
        "Emails",
        "Kit para redes",
      ]),
    );
    // The tone of voice with what to do and what not to do (FR13.1).
    expect(GUIDE).toMatch(/^\| Fazer \| Não fazer \|$/m);
    expect(GUIDE).toContain("Claro");
    expect(GUIDE).toContain("Escuro");
  });

  it("states the rule of the kitten's name without writing it (FR3.2)", () => {
    expect(GUIDE).toContain("o nome da gatinha nunca é escrito");
    expect(GUIDE).toContain('"a gatinha do Orçabeto"');
    expect(hasCatName(GUIDE)).toBe(false);
  });

  it("shows every pose of BrandMascot and lists every icon of Icon", () => {
    for (const pose of MASCOT_POSES) {
      expect(GUIDE, pose).toContain(`| \`${pose}\` | ![](kit/poses/${pose}.svg) |`);
    }
    for (const icon of ICON_NAMES) {
      expect(GUIDE, icon).toContain(`\`${icon}\``);
    }
  });

  it("gives each motion the duration of its token in tokens.css", () => {
    const rows = GUIDE.split("\n").filter(
      (line) => line.startsWith("|") && line.includes("--motion-"),
    );
    expect(rows.length).toBeGreaterThanOrEqual(6);
    for (const row of rows) {
      const tokens = [...row.matchAll(/`(--motion-[a-z-]+)`/g)].map((m) => m[1]!);
      const durations = [...row.matchAll(/(\d+) ms/g)].map((m) => m[1]!);
      expect(durations, row).toHaveLength(tokens.length);
      tokens.forEach((token, index) => {
        expect(TOKENS, token).toContain(`${token}: ${durations[index]}ms;`);
      });
    }
  });

  it("cites only files that exist: images, licences and code", () => {
    expect(missingFiles(GUIDE, dirname(GUIDE_PATH))).toEqual([]);
    expect(GUIDE).toContain("](kit/avatar.png)");
    expect(GUIDE).toContain("](kit/capa.png)");
    expect(GUIDE).toContain("](fontes/OFL-Shantell-Sans.txt)");
    expect(GUIDE).toContain("](fontes/OFL-Atkinson-Hyperlegible-Next.txt)");
  });

  it("finds a cited file that does not exist", () => {
    const text =
      "![](kit/nao-existe.png) e `src/nao/existe.ts`, mas [site](https://x.dev) não conta.";
    expect(missingFiles(text, dirname(GUIDE_PATH))).toEqual([
      "docs/marca/kit/nao-existe.png",
      "src/nao/existe.ts",
    ]);
  });
});

describe("the old design-system/ folder (FR12.2)", () => {
  const folder = join(ROOT, "design-system");

  it("holds only the notice, which points to the guide", () => {
    expect(readdirSync(folder)).toEqual(["README.md"]);
    const notice = readFileSync(join(folder, "README.md"), "utf8");
    expect(notice).toContain("](../docs/marca/README.md)");
    expect(notice).toMatch(/obsoleto/i);
    expect(missingFiles(notice, folder)).toEqual([]);
  });

  it("brings back nothing of the previous identity", () => {
    const notice = readFileSync(join(folder, "README.md"), "utf8");
    expect(hasOldIdentity(notice)).toBe(false);
    expect(notice).not.toMatch(/#[0-9a-f]{6}\b/i);
    expect(hasCatName(notice)).toBe(false);
  });
});
