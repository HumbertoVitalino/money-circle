<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T15:25:00Z — A etapa é conduzida no papel de plataforma da AWS, mas a infraestrutura do projeto é Vercel, Supabase e GitHub, por decisão da equipe. Os documentos seguem o formato tabular da etapa, sem recursos da AWS.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-11-28T15:25:00Z — As migrações pelo CI (Q2) exigem a credencial do dono do banco nos segredos do GitHub. Isso amplia a regra do NFR Design, que a deixava só na máquina da pessoa. A ampliação está declarada em `infrastructure-specification.md`, com os limites: segredo por ambiente e liberado só para `develop` e `main`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T15:25:00Z — A migração e a publicação correm em paralelo depois do merge. A regra de migrações compatíveis com a versão anterior evita ter que ordenar as duas, o que a integração da Vercel com o GitHub não permite sem desligar a publicação automática.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
