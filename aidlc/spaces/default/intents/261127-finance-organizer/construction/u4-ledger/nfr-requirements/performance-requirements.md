# Requisitos de Desempenho — U4 Registro completo (`u4-ledger`)

**Entradas:**
- Desenho funcional da U4: `functional-spec.md` (F1–F7) e `rules.md` (BR14.x–BR18.x) em `construction/u4-ledger/functional-design/`.
- NFR1 e NFR2 de `requirements`.
- `LedgerPortV1` e `AccountPortV1` em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.

As metas da U1 à U3 continuam valendo. A numeração segue a delas.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.12 | Registrar avulso, recorrente ou parcelado responde rápido. | Até 700 ms em 95% das vezes no servidor, pela métrica de duração, inclusive a compra em 24 parcelas. | NFR1, BR14.7, BR17.1 |
| NFR1.13 | Garantir o mês não atrasa a lista. | Com 30 séries no organizador, garantir um mês já gravado leva até 50 ms; gravar 25 meses de uma série leva até 300 ms; gravar 72 meses de uma série parada (NFR10.10) leva até 500 ms; 30 séries paradas há 5 anos (cerca de 2.160 linhas) levam até 2 s, abaixo do `statement_timeout` de 5 s. Medido em teste de integração. | NFR1, BR15.6 |
| NFR1.14 | A lista do mês continua rápida com ocorrências e parcelas. | A meta de NFR1.4 (300 ms com 1.000 lançamentos no mês) vale com as marcas "recorrente" e "n/N". | NFR1, BR14.8 |
| NFR1.15 | Totais do mês e dos 6 meses saem de consultas agregadas. | `getMonthTotals` até 100 ms e `getMonthlyTotals` de 6 meses até 300 ms, com 10.000 lançamentos no organizador. | NFR1, BR14.9 |
| NFR1.16 | Apagar um organizador grande, com o assinante do Ledger, cabe no tempo. | Com 5.000 lançamentos, 30 séries, 50 compras e 10 membros, até 5 s no servidor. | NFR1, BR18.1 |
| NFR2.4 | O caminho mínimo continua com três ações. | Os testes ponta a ponta da U1 e da U3 continuam passando: "Mais opções" fica recolhido por padrão. | NFR2 |
