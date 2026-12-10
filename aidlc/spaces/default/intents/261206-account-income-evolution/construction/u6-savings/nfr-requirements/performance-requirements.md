# Requisitos de desempenho — U6 (caixinhas)

**Entradas:**
- o desenho funcional de U6:
  - `functional-spec.md`: F1, F3 a F8;
  - `rules.md`: BR1.4 a BR1.10 e BR2.1 a BR2.4;
- NFR1 de `requirements`;
- contratos 5 e 8 de `contract-summary`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`.

As metas de U1 a U5 (NFR1.1 a NFR1.57) continuam valendo. As de baixo acrescentam o que U6 traz.

**Como as metas de servidor são medidas:** como em U1 a U5. O teste de integração roda contra o Supabase local do `npm run verify`, depois de `VACUUM ANALYZE`, com 10 execuções de aquecimento e 100 medidas. O p95 é o 95º menor tempo das 100.

**Volume de referência de U6 (decisão):** o volume de U5 e mais:
- para a pessoa medida, 20 caixinhas (5 arquivadas), com 30 movimentos por mês nos 36 meses, ou seja, 1.080 por caixinha ativa;
- 1.000 pessoas de fundo, cada uma com 3 caixinhas e 10 movimentos por mês.

É uma pessoa muito acima do uso real, para que a meta valha com folga.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.58 | O saldo lê as aplicações e os resgates numa consulta só. | `getMonthlyMovements(from, to)` faz uma consulta agrupada por mês, nunca uma por mês nem uma por caixinha, e responde em até 100 ms no servidor em 95% das vezes com o volume de referência e 36 meses. O painel continua dentro de NFR1.40. Um teste de unidade com os dublês conta as chamadas. | NFR1, NFR1.40, BR2.1 |
| NFR1.59 | As ações das caixinhas respondem rápido. | Criar, renomear, atualizar o valor, arquivar, restaurar, aplicar, resgatar e apagar movimento respondem em até 300 ms cada no servidor em 95% das vezes, com o volume de referência. Aplicar, resgatar e apagar incluem a marca de invalidação. | NFR1, F2 a F7 |
| NFR1.60 | As leituras de caixinha e de movimento usam índice. | Índices:<ul><li>`app.savings_movement`: `(person_id, month)`, para o saldo, e `(box_id, occurred_on desc)`, para o histórico;</li><li>`app.savings_box`: `person_id`;</li><li>o índice único de NFR2.39.</li></ul>Com o volume de referência, o plano de `getMonthlyMovements` e o do histórico não fazem `Seq Scan` em `app.savings_movement`. Conferido com `EXPLAIN` no teste de plano, como em U1 a U5. | NFR1, NFR1.39, NFR1.51 |
| NFR1.61 | A tela Investimentos (R13) abre em até 3 s no celular com 4G. | O teste ponta a ponta mede R13 utilizável (topo e lista) em até 3 s com 4G simulado, como a troca de organizador de U3 (`e2e/u3/switch.spec.ts`), com 20 caixinhas. | NFR1, F1, R13 |
| NFR1.62 | O bloco "Investimentos" não atrasa o painel. | O bloco carrega no seu próprio `Suspense`, como os blocos de U4 e U5, e o painel continua dentro de NFR1.40 com ele (Lighthouse do `verify` e da homologação). | NFR1, NFR1.40, BR2.4 |

**Na tela:** R13 mostra primeiro o topo (total, saldo e patrimônio) e depois a lista. O histórico de uma caixinha é lido só quando ela é aberta, com os 50 movimentos mais recentes e "Ver mais".
