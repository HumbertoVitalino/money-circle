<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-06T02:55:13Z — kept the first delivery's persona names (Carla; Rafa e Ana) so homologação testers recognise them; Caio is a third-member context only, not a persona. Default example split 60/40 stated once at the top of stories.md.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-06T02:55:13Z — merged closely related requirements into one story to land at 25 (the Q3 "medium" range): frozen Division folded into US1.3, refusal decision into US2.2, stop-sharing into US4.2. Cost: US1.3 is the largest story.
- 2026-12-06T02:55:13Z — requirements gaps accepted as risk (R-02 VR/VA in shared organizer, R-06 pending expenses on exit) left as notes in US6.2 and US2.2/US7.2 rather than inventing rules in acceptance criteria.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
