<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-03T12:31:26Z — entidades da U5 escritas como modelos de leitura (`kind: read-model`), porque o MonthlyOverview "não tem dados próprios" (components.md); nenhuma tabela nova.
- 2026-12-03T12:31:26Z — percentuais com arredondamento para baixo e a sobra em "Outras" (FR7.2, Q2 A); sobra sempre ≥ 0. Sem categoria "Outras" (renomeada), a sobra vai para a maior.
- 2026-12-03T12:31:26Z — a coluna de valor do CSV não recebe o apóstrofo anti-fórmula, senão o "-" das saídas viraria texto; só as células de texto livre recebem.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-03T12:31:26Z — a exportação de "toda a história" esbarra no limite de 120 meses da U4 em `listTransactionsForExport`; levado ao NFR Design (ponto 1 da especificação).
