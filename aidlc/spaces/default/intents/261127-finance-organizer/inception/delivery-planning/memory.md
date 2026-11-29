<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T14:37:31Z — Os riscos que a pessoa marcou em Q5 (os quatro) viraram itens da definição de pronto do primeiro Bolt em que cada um aparece. A ordem de valor de Q1 não mudou por causa deles.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-11-28T14:37:31Z — A opção A da Q1, como eu a escrevi, punha a U5 antes da U3, contra o grafo do Units Generation. O erro foi meu ao montar a opção. A Q8 corrigiu a ordem para U1, U2, U4, U3, U5, U6, U7, e a correção está registrada em `risk-and-sequencing-rationale.md`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T14:37:31Z — O comando de conferência (`npm run verify`) foi fixado antes de existir, porque o projeto ainda não tem código. Ele só passa a rodar depois que a U1 o cria, o que acontece antes do primeiro checkpoint.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T14:37:31Z — A forma de abrir transações com a sessão da pessoa continua em aberto. Se o NFR Design da U1 não achar um caminho, os contratos 5 e 7 voltam para revisão antes do B2.
