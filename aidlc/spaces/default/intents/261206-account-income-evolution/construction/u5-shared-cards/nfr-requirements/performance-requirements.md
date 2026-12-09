# Requisitos de desempenho — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- o desenho funcional de U5: `functional-spec.md` (F1, F8, F10 a F12) e `rules.md` (BR3.3, BR3.4, BR4.1 a BR4.6, BR6.1 a BR6.4);
- NFR1 de `requirements`;
- contratos 2, 6, 12 e 13 de `contract-summary`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`;
- as respostas Q1 e Q2 de `nfr-requirements-questions.md`.

As metas de U1 a U4 (NFR1.1 a NFR1.46) continuam valendo. As de baixo acrescentam o que U5 traz.

**Como as metas de servidor são medidas:** como em U1 a U4. O teste de integração roda contra o Supabase local do `npm run verify`, depois de `VACUUM ANALYZE`, com 10 execuções de aquecimento e 100 medidas. O p95 é o 95º menor tempo das 100.

**Volume de referência de U5 (Q1):**
- o volume de U4 (três organizadores compartilhados com 10 membros, 36 meses e 10.000 gastos cada, e 1.000 organizadores de fundo);
- um cartão de Rafa compartilhado com Ana, os dois membros dos três organizadores, com 300 compras por mês de fatura nos 36 meses;
- essas compras ficam espalhadas pelos três organizadores e pelos Pessoais de Rafa e de Ana, com 10% delas parceladas;
- 5 pagamentos e 5 repasses por fatura;
- 1.000 cartões de fundo, de outras pessoas, cada um com 50 compras por mês.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.47 | A fatura responde rápido para o dono e para a convidada. | `app.card_invoice` de um mês responde em até 500 ms no servidor em 95% das vezes, com o volume de referência, medido para Rafa e para Ana. A resposta inclui as compras visíveis, a soma do resto, a parte da convidada com a Divisão de cada organizador, os pagamentos e os repasses. | NFR1, F10, BR4.1, BR6.1, Q1, Q2 |
| NFR1.48 | A lista de cartões traz a fatura do mês de cada um numa leitura só. | `listMyCards` devolve, para cada cartão próprio ou compartilhado, o total e a situação da fatura do mês atual, numa consulta só, nunca uma chamada de `app.card_invoice` por cartão. Meta: até 300 ms no servidor em 95% das vezes, com 5 cartões. Um teste de unidade com os dublês conta as chamadas. | NFR1, F1, R10 |
| NFR1.49 | Lançar no cartão não deixa o registro rápido mais lento. | `canUseCard` e `getClosingDay` respondem em até 50 ms cada no servidor em 95% das vezes. Criar uma compra à vista ou parcelada no cartão fica dentro das metas de escrita do registro rápido de U1 a U3, com a conferência do cartão feita no banco (NFR2.34). Os testes ponta a ponta do registro rápido continuam passando. | NFR1, NFR1.5, F8, BR3.1 |
| NFR1.50 | As ações do cartão respondem rápido. | Convidar, responder, cancelar, parar de compartilhar, lançar ou apagar pagamento e lançar ou apagar repasse respondem em até 300 ms cada no servidor em 95% das vezes. | NFR1, F4 a F6, F11, F12 |
| NFR1.51 | A fatura usa índice. | `app.transaction` e `app.installment_purchase` ganham um índice parcial em `(card_id, invoice_month)` onde `card_id` não é nulo. `app.invoice_payment` e `app.invoice_transfer` têm índice em `(card_id, invoice_month)`. Com o volume de referência e os 1.000 cartões de fundo, o plano de `app.card_invoice` não faz `Seq Scan` em `app.transaction` nem em `app.installment_purchase`, as tabelas grandes. Conferido com `EXPLAIN` no teste de plano, como em U1 a U4. As tabelas de pagamento e repasse são pequenas, então o planejador pode escolher ler tudo: para elas, um teste do catálogo confere que o índice existe, sem exigir o plano. | NFR1, NFR1.39, Q1 |
| NFR1.52 | A tela da fatura abre em até 3 s no celular com 4G. | **Medida:** o Largest Contentful Paint da fatura do mês (R12), na mediana de 3 execuções do Lighthouse (perfil mobile, 4G simulado, só a categoria desempenho), fica em até 3.000 ms. É a mesma métrica de NFR1.40. **Onde:** (1) na conferência de homologação, com a conta de teste fixa como dona de um cartão. O passo de semeadura de hoje (`scripts/seed-dashboard-reference.mjs`, job "semear" de `deliver.yml`, com os segredos que já existem) ganha, de forma idempotente, o "Cartão (referência)" da conta, com cerca de 50 compras na fatura do mês nos três organizadores de referência e no Pessoal dela. Sem convidada: a homologação não tem uma segunda conta de teste, e nenhum segredo novo é criado (NFR5.5). A visão da convidada é medida só em (2); (2) no `npm run verify`, contra `next start` e o Supabase local com o volume de referência completo, para o dono e para a convidada. Uma falha em (1) deixa `entrega-homologacao` vermelha; uma falha em (2) falha o `verify`. | NFR1, NFR1.40, F10, Q2 |
| NFR1.53 | O bloco "Cartões" não atrasa o painel. | O bloco carrega no seu próprio `Suspense`, como os blocos de U4, e o painel continua dentro de NFR1.40 com ele. | NFR1, NFR1.40, F1, BR1.1 |

**Na tela:** a fatura mostra primeiro o total e a situação, e depois as compras. O seletor `< fatura de [mês] >` responde antes da lista.
