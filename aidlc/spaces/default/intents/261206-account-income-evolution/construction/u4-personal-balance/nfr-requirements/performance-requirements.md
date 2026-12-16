# Requisitos de desempenho — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- o desenho funcional de U4: `functional-spec.md` (F1 a F10, "Desempenho") e `rules.md` (BR1.1 a BR8.4);
- NFR1 de `requirements`;
- contratos 1, 2, 3, 4 e 5 de `contract-summary`;
- ADR-012 e B4 de `bolt-plan.md`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`;
- a resposta Q1 de `nfr-requirements-questions.md` e a decisão de U3 sobre a função restrita das somas.

As metas de U1 a U3 (NFR1.1 a NFR1.31) continuam valendo. As de baixo acrescentam o que U4 traz.

**Como as metas de servidor são medidas:** como em U1 a U3. No teste de integração, contra o Supabase local do `npm run verify`, fazemos 10 execuções de aquecimento e 100 medidas, depois de `VACUUM ANALYZE`. O p95 é o 95º menor tempo das 100.

**Volume de referência de U4 (Q1):**
- três organizadores compartilhados com o volume de U1: 10 membros, 36 meses e 10.000 gastos cada, 20% Só de [nome], 20 séries e 50 compras parceladas;
- a pessoa medida é membro dos três e tem o Pessoal com 1.000 gastos em 36 meses;
- ela tem 3 fontes de renda, 1 ajuste e 1 entrada avulsa por mês, e o patrimônio informado há 36 meses;
- há 1.000 organizadores de fundo, de outras pessoas.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.32 | O saldo de um mês responde dentro do critério do ADR-012. | `getMonthBalance` do mês atual, percorrendo os 36 meses, responde em até 1 s no servidor em 95% das vezes, com o volume de referência. As três leituras de NFR1.35 rodam em paralelo; o orçamento é o da mais lenta (até 500 ms, NFR1.34), mais a do patrimônio (até 50 ms, feita antes delas), mais o cálculo do domínio (até 100 ms), o que deixa folga dentro de 1 s. Esse teste roda logo depois da porta do PersonalBalance, antes das telas (B4). Se passar de 1 s, entra o resumo guardado por mês antes das telas (ADR-012). | NFR1, ADR-012, F5, BR4.1, BR4.5, Q1 |
| NFR1.33 | As somas da minha parte vêm de uma função restrita, com folga. | `getMyShareInputs` de 36 meses nos 4 organizadores da pessoa responde em até 400 ms no servidor em 95% das vezes, pela função restrita que soma sem a checagem de RLS linha a linha. Esta linha também substitui a meta de 12 meses de NFR1.23 de U3: com a função restrita, 12 meses passam a responder em até 250 ms; o resto de NFR1.23 (leitura sem cache) continua valendo. | NFR1, NFR1.23, F5, decisão de U3 |
| NFR1.34 | A Divisão de todos os meses e organizadores vem numa leitura só. | `getMyShares` de 36 meses nos 3 organizadores compartilhados responde em até 500 ms no servidor em 95% das vezes, com o volume de referência. | NFR1, F5, BR3.2 |
| NFR1.35 | O saldo faz três leituras por intervalo, em paralelo, nunca uma por mês e organizador. | Um teste de unidade com os dublês conta as chamadas e confere que as três começam antes de qualquer uma terminar: o saldo de um mês faz uma leitura de entradas (`getMonthlyIncomeTotals`), uma de somas (`getMyShareInputs`) e uma de Divisão (`getMyShares`), seja qual for o número de meses e organizadores. | ADR-012, F5, revisão 1 |
| NFR1.46 | As entradas de todos os meses vêm rápido. | `getMonthlyIncomeTotals` de 36 meses responde em até 200 ms no servidor em 95% das vezes, com as 3 fontes, 1 ajuste e 1 entrada avulsa por mês do volume de referência; e `getStartingWealth` em até 50 ms. | NFR1, F5, BR4.1, revisão 1 |
| NFR1.36 | Os blocos do painel respondem rápido cada um. | `getMyMonthBreakdown` e `getMyMonthExpenses` de um mês respondem em até 500 ms cada no servidor em 95% das vezes, com o volume de referência. | NFR1, F4, F6, BR5.2 a BR5.4 |
| NFR1.37 | As Pendências respondem rápido. | A leitura das Pendências (para confirmar, recusados e esperas da pessoa de BR6.3) responde em até 600 ms no servidor em 95% das vezes, com o volume de referência e as 50 pendências e 50 recusados de U3. | NFR1, F8, BR6.1 a BR6.3 |
| NFR1.38 | O topo do organizador responde rápido. | `getMonthExpenseTotals` (com `outsideTotalCents`) e `getMyOrganizerShare` respondem em até 300 ms cada no servidor em 95% das vezes. | NFR1, F9, BR7.1, BR7.4 |
| NFR1.39 | As funções novas usam índice. | Com o volume de referência e os 1.000 organizadores de fundo, os planos da função restrita das somas, da leitura dos organizadores deixados e da lista do mês de todos os organizadores não fazem `Seq Scan` em `app.transaction`, `app.recurring_series` nem `app.installment_purchase`. Conferido com `EXPLAIN` no teste de plano, como em U1 a U3. | NFR1, NFR1.25, Q1 |
| NFR1.40 | O painel abre em até 3 s no celular com 4G, com o histórico do critério do ADR-012. | **Medida:** o Largest Contentful Paint do painel, na mediana de 3 execuções do Lighthouse (perfil mobile, 4G simulado, só a categoria desempenho), fica em até 3.000 ms. É a mesma métrica e o mesmo limite de NFR1.1 da primeira entrega (`deliver.yml`). **Onde:** em duas execuções. (1) Na conferência de homologação, com a conta de teste fixa. Antes do Lighthouse, um passo idempotente da conferência garante que essa conta tem o patrimônio informado há 36 meses e é membro de 3 organizadores compartilhados, com 36 meses de gastos e cerca de 100 gastos por mês cada (perto do uso real). (2) No `npm run verify`, contra `next start` e o Supabase local com o volume de referência completo, o mesmo Lighthouse no painel, como sinal do critério com o pior caso. Uma falha em (1) deixa `entrega-homologacao` vermelha; uma falha em (2) falha o `verify`. | NFR1, NFR1.1, ADR-012, BR5.1, Q1, revisão 1 |

**Na tela:** cada bloco do painel carrega por si (F4, passo 2). O seletor de mês responde antes dos blocos, e um bloco lento não segura os outros.
