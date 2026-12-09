<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-09T02:40:00Z — Sem perguntas nesta etapa, como em U4: não há serviço, região, plano, variável ou segredo novo. As escolhas que restaram (o mês da fatura medido, a saída do `semear`, a conferência da página medida) seguem regras do time já afirmadas e o desenho não funcional.
- 2026-12-09T02:40:00Z — "Mês da fatura atual" da semente foi lido como a fatura que contém ontem (`app.invoice_month(ontem, 25)`): no dia seguinte ao fechamento a fatura atual não tem nenhum dia antes de hoje, e a semente não pode gravar compra com a data de hoje sem tirar o gasto do ponta a ponta do topo da lista.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T02:40:00Z — `performance-design.md` diz que `app.my_card_invites` no `Promise.all` das Pendências "não soma tempo em série". Com o pool de uma conexão (`max: 1`), as leituras rodam uma depois da outra; o desenho de infraestrutura conta os 50 ms dentro dos 600 ms de NFR1.37 e mantém a alternativa de U4 (`max: 3`).
- 2026-12-09T02:40:00Z — `observability-design.md` cita um campo `code: 'invoice.sum_mismatch'`, que o registrador não tem. O monitoramento usa a busca por texto `invoice.sum_mismatch`, que acha o defeito como campo ou como linha própria (o padrão de U4), e deixa a escolha para a geração de código.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-09T02:40:00Z — O identificador do cartão de referência vai do `semear` para o `conferir` como saída do trabalho, e não por uma leitura no `conferir`: o `conferir` continua sem a senha do banco. Custa o identificador do cartão de teste aparecer no log da entrega, sem dado pessoal.
- 2026-12-09T02:40:00Z — O passo SQL dos resumos na volta atrás usa as pessoas de organizadores com compra cujo `counting_month` difere do mês da data, em vez de só as compras à vista com `card_id`: cobre também as compras de cartão já apagado (BR3.6), que mantêm o mês da fatura.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T02:40:00Z — Durante uma volta atrás, quem aparece como convidada em qualquer `card_share` ou lançou um repasse não consegue excluir a conta (a chave para `app.user_profile` não tem ação de exclusão, e o código anterior não chama `app.cards_on_account_deleted`). Aceitar com volta atrás curta, ou pedir `on delete set null` nessas colunas, revendo o CHECK de `card_share`?
