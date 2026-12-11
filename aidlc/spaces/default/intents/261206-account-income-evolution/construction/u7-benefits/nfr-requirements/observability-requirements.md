# Requisitos de observabilidade — U7 (VR/VA e textos legais)

**Entradas:** o desenho funcional de U7, NFR7 de `requirements`, o registrador de `src/platform/log/` e os requisitos de observabilidade de U6 (NFR7.27 a NFR7.29).

| ID | Requisito | Como é verificado | Origem |
|---|---|---|---|
| NFR7.31 | Cada ação de U7 tem a sua rota no registrador, com `outcome` e `durationMs`:<ul><li>`benefits.create`, `benefits.rename`, `benefits.archive` e `benefits.restore`;</li><li>`benefits.recharge`, `benefits.delete_recharge` e `benefits.recharges`;</li><li>`benefits.usage`.</li></ul>O `outcome` segue os códigos que o projeto já usa (`ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `unexpected`). | Teste do registrador com as rotas de U7. | NFR7 |
| NFR7.32 | Um gasto recusado pela conferência do benefício aparece na rota de gasto que já existe, com `outcome: VALIDATION` e o código `benefit.notUsable`, sem o identificador do benefício. | Teste do handler do registro de gasto. | NFR7, BR2.1 |
| NFR7.33 | A filtragem dos registros por `route` começando com `benefits.` entra em `docs/operacao/observabilidade.md`, como a de `savings.` em U6. | Revisão do documento no pull request. | NFR7 |
