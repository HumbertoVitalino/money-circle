# Requisitos de Escala — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `functional-spec.md` e `rules.md` da U6, NFR10 de `requirements`, `LedgerPortV1` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR10.14 | As rendas são lidas por organizador e mês por índice, e o total dividido sai da consulta agregada do Ledger. | Teste de plano com 10 membros, 5 anos de rendas e 10.000 lançamentos, depois de `VACUUM ANALYZE`. | NFR10, BR20.8 |
| NFR10.15 | O congelamento grava todos os meses fechados em poucas instruções, não uma por mês e membro. | Teste de integração conta as instruções com 10 membros e 24 meses. | NFR10, BR20.9 |
