#!/usr/bin/env node
// `npm run verify` (NFR11.2, NFR11.3): runs every quality gate in order, prints the result of
// each stage and stops at the first failure with a non-zero exit code.
// Needs Docker running with the local Supabase up (`npm run db:start`).
import { spawnSync } from "node:child_process";

const stages = [
  { name: "tipos", command: "npx tsc --noEmit" },
  { name: "lint", command: "npx eslint . --max-warnings=0" },
  { name: "formatação", command: "npx prettier --check ." },
  // Unit and integration run once, both projects together, with the 80% line-coverage floor of
  // vitest.config.ts (NFR11.1). They used to run on their own and then again for the coverage,
  // which took the job past the CI's 45 minutes once the integration reached about 19 (PR #11).
  // `npx vitest run --project unit` and `--project integration` still run one of them alone.
  { name: "unidade e integração, com cobertura", command: "npx vitest run --coverage" },
  { name: "ponta a ponta", command: "npx playwright test" },
  // Intent 261214 (NFR3): the fonts that every page preloads, over the build of the stage above.
  { name: "orçamento de fontes", command: "node scripts/check-font-budget.mjs" },
  // Intent 261206, U4 (NFR1.40 (2)): the LCP of the panel with the reference volume, over the
  // build of the end-to-end stage; U5 (NFR1.52 (2)): and of the invoice, for the owner and the
  // guest of the reference card.
  { name: "painel e fatura (Lighthouse)", command: "node scripts/lighthouse-dashboard.mjs" },
];

const results = [];
for (const [index, stage] of stages.entries()) {
  const label = `[${index + 1}/${stages.length}] ${stage.name}`;
  console.log(`\n=== ${label}: ${stage.command}`);
  const startedAt = Date.now();
  const run = spawnSync(stage.command, { stdio: "inherit", shell: true });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  const ok = run.status === 0;
  results.push({ label, ok, seconds });
  console.log(`=== ${label}: ${ok ? "OK" : "FALHOU"} (${seconds} s)`);
  if (!ok) {
    printSummary(results);
    console.error(`\nverify falhou na etapa "${stage.name}".`);
    process.exit(run.status ?? 1);
  }
}
printSummary(results);
console.log("\nverify: todas as etapas passaram.");

function printSummary(rows) {
  console.log("\nResumo:");
  for (const row of rows) {
    console.log(`  ${row.ok ? "OK    " : "FALHOU"} ${row.label} (${row.seconds} s)`);
  }
}
