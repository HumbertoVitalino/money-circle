# Requisitos de Desempenho — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- Desenho funcional da U5: `functional-spec.md` (F1–F5) e `rules.md` (BR19.1–BR19.14) em `construction/u5-monthly-overview/functional-design/`.
- NFR1 e NFR2 de `requirements`.
- `LedgerPortV1` e `MonthlyOverviewPortV1` em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.

As metas da U1 à U4 continuam valendo, inclusive NFR1.13 (garantir o mês) e NFR1.15 (totais), que a U5 consome. A numeração segue a delas.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.17 | O início fica utilizável em 3 segundos no 4G com o BalanceCard. | O BalanceCard e a primeira página da lista chegam numa única ida ao servidor; no servidor, até 400 ms em 95% das vezes com 10.000 lançamentos no organizador, pela métrica de duração. A meta de 3 s no 4G é conferida pelo teste ponta a ponta com rede limitada do Playwright, como na U1. | NFR1, BR19.14, AC3.1.3 |
| NFR1.18 | O Resumo carrega totais, categorias e 6 meses juntos. | Até 600 ms no servidor em 95% das vezes com 10.000 lançamentos e 30 séries no organizador, medidos em teste de integração. | NFR1, BR19.5, BR19.14 |
| NFR1.19 | O saldo no seletor não atrasa o seletor. | Com 20 organizadores, os saldos chegam em até 300 ms no servidor, a mesma meta do seletor da U3 (NFR1.8); o seletor abre sem esperar os saldos. | NFR1, BR19.7, AC4.4.1 |
| NFR1.20 | A exportação cabe no tempo de uma função. | Com 10.000 lançamentos em 3 organizadores e 10 anos de história, o arquivo fica pronto em até 8 s no servidor, abaixo do tempo máximo da função na Vercel; medido em teste de integração. | NFR1, BR19.8 |
