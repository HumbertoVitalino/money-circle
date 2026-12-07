<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T12:55:00Z — Sem perguntas: nenhuma mudança de infraestrutura, e a migração não apaga dados nem toca a produção. A conferência de homologação não muda: o registro de R$ 50,00 que ela já faz passa pelo gatilho novo; nomear e responder ficam na conferência manual, porque a conta de teste não tem segundo membro.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T13:00:00Z — Revisão 1 (READY com um Major de texto): corrigido depois do veredito. A conferência de homologação cobre só o caminho curto do gatilho no Pessoal; o compartilhado fica nos testes e na conferência manual. Também foram anotados o backup na promoção para `main` e o efeito da volta atrás sobre pendências.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
