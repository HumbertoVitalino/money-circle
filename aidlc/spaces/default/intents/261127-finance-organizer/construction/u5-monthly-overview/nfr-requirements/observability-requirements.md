# Requisitos de Observabilidade — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `functional-spec.md` e `rules.md` da U5, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.12 | As leituras e a exportação gravam o registro estruturado e a métrica de duração e resultado da U1, com estes códigos: `overview.month`, `overview.balances` e `overview.export`. A exportação registra só a quantidade de linhas, como número. Nenhum registro ou rótulo leva valor, nome, descrição ou identificador. | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os códigos acima. | NFR13 |
| NFR11.8 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 à U4 verdes. | Saída do comando. | NFR11 |

Não há alerta nem painel novo.
