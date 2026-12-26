<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-07T17:30:00Z — O critério do ADR-012 (1 s no servidor, 3 s no 4G) e o modo de medir já estavam decididos; só o volume de referência foi perguntado (Q1 A, o volume de U1 a U3 com três organizadores).
- 2026-12-07T17:30:00Z — A meta de 12 meses de U3 (NFR1.23) fica mais apertada (250 ms) porque a função restrita das somas entra agora; a de 36 meses é NFR1.33.
- 2026-12-07T18:10:00Z — Revisão 1 (NOT-READY, 3 Major e 4 Minor), corrigida: patrimônio e "Fazer depois" gravados só por funções restritas, com gatilho contra mudar `start_month` e testes negativos pela API direta (NFR2.21, NFR2.22); os dois caminhos dos organizadores deixados (somas no Ledger e `app.my_left_month_splits` no IncomeSplit) com o mesmo limite e casos de remoção, volta e organizador apagado (NFR2.24); o painel no 4G medido por LCP na mediana de 3, em homologação com 36 meses e 3 organizadores e no `verify` com o volume completo (NFR1.40); leituras em paralelo e meta das entradas (NFR1.35, NFR1.46); NFR1.33 substitui a meta de NFR1.23; teto das Pendências por BR6.6 com 100; teto fechado de linhas (NFR1.41); segurança da lista do mês e do total fora do topo (NFR2.28); gravação simultânea do patrimônio com um só resultado (NFR3.31).
- 2026-12-07T18:10:00Z — Quem sai e volta ao mesmo organizador: cada participação conta só os próprios meses, e um mês coberto pelas duas conta uma vez, pela ativa (NFR2.24). O desenho funcional não tratava a volta; a regra segue a de "até o mês da saída" sem contar duas vezes.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T18:30:00Z — Revisão 2 (READY, 2 Minor): NFR1.33 ficou com um só número por intervalo; a atualização de `contract-summary.md` (contrato 11 com `app.my_left_month_splits`, contrato 3 com `listWaitingSplits(from, to)`) continua para a Geração de Código, como já registrado no desenho funcional.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T17:30:00Z — Calcular o saldo a cada leitura, sem resumo guardado, com um sinal claro para mudar (NFR1.42: 36 meses acima de 1 s ou 60 meses acima de 2 s); a atualidade (NFR9.1) sai de graça, ao custo de o tempo crescer com os meses.
- 2026-12-07T17:30:00Z — A junção das categorias por nome fica no domínio com `normalize('NFD')`, em vez de `unaccent` no banco; não muda a stack, ao custo de a chave existir só em TypeScript.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
