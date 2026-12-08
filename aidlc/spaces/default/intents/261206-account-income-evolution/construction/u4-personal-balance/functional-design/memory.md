<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T16:05:00Z — O painel navega como o `MonthNav` de hoje (do mês atual para trás); por isso não houve pergunta sobre meses futuros.
- 2026-12-07T16:05:00Z — "no-split" do contrato 3 quer dizer menos de 2 membros ativos; o `no-split` interno do IncomeSplit (total dividido zero) vira `complete` com cota zero na porta.
- 2026-12-07T16:20:00Z — Uma espera sem gasto Dividido no mês não deixa o mês "parcial", porque nenhuma cota falta; Pendências mostra o mês atual sempre e os meses passados só quando têm gastos Divididos.
- 2026-12-07T16:20:00Z — Num organizador de que a pessoa saiu (Q5), um mês que não foi congelado conta zero de cota e não é "parcial": a Divisão daquele mês nunca mais terá a cota dela. (Revisto na revisão 1, R-01: o mês fica parcial com o motivo left-unsettled, que não some.)
- 2026-12-07T16:40:00Z — Revisão 1 (NOT-READY, 3 Major e 4 Minor), corrigida: ordem da situação da Divisão em BR3.2 (congelado, menos de 2 membros, espera, completo); distribuição em dois níveis em BR3.6 (categoria, depois gastos); motivo left-unsettled em BR3.3 e BR4.3; limite de privacidade da leitura dos organizadores deixados e contrato 11 na tabela; junção por nome no domínio do PersonalBalance com nomes do Categories; distribuição sobre o mês inteiro antes de paginar e teto de 100 nas Pendências; respostas de `getMonthBalance` por caso.

- 2026-12-07T16:50:00Z — Revisão 2 (READY com 1 Major e 2 Minor), corrigida depois do veredito: a minha parte de um organizador deixado é uma linha sem categoria também em "Gastos por categoria", fora do filtro de categoria de R6, e os nomes das categorias dele não são lidos; BR4.6 diz NOT_FOUND.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T16:20:00Z — Mudanças que acrescentam aos contratos 2, 3, 4 e 5 (lista do mês de todos os organizadores, esperas por intervalo com `isCaller`, total fora do topo, motivo "mês anterior parcial", meses de organizadores deixados); a atualização de `contract-summary.md` entra na Geração de Código, como em U3.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T16:20:00Z — Distribuir a cota do organizador pelos gastos e pelas categorias pelo maior resto, em vez de calcular a parte de cada gasto sozinha: assim as linhas sempre somam o topo ao centavo (FR8.3), ao custo de a parte de um gasto depender dos outros do mês.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
