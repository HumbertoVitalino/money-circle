# Requisitos de Observabilidade — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `functional-spec.md` e `rules.md` da U6, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.13 | As ações e leituras novas gravam o registro estruturado e a métrica da U1 com estes códigos: `split.view`, `income.save`, `income.visibility`, `income.consent_withdraw`, `split.freeze` (com a quantidade de meses congelados, como número) e `transaction.split_mode`. Nenhum registro ou rótulo leva renda, proporção, cota, nome ou identificador. | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os códigos acima. | NFR13 |
| NFR13.14 | A métrica de sucesso (BR20.14) é uma consulta documentada em `docs/operacao/observabilidade.md`, só de leitura, que devolve a quantidade de organizadores com dois meses seguidos fechados. | A consulta roda no teste de integração e devolve só um número. | NFR13, AC5.4.3 |
| NFR11.9 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 à U5 verdes. | Saída do comando. | NFR11 |

Não há alerta nem painel novo.
