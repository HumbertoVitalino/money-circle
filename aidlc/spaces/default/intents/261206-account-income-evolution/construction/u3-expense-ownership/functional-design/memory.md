<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T12:03:00Z — BR1.4: as opções são ditas do ponto de vista de quem grava; um membro que edita um gasto de outro e escolhe "Só minha" vira member com a própria participação, já confirmado (decorrência de Q2).
- 2026-12-07T12:03:00Z — BR3.5: um confirmado de quem já saiu, editado por outra pessoa, vira recusado em vez de esperar (decorrência de Q1, revisão R-03).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T12:03:00Z — Revisão 2 (Minor): ordem entre o gatilho da situação e a ponte split_mode; série confirmada de quem saiu gerando ocorrências confirmadas; trava da participação nomeada contra a corrida com a saída; colunas de série e compra que disparam a reconfirmação; escopo da marca local. Levar ao desenho não funcional de U3.
