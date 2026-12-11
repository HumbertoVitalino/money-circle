<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T17:37:25Z — Nenhuma etapa anterior fixou o endereço do painel. Mantive o painel em `/inicio`, que já é onde a pessoa chega ao entrar e onde o Lighthouse do `deliver.yml` mede hoje; assim a conferência de homologação não muda de URL. As Pendências ganham `/pendencias`.
- 2026-12-07T17:37:25Z — Sem perguntas nesta etapa: não há serviço, região, plano ou segredo novo. As escolhas que restaram (um trabalho próprio para a semente, o Lighthouse do `verify`) seguem regras do time já afirmadas.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T17:37:25Z — `reliability-design.md` diz que a semente grava "pelas mesmas funções do produto, nunca direto nas tabelas". O patrimônio é a exceção: `app.set_my_starting_wealth` fixa o mês atual como início, e o gatilho não deixa mudá-lo, então a semente insere a primeira linha com o início 36 meses antes como dona da tabela (só em homologação, só na conta de teste fixa). Organizadores e gastos seguem pela sessão da conta de teste, com a RLS e os gatilhos valendo.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T17:37:25Z — A semente roda num trabalho próprio do `deliver.yml` (`semear`), não dentro de `conferir`: só ele recebe a senha do banco de homologação, e o trabalho que roda Playwright e Lighthouse continua sem ela. Custa um trabalho a mais (cerca de 1 minuto) por entrega em `develop`.
- 2026-12-07T17:37:25Z — O mês de início da semente acompanha o calendário (sempre 36 meses antes): quando muda, a semente apaga e recria a linha de patrimônio da conta de teste. Assim o Lighthouse mede sempre o mesmo tamanho de histórico, em vez de um histórico que cresce mês a mês.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T17:45:00Z — A revisão saiu READY, com pontos para a geração de código: (1) alto: o ponta a ponta de homologação procura `fab-add`, a primeira linha "Alimentação" e "Hoje" em `/inicio`; o painel precisa manter o botão de registrar, e a semente não pode pôr gastos com data de hoje ou futura no mês atual acima do gasto novo; (2) `semear` precisa de `environment: homologacao` literal e `if: github.ref_name == 'develop'` (o `migrar` não confere a referência do projeto, ao contrário do que o desenho diz); (3) `.lighthouseci/` no `.gitignore` e no `.prettierignore`; (4) detalhar a semente: como cria organizadores e categorias, uma fonte de renda da conta de teste, membros, datas e `add-mask` da URL do banco; (5) `timeout-minutes` no `semear` e o status `entrega-homologacao` ficando pendente, não vermelho, quando ele falha.
