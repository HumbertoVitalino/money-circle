<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T14:50:00Z — AC3.4.1 pede "quem registrou", e as telas (T3) não mostram autor no espaço pessoal. BR4.11 resolve assim: a linha sempre carrega o autor, e a tela só o mostra em organizadores compartilhados.
- 2026-11-28T14:50:00Z — O nome de exibição ficou só em UserProfile na U1. A cópia em Membership e a fonte da verdade do nome ficam com a U3 (R-06 do Domain Design).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-11-28T14:50:00Z — A chave contra duplicados (FR2.7, da U4) foi adiantada para a U1, por decisão da pessoa (Q3). Ela está explicada em `reverse` no `traceability.json` como BR4.6.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T14:50:00Z — Uma falha ao preparar o espaço pessoal desfaz tudo e se repete na próxima entrada, porque `activatedAt` só é gravado junto com o resto. A alternativa era gravar a ativação e criar o espaço depois, o que deixaria pessoas sem espaço.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T14:50:00Z — Os fluxos F2 e F4 dependem da forma de abrir a transação com a sessão da pessoa, que o NFR Design desta unidade decide.
