# Requisitos de escala — U2 (ajuste do mês e entrada avulsa)

**Entradas:** `functional-spec.md` e `rules.md` de U2, NFR1 de `requirements`, contratos 1 e 11 de `contract-summary`, a stack atual (`technology-stack`) e a resposta Q1.

Como em U1, a escala que importa é a de uma pessoa e a de um organizador. As metas de U1 (NFR1.6 a NFR1.9) continuam valendo.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR1.15 | O ajuste de uma fonte num mês é achado pela chave (fonte, mês). As avulsas de uma pessoa num intervalo de datas são achadas por índice em (pessoa, data). | Teste de plano com o volume de referência de U2 e mais 1.000 outras pessoas com 4 fontes, 12 ajustes e 120 avulsas cada (a lição de NFR1.6 em U1), depois de `VACUUM ANALYZE`. Nenhuma leitura sequencial nas tabelas de ajustes e de avulsas, nas consultas de `getMonthIncome`, `getMonthlyIncomeTotals` e `app.person_month_incomes`. | NFR1, BR1.5, BR2.6, Q1 |
| NFR1.16 | O congelamento continua com o número de instruções fixo de NFR1.7. | O mesmo teste de NFR1.7 (no máximo 10 instruções, iguais com 3 e 36 meses e com 2 e 10 membros), agora com ajustes em todos os meses. | NFR1, BR3.4 |
| NFR1.17 | `app.my_month_split_targets` é uma instrução só, que não cresce com o número de meses congelados nem de membros. | Teste de integração com 10 organizadores e 36 meses congelados: a função executa uma instrução, e o plano não tem leitura sequencial nas tabelas de vínculos e de meses congelados. | NFR1, BR3.5 |
| NFR1.18 | Salvar R4 toma a trava da pessoa uma vez só, qualquer que seja o número de linhas. | Teste de integração com 1 e com 20 linhas: o número de travas tomadas é o mesmo. | NFR1, BR1.7, BR1.8 |
