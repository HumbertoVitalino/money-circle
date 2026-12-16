# Requisitos de desempenho — U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho funcional de U3: `functional-spec.md` (F1 a F8) e `rules.md` (BR1.1 a BR9.2);
- NFR1 de `requirements`;
- contratos 2, 11 e 12 de `contract-summary`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`;
- a resposta Q1 de `nfr-requirements-questions.md`.

As metas de U1 e U2 (NFR1.1 a NFR1.18) continuam valendo. As de baixo acrescentam o que U3 traz.

**Como as metas de servidor são medidas:** como em U1 e U2. No teste de integração, contra o Supabase local do `npm run verify`, fazemos 10 execuções de aquecimento e 100 medidas, depois de `VACUUM ANALYZE`. O p95 é o 95º menor tempo das 100.

**Volume de referência de U3 (Q1):**
- o organizador medido tem 10 membros, 36 meses e 10.000 gastos (o de U1);
- 20% dos gastos são Só de [nome];
- 50 gastos esperam a resposta da pessoa medida, e 50 que ela lançou foram recusados;
- o organizador tem 20 séries e 50 compras parceladas de até 24 parcelas;
- a pessoa medida está em 10 organizadores com esse volume.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.19 | A lista do mês continua rápida com as marcas. | `listMonthExpenses` (página de 50) com as marcas de BR7.3 responde em até 300 ms no servidor em 95% das vezes, com o volume de referência. | NFR1, F6, BR7.3, Q1 |
| NFR1.20 | Registrar e editar continuam rápidos com a regra da gravação no banco. | Registrar um gasto Só de [nome], editar um confirmado (reconfirmação) e mudar de quem é respondem em até 300 ms no servidor em 95% das vezes, com o volume de referência e o gatilho de BR3.6 e a ponte de BR8.4 ligados. | NFR1, F1, F4, BR3.6, BR8.4 |
| NFR1.21 | Confirmar e recusar respondem rápido, também numa série ou compra. | `app.answer_expense_confirmation` responde em até 300 ms no servidor em 95% das vezes: num gasto avulso, numa compra de 24 parcelas e numa série com 36 ocorrências esperando a mesma pessoa (BR5.2). | NFR1, F2, BR2.4, BR5.2 |
| NFR1.22 | As listas de pendências, que o painel de U4 vai ler, respondem rápido. | `listMyPendingConfirmations` e `listMyRefusedExpenses` respondem em até 300 ms cada no servidor em 95% das vezes, com o volume de referência nos 10 organizadores. O plano lê só os gastos da situação procurada pelos índices parciais de NFR1.31, sem varrer os 10.000 gastos de cada organizador (conferido no teste de plano de NFR1.25). | NFR1, F7, BR7.5, Q1 |
| NFR1.23 | A parte de cada um, que o saldo de U4 vai ler, responde rápido e atual. | `getMyShareInputs` de 12 meses responde em até 400 ms no servidor em 95% das vezes, com o volume de referência nos 10 organizadores. É lida do banco a cada chamada, sem cache: um teste de integração confirma que, logo depois de uma resposta, de uma recusa ou de uma saída, a próxima leitura já mostra a mudança (base para NFR9, que U4 cumpre). | NFR1, NFR9, F7, BR7.4 |
| NFR1.24 | A saída do organizador continua cabendo na transação da saída. | Com o volume de referência, a reação do Ledger à saída (BR6.1) acrescenta até 300 ms à saída, além do congelamento de NFR1.4. Medido em teste de integração. | NFR1, F5, BR6.1 |
| NFR1.25 | Os planos usam índice. | Com o volume de referência e mais 1.000 organizadores de fundo, os planos de NFR1.19, NFR1.21 e NFR1.22 não fazem `Seq Scan` em `app.transaction`, `app.recurring_series` nem `app.installment_purchase`. Conferido com `EXPLAIN` no teste de plano, como em U1 e U2. | NFR1, Q1 |
| NFR1.31 | As pendências e a saída têm índice próprio. | A migração de U3 cria índices parciais nas três tabelas (`app.transaction`, `app.recurring_series`, `app.installment_purchase`): um em `owner_membership_id` onde `confirmation_status = 'pending'` (lista de quem responde, BR7.5, e saída, BR6.1) e um em `author_membership_id` onde `confirmation_status = 'refused'` (lista de quem lançou, BR7.5). Os índices de hoje (`transaction_organizer_list_idx`, `transaction_category_usage_idx`) começam por `organizer_id` e não servem para ler as pendências de uma pessoa em 10 organizadores. O teste de plano de NFR1.25 confere que esses índices são usados. | NFR1.22, NFR1.29, BR6.1, BR7.5, revisão 1 (R-02) |
| NFR1.26 | A Divisão continua dentro da meta de U1 com o filtro novo. | `app.month_split` responde em até 400 ms (meta de NFR1.1) com o volume de referência e o filtro `ownership = 'split'` (BR7.1). | NFR1.1, BR7.1 |

**Na tela:** NFR1 continua valendo. O registro rápido e a edição continuam utilizáveis em até 3 segundos no 4G, medidos pelo Lighthouse da conferência de homologação, como hoje.
