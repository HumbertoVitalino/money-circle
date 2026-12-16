<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T12:20:00Z — Revisão 1 (R-03): a resposta passa a levar a versão vista (`confirmation_revision`), em vez de comparar valor e data enviados pela tela; cobre também mudança de quem é, séries e compras.
- 2026-12-07T12:20:00Z — Revisão 1 (R-01): a marca dos caminhos restritos só vale com `current_user` dono das funções; `set_config` sozinho não protege, porque `authenticated` tem INSERT na tabela inteira.
- 2026-12-07T12:20:00Z — Revisão 1 (R-02): índices parciais por pessoa e situação, em vez de índice composto por organizador.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T12:25:00Z — Revisão 2 (Minor): levar ao desenho não funcional e ao plano de código o papel dono das funções restritas (checagem de `current_user`) e a coluna `confirmation_revision` com a regra de incremento, que `entities.md` ainda não lista.
