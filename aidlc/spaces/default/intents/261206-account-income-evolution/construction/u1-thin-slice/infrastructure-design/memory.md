<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T15:07:45Z — Carry to the Code Generation plan (infrastructure-design review, verdict READY, 2 Major to settle before the thin-slice PR): (1) homologação backup path: backup.sh names files orcabeto-producao-*, backup.md has no homologação section, the dump has no migration history, so restoring old structure over a migrated DB needs a written procedure; add a homologação backup checkbox to the PR template for the thin-slice PR; (2) NFR2.4 depends on the hosted projects not exposing schema app in the Data API: config.jsonc is local only; add a check (check-auth-config style or ambientes.md step) for homologação and produção. Minors: pg_stat_statements works as postgres without superuser (fix wording); lock order starts with auth.users taken by app.lock_my_account; pipeline also runs dependency audit, gitleaks, browser bundle check and /api/saude/config; record the window where old code runs on the new schema between migrar and publicar; PR template migration-compatibility box vs the declared U1 exception; homologação read-only pass goes before the Lighthouse cookie step with a stable data-testid.
