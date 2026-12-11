<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T15:15:00Z — "ORM" (Q2 B) virou o Drizzle para as tabelas. As políticas de Row Level Security, os papéis e as funções ficam em migrações SQL à mão, porque são o coração do isolamento e precisam ser revisados linha a linha.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-11-28T15:15:00Z — O perfil (`user_profile`) passou a ser gravado na primeira entrada confirmada, não no cadastro, como estava em F1 do Functional Design. Sem sessão no cadastro, o Row Level Security não deixaria gravar. Isso também resolve o achado sobre o email ainda não verificado. A mudança está declarada em `security-design.md`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T15:15:00Z — Sem retentativa automática no servidor, para nenhuma gravação de dinheiro se repetir sem a pessoa ver. A chave de idempotência cobre a repetição pela tela.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T15:15:00Z — O Supabase precisa aceitar um papel de login próprio (`app_server`) pelo pooler. Isso é conferido no B1, e a alternativa é o papel padrão do pooler com os mesmos limites de privilégio.
