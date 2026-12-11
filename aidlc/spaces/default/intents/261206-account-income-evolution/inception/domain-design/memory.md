<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-06T13:34:08Z — the summary-confirmation note about avoiding cycles (Ledger->Cards, Benefits->Ledger, invoice and benefit checks in restricted DB functions) was my own design, not asked as a question; it is recorded as ADR-013, ADR-015 and ADR-017.
- 2026-12-06T13:34:08Z — ADR-006 of the first delivery is marked superseded by ADR-013 and ADR-005 is extended by ADR-016, continuing the numbering instead of restarting.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-06T13:40:14Z — revision after Request Changes: admitted the Ledger→Cards→Organizers→Ledger cycle instead of claiming none (ADR-017), added ADR-018 for AccountDeleted subscriber order, picked app.answer_expense_confirmation and a trigger for the benefit check, moved the IncomeSplit→PersonalIncome read out of depends_on, fixed a YAML quoting error that broke the catalogue parse.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-06T13:34:08Z — balance computed on read month by month from the start month keeps one formula and no stored state, at the cost of read time with many months (NFR1); a stored per-month summary is left to NFR design.
- 2026-12-06T13:34:08Z — three new or changed restricted SQL functions (invoice, benefit owner check, month_split from profile income) duplicate TypeScript rules and need equivalence tests, accepted to avoid cross-owner RLS openings and call cycles.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T13:34:08Z — the invited person's own Pessoal purchase on the owner's card and her part under FR13.4 is still open from refined mockups; the invoice function contract must settle it in functional design.
