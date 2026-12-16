<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T15:05:00Z — As políticas de inserção das reações de ativação foram colocadas em NFR3.5. Elas respondem ao achado Minor da revisão do Functional Design sobre quem pode inserir antes de existir participação. NFR3.6 leva ao banco a garantia de um espaço pessoal por pessoa, que era o achado Major de unicidade.
- 2026-11-28T15:05:00Z — NFR12 (backup) foi tratado na U1 como entrega do script e do passo a passo. O backup semanal e o teste de restauração ficam como atividade sua antes da abertura (B7).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T15:05:00Z — As versões das dependências não foram escritas no documento, só a regra de fixá-las no lockfile no começo do B1. Isso evita documentar versões que envelhecem ou que não pude conferir.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T15:05:00Z — Falta conferir se a Vercel do plano gratuito aceita as funções em `gru1` (NFR6.2) e qual o prazo de pausa do Supabase (NFR9.5). As duas coisas são conferidas no B1.
