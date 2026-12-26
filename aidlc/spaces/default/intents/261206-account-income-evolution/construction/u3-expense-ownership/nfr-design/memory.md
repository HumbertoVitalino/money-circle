<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T12:35:00Z — Sem perguntas nesta etapa: as decisões em aberto (papel dono, revisão, índices, ordem do gatilho, trava) já vinham fixadas pelos requisitos revisados; o resto segue padrões das migrações existentes.
- 2026-12-07T12:35:00Z — Q2 realizada na saída: a série confirmada da pessoa que saiu vira refused em `refuse_pending_on_exit`, e `ensure_series_month` só copia. Ocorrências já escritas (até 12 meses à frente) continuam confirmadas, como a resposta Q2 diz ("as que já existiam continuam dela").

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T12:45:00Z — BR6.1 ampliada para a série `member confirmed` por causa de Q2 de NFR Requirements; BR6.2 continua valendo para as ocorrências e parcelas já escritas. A guarda de repetição passa a olhar também essas séries.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T12:45:00Z — Revisão 1 (R-01): o gatilho é `security invoker` e `authenticated` não alcança `private`; os auxiliares foram para `app` (`decide_confirmation` pura e `ledger_write_context` definer com guarda de membro ativo), em vez de tornar o gatilho definer, o que anularia a conferência de `current_user`.
- 2026-12-07T12:45:00Z — Revisão 1 (R-02): o caminho restrito vem antes da revisão, para a cópia da revisão nas funções restritas não ser sobrescrita.
- 2026-12-07T12:35:00Z — Uma função de gatilho por tabela chamando uma `decide_confirmation` comum, em vez de uma função genérica por `TG_TABLE_NAME`: as colunas de reabertura ficam explícitas e testáveis por tabela.
- 2026-12-07T12:35:00Z — A trava da participação nomeada fica no gatilho (via auxiliar `security definer`), não só no caso de uso: cobre toda gravação, inclusive as do código anterior.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T12:50:00Z — Revisão 2 (Minor): no plano de código, escrever uma só ordem de travas para a resposta (participação nomeada `for share`, linha, série ou compra, grupo por `id`), alinhando NFR2.14 passo 4 com NFR3.15.
