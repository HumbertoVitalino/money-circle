<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-06T14:51:28Z — The waiting state showing who lacks income is accepted by AC1.2.2/AC1.2.3; recorded as NFR7.6 rather than hidden.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-06T14:51:28Z — First review found the logger ROUTE allowlist would turn the new income_source codes into unknown; NFR7.3 now requires adding the prefix. Freeze refusals listed in full (a-d plus 22023).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-06T14:51:28Z — Freeze statement cap measured with pg_stat_statements as invariance (same count for 3 vs 36 months, 2 vs 10 members) instead of a timing-only target.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
