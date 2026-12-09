#!/usr/bin/env node
// Intent 261206, U5 (NFR1.52; plan R-01): the check that each Lighthouse run measured the page
// that was asked for, used by `npm run verify` (scripts/lighthouse-dashboard.mjs) and by the
// homologation check of deliver.yml, before the LCP assertion.
//   node scripts/lighthouse-landed.mjs <path> [<path> ...] [--dir .lighthouseci]
// Each <path> is what was asked, as "/painel" or "/cartoes/<id>/fatura?mes=AAAA-MM". It reads the
// lhr-*.json of the folder, ties each report to its page by the path of `requestedUrl`, and fails
// when a page has fewer than 3 runs, when a run ended somewhere else (`finalDisplayedUrl`, e.g. a
// return to /entrar), when a run of the invoice shows another `mes`, or when a run broke. It
// always strips the request headers (the session cookie) from every report and deletes the HTML
// copies, which embed the same report. Prints the LCP of each page and its median.
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const MIN_RUNS = 3;

/** Removes the cookie from every lhr-*.json and deletes every HTML report of `dir`. */
export function scrubReports(dir) {
  for (const file of readdirSync(dir)) {
    if (file.endsWith(".html")) rmSync(join(dir, file), { force: true });
  }
  const reports = [];
  for (const file of readdirSync(dir).filter((f) => f.startsWith("lhr-") && f.endsWith(".json"))) {
    const path = join(dir, file);
    const lhr = JSON.parse(readFileSync(path, "utf8"));
    let changed = false;
    for (const settings of [lhr.configSettings, lhr.settings]) {
      if (settings && "extraHeaders" in settings) {
        delete settings.extraHeaders;
        changed = true;
      }
    }
    if (changed) writeFileSync(path, JSON.stringify(lhr));
    reports.push({ file, lhr });
  }
  return reports;
}

function pathOf(url) {
  const parsed = new URL(url, "http://local");
  return { pathname: parsed.pathname, mes: parsed.searchParams.get("mes") };
}

/**
 * Ties the reports to the asked pages and checks each run. Answers, per asked path, the LCP of
 * each run and the median; throws with the first problem found.
 */
export function landedRuns(reports, asked) {
  const result = {};
  for (const page of asked) {
    const want = pathOf(page);
    const runs = reports.filter(({ lhr }) => {
      const got = pathOf(lhr.requestedUrl ?? "");
      return got.pathname === want.pathname && got.mes === want.mes;
    });
    if (runs.length < MIN_RUNS) {
      throw new Error(`${page}: esperava ${MIN_RUNS} medidas, achei ${runs.length}.`);
    }
    const lcps = runs.map(({ file, lhr }) => {
      if (lhr.runtimeError) throw new Error(`${page}: a medida ${file} falhou.`);
      const landed = pathOf(lhr.finalDisplayedUrl ?? lhr.finalUrl ?? "");
      if (landed.pathname !== want.pathname) {
        throw new Error(`${page}: a medida ${file} chegou em ${landed.pathname}.`);
      }
      if (want.mes !== null && landed.mes !== want.mes) {
        throw new Error(`${page}: a medida ${file} mostrou o mês ${landed.mes ?? "atual"}.`);
      }
      const lcp = lhr.audits?.["largest-contentful-paint"]?.numericValue;
      if (typeof lcp !== "number") throw new Error(`${page}: a medida ${file} não trouxe o LCP.`);
      return lcp;
    });
    const sorted = [...lcps].sort((a, b) => a - b);
    result[page] = { lcps, median: sorted[Math.floor(sorted.length / 2)] };
  }
  return result;
}

export function main(argv = process.argv.slice(2)) {
  const dirAt = argv.indexOf("--dir");
  const dir = resolve(dirAt >= 0 ? (argv[dirAt + 1] ?? "") : ".lighthouseci");
  const pages = argv.filter((_, index) => dirAt < 0 || (index !== dirAt && index !== dirAt + 1));
  if (pages.length === 0) throw new Error("informe ao menos uma página.");
  const reports = scrubReports(dir);
  const runs = landedRuns(reports, pages);
  for (const [page, { lcps, median }] of Object.entries(runs)) {
    console.log(
      `${page}: LCP por medida ${lcps.map((ms) => `${Math.round(ms)} ms`).join(", ")}; ` +
        `mediana ${Math.round(median)} ms.`,
    );
  }
  return runs;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main();
  } catch (error) {
    console.error(`lighthouse-landed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
