<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-03T23:03:33Z — correção de foco no `SplitScreen.tsx` (código do Step 12) durante o Step 13; o teste de teclado (NFR8.6) mostrou que o foco se perdia após salvar a renda e após retirar o consentimento, então `load(month, refresh)` passou a reler o mês sem desmontar o cartão.
- 2026-12-03T23:03:33Z — ajustes fora dos arquivos da U6 para o `npm run verify` passar: mock de `changeSplitModeFor` em `ledger-handlers.test.ts` e o catálogo de tabelas em `tests/integration/u1/rls.test.ts` (nova lista `READ_ONLY_APP_TABLES`); formatação Prettier aplicada à mão em 21 arquivos dos Steps 1–12, sem mudança de lógica.
- 2026-12-03T23:03:33Z — a última execução de `npm run verify` caiu ao subir o servidor web do Playwright e foi parada por falta de memória na máquina; a suíte ponta a ponta completa e o piso de 80% de cobertura não foram verificados nesta etapa, e a tarefa ficou desmarcada.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-03T23:03:33Z — os Steps 9 e 11 rodaram só os testes da U6 e do Ledger, e por isso não viram as quebras em `ledger-handlers.test.ts` e no catálogo da U1; vale rodar a suíte inteira antes de dar uma camada por pronta nas próximas unidades.
