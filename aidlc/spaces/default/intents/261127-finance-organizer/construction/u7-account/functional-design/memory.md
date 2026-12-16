<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-03T23:58:00Z — no cadastro por email o perfil só nasce na ativação, então o aceite do formulário viaja com o cadastro pendente (SignupAcceptance) e vira PolicyAcceptance na ativação, com a data original; "Antes de começar" serve tanto ao primeiro acesso pelo Google (Q1) quanto ao novo aceite de cada versão (Q2).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-03T23:58:00Z — a exclusão foi definida como tudo ou nada incluindo o acesso, em vez de gravar e remover do provedor depois; a forma técnica fica para o NFR Design, com a marca de exclusão pendente como alternativa se a remoção não couber na mesma transação.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-03T23:58:00Z — o tempo de inatividade da sessão no provedor pode ser recurso de plano pago; o NFR Design precisa decidir como contar os 30 dias sem uso por aparelho no plano gratuito.
