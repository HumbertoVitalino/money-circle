// node --test scripts/lighthouse-landed.test.mjs — with lhr-*.json written in a scratch folder.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { landedRuns, main, scrubReports } from "./lighthouse-landed.mjs";

const ORIGIN = "http://localhost:3100";
const COOKIE = "sb-session=segredo-que-nunca-fica";
const INVOICE = "/cartoes/7f0e4a3e-1d2b-4c5a-9e8f-0a1b2c3d4e5f/fatura?mes=2026-11";

let dir;

function report(name, requested, final, lcp = 1_800, extra = {}) {
  writeFileSync(
    join(dir, `lhr-${name}.json`),
    JSON.stringify({
      requestedUrl: `${ORIGIN}${requested}`,
      finalDisplayedUrl: `${ORIGIN}${final}`,
      configSettings: { extraHeaders: { Cookie: COOKIE }, onlyCategories: ["performance"] },
      audits: { "largest-contentful-paint": { numericValue: lcp } },
      ...extra,
    }),
  );
  writeFileSync(join(dir, `lhr-${name}.html`), `<html>${COOKIE}</html>`);
}

function threeOf(page, final = page) {
  for (const n of [1, 2, 3]) report(`${page.replace(/\W/g, "")}-${n}`, page, final, 1_000 * n);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "lh-landed-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("lighthouse-landed", () => {
  it("answers the LCP of each page asked, and its median", () => {
    threeOf("/painel");
    threeOf(INVOICE);
    const runs = landedRuns(scrubReports(dir), ["/painel", INVOICE]);
    assert.deepEqual(runs["/painel"].median, 2_000);
    assert.equal(runs[INVOICE].lcps.length, 3);
  });

  it("fails when a run went back to /entrar", () => {
    report("a", "/painel", "/painel");
    report("b", "/painel", "/entrar");
    report("c", "/painel", "/painel");
    assert.throws(() => landedRuns(scrubReports(dir), ["/painel"]), /chegou em \/entrar/);
  });

  it("fails when the invoice shows another month", () => {
    report("a", INVOICE, INVOICE);
    report("b", INVOICE, INVOICE.replace("2026-11", "2026-12"));
    report("c", INVOICE, INVOICE);
    assert.throws(() => landedRuns(scrubReports(dir), [INVOICE]), /mês 2026-12/);
  });

  it("fails with fewer than 3 runs of a page", () => {
    threeOf("/painel");
    report("x", INVOICE, INVOICE);
    assert.throws(() => landedRuns(scrubReports(dir), ["/painel", INVOICE]), /achei 1/);
  });

  it("strips the cookie from every report and deletes the HTML copies, even when it fails", () => {
    report("a", "/painel", "/entrar");
    assert.throws(() => main(["/painel", "--dir", dir]));
    assert.equal(existsSync(join(dir, "lhr-a.html")), false);
    const kept = readFileSync(join(dir, "lhr-a.json"), "utf8");
    assert.equal(kept.includes(COOKIE), false);
    assert.equal(kept.includes("extraHeaders"), false);
  });
});
