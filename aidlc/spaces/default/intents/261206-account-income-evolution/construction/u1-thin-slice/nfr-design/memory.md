<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-06T15:00:35Z — Kept the person lock on the profile row (Q1) rather than an advisory lock; the FK-lock conflict is fixed by the lock strength, not by changing the mechanism.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T15:00:35Z — Carry to the Code Generation plan (review R-01..R-05 of nfr-design, verdict READY): (1) lock the profile with FOR NO KEY UPDATE, not FOR UPDATE, because membership/card/organizer FKs take FOR KEY SHARE; write one global lock order (membership first, then profiles by id) and add concurrent tests freeze vs accept invitation and vs create card; (2) recount freeze statements against the current function (two deletes, split_expense_total internals) and assert invariance with a loose cap instead of 6/10; (3) define how tests enable and reset pg_stat_statements; (4) test with has_function_privilege that no role executes app.person_month_incomes and that non-consenting income is never summed; (5) a source write when the profile row is gone (concurrent account deletion) fails with a clear error.
