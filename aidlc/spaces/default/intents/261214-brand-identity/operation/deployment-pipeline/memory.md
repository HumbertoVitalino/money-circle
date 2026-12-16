<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
- 2026-12-16T05:40:00Z — as quatro perguntas da etapa foram respondidas por Claude com a opção recomendada, sem perguntar, como você pediu na noite de 2026-12-16; cada resposta escolhida é a que não muda o fluxo nem decide nada que seja seu (merge, produção, limite do CI).
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
- 2026-12-16T05:40:00Z — o limite de 45 minutos do `ci.yml` está apertado (37 a 46 minutos nas últimas execuções); subir o limite ou dividir o job fica para você.
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
