# Requisitos de Desempenho — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `functional-spec.md` (F1–F6) e `rules.md` (BR20.1–BR20.14) da U6, NFR1 e NFR2 de `requirements`, `LedgerPortV1` em `contract-summary` e a stack da U1 (`technology-stack`).

As metas da U1 à U5 continuam valendo.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.21 | A aba Divisão fica utilizável em 3 segundos no 4G. | No servidor, até 400 ms em 95% das vezes com 10 membros e 10.000 lançamentos no organizador, medido em teste de integração. | NFR1, F2 |
| NFR1.22 | Salvar a renda responde rápido. | Até 300 ms no servidor em 95% das vezes. | NFR1, F1 |
| NFR1.23 | A saída de um membro com congelamento cabe na transação da saída. | Com 10 membros e 24 meses fechados, o congelamento acrescenta até 1 s à saída, medido em teste de integração. | NFR1, BR20.9 |
| NFR2.5 | O caminho mínimo do registro continua com três ações. | A seção "Dividida / Individual" vem com "Dividida" marcada e não pede toque; os testes ponta a ponta da U1, da U3 e da U4 continuam passando. | NFR2, BR20.7 |
