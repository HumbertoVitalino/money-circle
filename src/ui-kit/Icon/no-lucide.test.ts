import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261214, U4 (decision 6): every drawing of the app comes from the brand's own `Icon`. The
// previous icon package is gone from package.json, and nothing in src/ may bring it back.
const ROOT = process.cwd();
const PACKAGE = "lucide-react";

/** A static import, a re-export, a dynamic import, a require or a mock of the package. */
function importsPackage(code: string): boolean {
  return new RegExp(
    `(?:\\bfrom|\\bimport|\\brequire|\\bmock)\\s*\\(?\\s*["'\`]${PACKAGE}(?:/[^"'\`]*)?["'\`]`,
  ).test(code);
}

/** The groups of package.json that name the package. */
function groupsWithPackage(manifest: Record<string, unknown>): string[] {
  return Object.entries(manifest)
    .filter(([, value]) => typeof value === "object" && value !== null && PACKAGE in value)
    .map(([group]) => group);
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|tsx|mts|js|jsx|mjs|css)$/.test(entry.name) ? [path] : [];
  });
}

describe("the previous icon package is gone (decision 6)", () => {
  it("is in no group of package.json", () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Record<
      string,
      unknown
    >;
    expect(manifest).toHaveProperty("dependencies.react");
    expect(groupsWithPackage(manifest)).toEqual([]);
  });

  it("is imported by no file of src/", () => {
    const files = sources(join(ROOT, "src"));
    expect(files.length).toBeGreaterThan(100);
    const offenders = files
      .filter((path) => importsPackage(readFileSync(path, "utf8")))
      .map((path) => relative(ROOT, path).replaceAll("\\", "/"));
    expect(offenders).toEqual([]);
  });

  it("the checks catch each way of bringing it back, and only those", () => {
    for (const code of [
      `import { Check } from "${PACKAGE}";`,
      `import {\n  Check,\n} from '${PACKAGE}';`,
      `import "${PACKAGE}";`,
      `import Check from "${PACKAGE}/dist/esm/icons/check";`,
      `export * from "${PACKAGE}";`,
      `const icons = await import("${PACKAGE}");`,
      `const icons = require("${PACKAGE}");`,
      `vi.mock("${PACKAGE}", () => ({}));`,
    ]) {
      expect(importsPackage(code), code).toBe(true);
    }
    expect(importsPackage(`// ${PACKAGE} was the previous package`)).toBe(false);
    expect(importsPackage(`import { Icon } from "@/ui-kit/Icon/Icon";`)).toBe(false);
    expect(groupsWithPackage({ devDependencies: { [PACKAGE]: "1.0.0" } })).toEqual([
      "devDependencies",
    ]);
  });
});
