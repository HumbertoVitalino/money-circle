// node --test scripts/check-font-budget.test.mjs — with font files of a known size in a scratch
// folder, in place of the build.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { BUDGET_BYTES, main, preloadedFonts } from "./check-font-budget.mjs";

let dir;

function font(name, kilobytes) {
  writeFileSync(join(dir, name), Buffer.alloc(kilobytes * 1024));
}

function logger() {
  const lines = [];
  return { lines, log: (text) => lines.push(text), error: (text) => lines.push(text) };
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "font-budget-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("check-font-budget", () => {
  it("is 120 KB, the limit of NFR3", () => {
    assert.equal(BUDGET_BYTES, 122_880);
  });

  it("passes within the budget, summing only the preloaded fonts", () => {
    font("abc-s.p.111.woff2", 60);
    font("def-s.p.222.woff2", 60);
    // Other alphabets, downloaded only when a page needs them, and other files.
    font("ghi-s.333.woff2", 400);
    font("painel.p.444.png", 900);
    const result = preloadedFonts(dir);
    assert.deepEqual([result.fonts.length, result.totalBytes], [2, 120 * 1024]);
    const out = logger();
    assert.equal(main(["--dir", dir], out), 0);
    assert.match(out.lines.at(-1), /120\.0 KB de 120\.0 KB/);
  });

  it("fails above the budget, saying by how much", () => {
    font("abc-s.p.111.woff2", 70);
    font("def-s.p.222.woff2", 60);
    const out = logger();
    assert.equal(main(["--dir", dir], out), 1);
    assert.match(out.lines.at(-1), /Acima do limite em 10\.0 KB/);
  });

  it("fails without a build, telling what to run", () => {
    const out = logger();
    assert.equal(main(["--dir", join(dir, "missing")], out), 1);
    assert.match(out.lines.join("\n"), /npm run build/);
  });

  it("fails when no font is preloaded, instead of passing with zero", () => {
    font("ghi-s.333.woff2", 10);
    const out = logger();
    assert.equal(main(["--dir", dir], out), 1);
    assert.match(out.lines.join("\n"), /Nenhuma fonte pré-carregada/);
  });
});
