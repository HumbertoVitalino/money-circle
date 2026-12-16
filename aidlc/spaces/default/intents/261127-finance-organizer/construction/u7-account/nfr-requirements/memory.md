<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-04T00:30:00Z — sem perguntas nesta etapa: as metas seguem as da U1 à U6, e as escolhas abertas (remoção no provedor dentro da transação, contagem dos 30 dias no servidor, tarefa agendada no banco) ficam com a forma para o NFR Design.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T00:30:00Z — depois da segunda revisão (READY), NFR12.3 passou a exportar a lista de exclusões para o disco de backup, porque a restauração leva a tabela embora; NFR14.15 diz que a identidade passa a levar o identificador da sessão; e o token de renovação roubado e usado sem parar ficou registrado como risco aceito.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-04T00:30:00Z — backups com no máximo 5 semanas e o prazo dito na política, em vez de guardar uma lista de pessoas excluídas para reaplicar depois de uma restauração, que seria mais um dado guardado.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
