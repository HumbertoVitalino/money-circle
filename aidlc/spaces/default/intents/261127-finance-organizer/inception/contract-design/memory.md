<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T14:26:40Z — A tabela de contratos tem uma linha por porta de componente, não uma por aresta do grafo. Cada porta lista as unidades que a oferecem e as que a consomem, porque as unidades acrescentam operações a portas criadas na U1.
- 2026-11-28T14:26:40Z — As portas foram escritas como interfaces TypeScript, o "outro formato" que a etapa permite, porque as chamadas são no mesmo processo. Os eventos foram escritos em AsyncAPI, com `x-publisher` e `x-subscribers`, para a lista de assinantes ficar verificável.
- 2026-11-28T14:26:40Z — Os pontos de extensão da interface entraram como contrato 8. Eles respondem ao R-06 da revisão do Units Generation, que foi aceito como risco, sem mexer nos documentos de unidades já aprovados.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T14:26:40Z — A pessoa escolheu versão por contrato (Q5 B), mesmo com um deploy só. As regras dizem que a versão antiga sai num pull request próprio quando o TypeScript não mostra mais consumidores, para não acumular versões.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T14:26:40Z — As reações na mesma transação (Q4 A) dependem de uma forma de abrir transações com a sessão da pessoa que o cliente HTTP do Supabase não oferece. Isso ficou registrado nas perguntas em aberto, bloqueando a U1, para o NFR Design decidir.
