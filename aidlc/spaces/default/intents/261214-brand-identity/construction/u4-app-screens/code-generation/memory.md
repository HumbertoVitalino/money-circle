<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->

## Decisões tomadas sem você (noite de 2026-12-16)

- 2026-12-16T04:10:00Z — Na primeira execução da suíte de ponta a ponta inteira, `e2e/admin/admin.spec.ts` (a conta administradora vê as quatro seções) recebeu 500 em `/admin`. A causa é o Supabase local, não a U4: o banco local juntou 2.129.381 lançamentos e 5.813 contas de execuções antigas, e `app.admin_overview()` leva 4,35 s com o cache quente, perto do limite de 5 s do `statement_timeout` do `app_server`. Decidi não mexer no código, no limite nem no banco local (não rodei `supabase db reset`), e rodar de novo: o arquivo do `/admin` sozinho passou (5 de 5) e a segunda execução da suíte inteira passou (177 de 177). Fica para você decidir se o painel administrativo precisa de um ajuste de desempenho antes de a base crescer.
