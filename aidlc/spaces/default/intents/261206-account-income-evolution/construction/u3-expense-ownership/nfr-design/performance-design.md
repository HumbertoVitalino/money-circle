# Desenho de desempenho — U3 ("de quem é" e confirmação)

**Entradas:**
- `performance-requirements.md` de U3 (NFR1.19 a NFR1.26 e NFR1.31);
- o volume de referência de Q1;
- `reliability-design.md` de U3 (o gatilho);
- os índices de hoje (`20261203025558_u4_ledger.sql`): `transaction_organizer_list_idx`, `transaction_category_usage_idx`, `installment_purchase_organizer_idx`, `installment_purchase_card_idx` e `recurring_series_organizer_last_idx`.

Nada de cache nem de trabalho assíncrono. Cada leitura vai direto ao banco, que é o que permite a atualidade de NFR1.23 e NFR9. As metas cabem em consultas por índice e em gatilhos que não leem tabelas grandes.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.19 | `listMonthExpenses` continua usando `transaction_organizer_list_idx`. As marcas de BR7.3 saem de um `left join` com `app.membership` (nome da pessoa nomeada e se está ativa) pela chave primária. Nenhuma consulta extra por linha. | O join pela chave cabe na página de 50 linhas. |
| NFR1.20 | O gatilho faz no máximo duas leituras pela chave primária de `app.membership`: a participação de quem grava e a trava da participação nomeada, as duas numa só chamada a `app.ledger_write_context`, feita só com `member`. O resto é comparação em memória. A ponte com `split_mode` não lê nada. | O custo do gatilho fica perto de constante. |
| NFR1.21 | A resposta faz um `UPDATE` da linha pela chave e um `UPDATE` do grupo, que é filtrado por `recurring_series_id` ou `installment_purchase_id`, mais `owner_membership_id` e `pending`. O filtro do grupo usa o índice parcial de pendentes (NFR1.31), que tem poucas linhas. | O grupo tem no máximo 24 parcelas ou 36 ocorrências (NFR1.27). |
| NFR1.22 | As consultas são:<br>- **pendentes:** `where ownership = 'member' and confirmation_status = 'pending' and owner_membership_id = any(:minhas_participacoes_ativas)`;<br>- **recusados:** `where ownership = 'member' and confirmation_status = 'refused' and author_membership_id = any(:minhas_participacoes_ativas)`.<br>`:minhas_participacoes_ativas` vem de uma leitura de `app.membership` por `person_id`, que tem índice. As listas são limitadas a 100 itens, com ordem por data decrescente. As séries e compras pendentes entram por `union all` com as mesmas condições nas suas tabelas. | Os índices parciais respondem por participação sem tocar os outros gastos. |
| NFR1.23 | `getMyShareInputs(from, to)` lê `app.transaction` de cada organizador ativo da pessoa, por `transaction_organizer_list_idx` (`organizer_id`, data), dentro do intervalo de meses. Ela devolve só `month`, `organizerId`, `amountCents`, `rule` e as cotas já calculadas da Divisão (as de U1, ou o snapshot nos meses congelados). A `rule` é calculada no SQL por um `case` igual a BR7.4. | Uma consulta por intervalo, sem trazer descrição. |
| NFR1.24 | `app.refuse_pending_on_exit` faz um `UPDATE` por tabela com `owner_membership_id = :p and confirmation_status = 'pending'`, pelo índice parcial, e um `UPDATE` das séries `confirmed` da participação, filtrado por `owner_membership_id` (são até 20 no volume). | Poucas linhas e índice próprio. |
| NFR1.25 | O teste de plano (como `tests/integration/u2-income/plans.test.ts`) roda `EXPLAIN (FORMAT JSON)` nas consultas de NFR1.19, NFR1.21 e NFR1.22, com 1.000 organizadores de fundo. Ele falha se aparecer `Seq Scan` nas três tabelas. | Mesmo método de U1 e U2. |
| NFR1.26 | `private.split_expense_total` troca `split_mode = 'split'` por `ownership = 'split'`. O mesmo índice continua servindo, porque o filtro por organizador e mês vem primeiro. | Sem custo novo. |
| NFR1.31 | Seis índices parciais `btree`, dois por tabela:<br>- `<tabela>_pending_owner_idx on (owner_membership_id) where confirmation_status = 'pending'`;<br>- `<tabela>_refused_author_idx on (author_membership_id) where confirmation_status = 'refused'`.<br>Eles são criados na migração de U3 depois da conversão, quando ainda não há linha `pending` nem `refused`, e por isso nascem vazios. | Índices pequenos, que crescem só com as pendências. |

## Como as metas são medidas

Como em U1 e U2, os testes de desempenho ficam em `tests/integration/u3-ownership/performance.test.ts`:
- o volume de Q1 é montado por SQL num `beforeAll`;
- `VACUUM ANALYZE`;
- 10 aquecimentos e 100 medidas de cada operação, com o p95 comparado à meta.

O registro rápido e a edição continuam medidos pelo Lighthouse da conferência de homologação.
