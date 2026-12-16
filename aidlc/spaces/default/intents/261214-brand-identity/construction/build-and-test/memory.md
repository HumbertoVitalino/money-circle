<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
- 2026-12-16T04:40:00Z — o `npm run verify` local foi interrompido pelo próprio Claude Code por falta de memória na máquina (cerca de 1,9 GB livres de 16 GB) e não foi reiniciado por conta própria; a evidência da suíte inteira passa a ser o mesmo `npm run verify` rodando no CI do PR #22, sobre o mesmo commit (7a30a38 + 767f8b4). Os comandos de cada unidade rodaram localmente.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
- 2026-12-16T04:40:00Z — o banco local não foi limpo (`npm run db:reset`) para evitar a lentidão do `/admin`, porque isso apagaria também dados de demonstração que você possa ter criado nele (há um `scripts/seed-demo.mjs` seu, fora do git); o CI começa com o banco vazio e não tem esse problema.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
