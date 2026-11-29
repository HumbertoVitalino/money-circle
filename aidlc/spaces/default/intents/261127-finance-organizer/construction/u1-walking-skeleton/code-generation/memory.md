<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-11-28T22:30:00Z — Uma Server Action não define status HTTP; o limite de tentativas volta no estado da ação com "Muitas tentativas…" e a métrica registra RATE_LIMITED, em vez do 429 do desenho.
- 2026-11-28T22:30:00Z — Localmente, o endereço de quem pede é fixo ("local"); x-forwarded-for só é confiável com VERCEL=1.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-11-28T22:30:00Z — user_profile usa ON CONFLICT DO NOTHING sem alvo, no lugar de ON CONFLICT (person_id) de security-design.md §3: a ativação concorrente batia no índice único de email e abortava a transação.
- 2026-11-28T22:30:00Z — Next 16 e Supabase CLI 3.4: src/proxy.ts no lugar de middleware.ts e supabase/config.jsonc no lugar de config.toml.
- 2026-11-28T22:30:00Z — Arquivos fora do plano: scripts/local-env.mjs (senha local do app_server), e2e/homologacao/entrega.spec.ts e playwright.homologacao.config.ts (etapa 7 do deliver.yml).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-11-28T22:30:00Z — CSP com unsafe-inline em scripts, sem domínios de terceiros; uma CSP com nonce fica para depois.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-11-28T22:30:00Z — .gitattributes com eol=lf para o checkout no Windows não passar CRLF ao Prettier.
- 2026-11-28T22:30:00Z — Desligar a proteção de prévias da Vercel para a conferência da homologação.
