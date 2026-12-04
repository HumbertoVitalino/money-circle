<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-27T09:24:20Z — Q1 respondida em texto livre ("o mais próximo de DDD, separando tudo que for de regra"); li como: cada bloco é um contexto delimitado com camada de domínio em TypeScript puro (sem Supabase nem framework), casos de uso e adaptadores de infraestrutura, executado no servidor da aplicação. O Row Level Security continua no banco como controle de acesso (regra do projeto), não como regra de negócio. Levado ao resumo para confirmação.
- 2026-11-27T09:24:20Z — Exportação CSV (FR9.1), envio de convite (FR6.2) e orquestração da exclusão de conta (FR9.2) não tiveram pergunta própria; propus Exportação no bloco Visão do mês (só leitura), convites em Organizadores e a exclusão orquestrada por Conta, tudo levado ao resumo.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-27T09:24:20Z — Q8 reescrita depois da Q1: a regra da divisão no domínio TypeScript exige que o servidor leia rendas escondidas. A pessoa escolheu a regra no domínio com um único acesso restrito, em vez de uma função no banco que esconderia a renda do servidor; o risco fica concentrado nesse acesso, que precisa de testes e não pode vazar renda em logs (NFR7, NFR13).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
