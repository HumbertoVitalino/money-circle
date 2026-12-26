<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-04T00:40:00Z — sem perguntas: a sessão viva vai no mesmo comando que abre a transação, e aceite e último uso num cookie assinado, o que concilia NFR14.15, NFR14.8 e NFR10.16 sem ida extra ao banco; o SMTP do Auth reaproveita a conta Resend da U3.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T00:45:00Z — o link de recuperação passou a ser gasto no "Continuar" (token_hash), não ao salvar a senha; BR21.10 e F4 do Desenho Funcional foram alinhados nesta etapa para separar "já foi usado" de "expirou" com o marcador recovery_link_use.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-04T00:40:00Z — a remoção em auth.users pelo dono das migrações precisa ser provada no Supabase local antes do resto da Code Generation; sem a permissão, BR21.17 volta ao Desenho Funcional.
