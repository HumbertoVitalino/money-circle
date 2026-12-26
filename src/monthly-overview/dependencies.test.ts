import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// NFR7.11, BR19.9, ADR-005: MonthlyOverview never depends on IncomeSplit, so no income can reach
// the summary, the switcher or the export. Fails if any file of the module imports it.
const MODULE_DIR = join(process.cwd(), "src", "monthly-overview");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;

function importsOf(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(IMPORT)].map((match) => match[1]!);
}

describe("MonthlyOverview dependencies (NFR7.11)", () => {
  it("finds the module's own source files", () => {
    const files = sourceFiles(MODULE_DIR).map((f) => relative(MODULE_DIR, f).replaceAll("\\", "/"));
    expect(files).toEqual(
      expect.arrayContaining([
        "application/export-transactions.ts",
        "application/month-overview.ts",
        "domain/csv.ts",
      ]),
    );
  });

  it("never imports IncomeSplit, by alias or by relative path", () => {
    for (const file of sourceFiles(MODULE_DIR)) {
      if (file.endsWith("dependencies.test.ts")) continue;
      for (const specifier of importsOf(file)) {
        expect(specifier, relative(MODULE_DIR, file)).not.toMatch(/income-split|incomeSplit/i);
      }
    }
  });

  it("reads the other components only through their contracts and the shared kernel", () => {
    const allowed = /^(@\/(shared-kernel|monthly-overview)\/|@\/[a-z-]+\/contracts\/|\.\.?\/)/;
    const production = sourceFiles(MODULE_DIR).filter((f) => !/\.test\.tsx?$/.test(f));
    for (const file of production) {
      for (const specifier of importsOf(file)) {
        expect(specifier, relative(MODULE_DIR, file)).toMatch(allowed);
      }
    }
  });
});
