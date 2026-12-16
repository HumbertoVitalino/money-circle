<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-06T03:05:33Z — the organizer header total and "minha parte" leave out pending/refused expenses, mirroring FR6.4's "fora dos totais da Divisão"; FR9.1 does not say it explicitly, so it is recorded as an assumption in mockups.md.
- 2026-12-06T03:05:33Z — rough sketches contradicted approved requirements in places (patrimônio "A partir de" field, negative patrimônio accepted, invite expiry, VR "Atualizar saldos" and "Onde gastei" by place); requirements won, listed as known corrections rather than asked.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T03:05:33Z — an invited person's own Pessoal purchase on the owner's shared card is not in her "parte" under FR13.4; left for functional design.
