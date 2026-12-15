<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-14T21:10:09Z — Os documentos já existiam quando a etapa foi retomada; foram conferidos contra o código em vez de refeitos. As respostas (Q1 A, Q2 B) e a aprovação do plano já estavam dadas. A conferência corrigiu a contagem por unidade e deu dono ao que não tinha: troca dos usos de `--gold` e `bg-black/40`, retirada do `lucide-react`, capturas finais da apresentação e botão de tema no "não encontrado".

## Deviations
- 2026-12-14T21:10:09Z — O envio dos modelos do Auth usa `scripts/apply-auth-config.mjs`, e não `supabase config push` como dizia o `design-system-mapping.md`. É o caminho que o projeto e a regra do time já usam; o `deliver.yml` só confere a configuração.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
