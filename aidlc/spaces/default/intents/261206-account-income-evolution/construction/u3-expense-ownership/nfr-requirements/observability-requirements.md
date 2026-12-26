# Requisitos de observabilidade — U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho funcional de U3: `rules.md` (BR8.3) e `functional-spec.md` (F2 a F5);
- NFR7 de `requirements`;
- `docs/operacao/observabilidade.md` e os requisitos de observabilidade de U1 e U2, que continuam valendo.

A observabilidade continua a de hoje: uma linha estruturada por ação, lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U3 só acrescenta códigos.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR7.13 | Cada ação nova tem o seu código. | `transaction.ownership` (troca o `transaction.split_mode` de hoje, inclusive Fica só minha e Dividir de um recusado), `transaction.confirm` e `transaction.refuse`. Teste do registrador: os três saem como estão. | BR8.3 |
| NFR7.14 | Os resultados distinguem engano, conflito e defeito. | `outcome` é `ok`, `validation`, `not_found`, `conflict` (resposta a um gasto que não espera mais) ou `unexpected`. Teste dos handlers com cada caso. | BR2.3, NFR7 |
| NFR7.15 | A operação sabe consultar as ações novas. | `docs/operacao/observabilidade.md` ganha os três códigos e a consulta `route like 'transaction.%'` com a taxa de `conflict` e de `unexpected`. Sem painel e sem alerta novos. | NFR7 |
| NFR7.16 | A saída registra só que a reação rodou. | A reação do Ledger à saída não escreve linha própria com contagens ligadas à pessoa; o registro da saída que existe continua sendo o único. | NFR7, BR6.1 |
