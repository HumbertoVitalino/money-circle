<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T17:25:49Z — Janela de meses por participação: NFR2.24 (e) diz "abril não vem" e "um mês coberto pelas duas conta uma vez só, pela ativa". Interpretei como uma regra só entre participações da mesma pessoa no mesmo organizador: a mais nova vale a partir do mês em que entrou, a mais antiga vale até o mês anterior a isso ou até a saída. Uma pessoa com uma só participação continua vendo todos os meses, como hoje, para não excluir gastos com data anterior à criação do organizador.
- 2026-12-07T17:25:49Z — NFR7.20 escreve os resultados em minúsculas (`validation`, `not_found`); o registrador aceita só `ok`, `unexpected` e códigos de DomainError em maiúsculas. Mantive os códigos do registrador (`VALIDATION`, `NOT_FOUND`) e registrei a correspondência no desenho.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T17:25:49Z — O orçamento de NFR1.32 nos requisitos soma "a mais lenta das três" porque supõe as leituras em paralelo no banco. O pool tem `max: 1` e `max_pipeline: 1` (src/platform/db/client.ts), então elas rodam em sequência na conexão da instância. O desenho mantém o `Promise.all` (NFR1.35 continua verdadeiro na porta) e refaz o orçamento como soma, com uma divisão de metas por leitura que cabe em 1 s. As metas de cada leitura (NFR1.33, NFR1.34, NFR1.46) continuam as dos requisitos.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T17:25:49Z — Pool com uma conexão mantido (em vez de subir para 3 e ter paralelismo real): o limite de clientes do pooler no plano gratuito e a decisão NFR10.2 da primeira entrega valem para todas as ações; o ganho seria só no painel. Revisto se NFR1.32 falhar, antes do resumo guardado do ADR-012.
- 2026-12-07T17:25:49Z — `getMyShares` por uma função de intervalo do IncomeSplit (`app.my_month_splits`) que chama `app.month_split` por dentro, em vez de 108 chamadas do servidor: tira as idas e voltas entre `gru1` e `sa-east-1` e mantém uma só regra da Divisão (sem cálculo novo que precise de teste de equivalência).
- 2026-12-07T17:25:49Z — Organizadores deixados agregados sem categoria (`category_id` nulo) na função das somas: o painel mostra uma linha só "(você saiu)", e assim nenhum identificador de categoria de um organizador deixado sai do banco.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T17:16:58Z — Lacuna real: `app.end_membership` apaga `person_id` do vínculo encerrado (u1_income_profile.sql:696-702), então nada liga a pessoa às participações que ela encerrou depois da transação da saída. BR3.3, NFR2.24 e NFR3.30 pressupõem "a participação encerrada que é dela", acessível por `auth.uid()`. Nenhum artefato de U4 definiu esse caminho; levado à pessoa como Q1 de nfr-design-questions.md.
- 2026-12-07T17:40:00Z — A revisão saiu READY, com dois pontos médios para a geração de código resolver: (1) saída e volta ao mesmo organizador no mesmo mês — o congelamento guarda a cota no vínculo antigo e a janela ativa procura pelo novo; (2) `app.my_share_inputs` precisa ser uma função só (plpgsql com a guarda e a consulta), coberta pelo teste do catálogo. Dois baixos: a chamada de `app.my_left_month_splits` não sabe sozinha se há saídas, e o orçamento de 980 ms ainda não foi medido com `app.month_split`.
