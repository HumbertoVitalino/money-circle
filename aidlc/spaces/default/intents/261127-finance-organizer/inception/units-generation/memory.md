<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T14:16:13Z — A aprovação do plano (passo 4 da etapa) ficou dentro do resumo confirmado; o resumo trouxe recorte, número de unidades, tipos e dependências, e a pessoa respondeu "Looks correct". Isso evitou duas perguntas seguidas sobre o mesmo conteúdo.
- 2026-11-28T14:16:13Z — "Por componente" (Q1) com "cerca de 6" (Q2) foi lido, depois de Q8, como a fatia fina mais uma unidade por componente de domínio, e as áreas de tela foram junto. Isso deu 7 unidades, todas `service`.
- 2026-11-28T14:16:13Z — Os contratos dos eventos (AccountDeleted, OrganizerDeleted, MembershipEnded) foram colocados na U1. Assim, cada unidade implementa a sua reação (Q7) sem depender da unidade que publica o evento.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T14:16:13Z — Os cartões foram para a U4 em vez da U7 (Q9) para desfazer o ciclo Account → IncomeSplit → Ledger → Account. Com isso, a U7 ficou como última unidade possível, e a pessoa manteve assim (Q10), sabendo que a abertura para pessoas de fora espera todas as unidades.
- 2026-11-28T14:16:13Z — A U4 cria o segundo organizador direto nas tabelas nos testes de "Hoje · Casa", em vez de depender da U3. Isso preserva U2, U3 e U4 como paralelas.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T14:16:13Z — Os pontos R-01, R-03, R-05 e R-06 da revisão do Domain Design, aceitos como risco, ficaram com uma unidade dona: R-01 e R-05 na U4, R-03 na U6, R-06 na U3 e na U7. Cada um está nas notas de implementação dessas unidades, para o Functional Design resolver.
