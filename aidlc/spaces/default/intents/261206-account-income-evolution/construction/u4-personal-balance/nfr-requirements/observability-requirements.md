# Requisitos de observabilidade — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- o desenho funcional de U4: `rules.md` (BR4.1, BR8.3) e `functional-spec.md` (F1 a F5);
- NFR7 de `requirements`;
- `docs/operacao/observabilidade.md` e os requisitos de observabilidade de U1 a U3, que continuam valendo.

A observabilidade continua a de hoje: uma linha estruturada por ação, lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U4 acrescenta códigos e um erro de conferência; os registros seguem NFR7.17 (nunca valores nem nomes).

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR7.18 | Cada ação nova tem o seu código. | `starting_wealth.set` (primeira gravação e mudança, com `created` verdadeiro ou falso), `welcome.defer` e `dashboard.read` (um por bloco do painel, com o nome do bloco e o `outcome`, sem valores). Teste do registrador: os códigos saem como estão e nenhum campo tem centavos. | BR8.3, NFR7 |
| NFR7.19 | Uma conta que não fecha é um defeito visível. | Quando a conferência de NFR3.26 ou a soma de NFR3.24 falha, o servidor registra `outcome` `unexpected` com o código `balance.sum_mismatch` ou `balance.overflow`, o mês e os identificadores dos organizadores, sem valores, e a tela mostra o erro do bloco. Teste do handler com cada caso forçado nos dublês. | BR4.1, NFR3 |
| NFR7.20 | Os resultados distinguem engano, ausência e defeito. | `outcome` é `ok`, `validation` (valor fora do intervalo, `month.beforeStart`, `month.invalid`), `not_found` (sem patrimônio) ou `unexpected`. Teste dos handlers com cada caso. | BR1.1, BR4.6, NFR7 |
| NFR7.21 | A operação sabe consultar as ações novas. | `docs/operacao/observabilidade.md` ganha os códigos e a consulta `route like 'dashboard.%'` com a taxa de `unexpected` por bloco, e a de `balance.sum_mismatch`. Sem painel e sem alerta novos. | NFR7 |
