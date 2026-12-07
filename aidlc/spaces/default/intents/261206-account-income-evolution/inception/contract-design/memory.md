<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-06T13:59:08Z — IncomeSplitPortV1 and the ShareInputV2 rule field were shaped so the PersonalBalance never receives income values or other members' descriptions; the restricted-function blocks list what they never return because Q2 made them contracts.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-06T14:04:58Z — Revision after Request Changes: freeze_split_on_exit kept its real signature and the consent-withdrawn path; a transaction-local mark from end_membership (contract 16) gives the freeze the leaving person in U1; the invoice gained notVisibleSumCents; month_split never returns a source count; the dependency document now names LedgerPortV2.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T13:59:08Z — freeze_split_on_exit in U1 needs the leaving person before end_membership clears it; the review found the contract wrote it as U5-only and dropped the consent-withdrawn path.
