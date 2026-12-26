<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-04T12:34:40Z — as metas que só se medem em homologação (p95 pela métrica, Lighthouse, região, provedor de email, backup real) ficaram Unverified com o dono nomeado, não Not Met: a homologação ainda não existe (B1), e nada nelas foi medido e reprovado.
- 2026-12-04T12:34:40Z — NFR1.24 e NFR1.25 têm uma parte local e outra de homologação; cada parte virou uma linha própria na matriz, para a parte local não esconder a outra nem o contrário.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T12:34:40Z — correção na etapa (tentativa 1): o lint acusou `react-hooks/set-state-in-effect` em `src/app/(auth)/recuperar-senha/RecoveryForm.tsx`. O campo de email virou não controlado e o efeito escreve o email lembrado direto no elemento. A regra não foi desligada, e os 26 testes de `src/app/(auth)` passaram.
- 2026-12-04T12:34:40Z — correção na etapa (tentativa 1): `prettier --check .` acusou 39 arquivos da U7 fora do formato. Rodei `prettier --write` só neles, sem mudança de lógica.
- 2026-12-04T12:34:40Z — testes novos nesta etapa para as duas metas que a U7 deixou como GAP: NFR1.26 em `tests/integration/u7/deletion.test.ts` e a parte de integração de NFR1.25 em `tests/integration/u7/server.test.ts`. Os dois passaram em 3 rodadas seguidas.
- 2026-12-04T12:34:40Z — a checagem de rastreabilidade falhou em NFR1 e NFR11. Corrigi dois registros da Code Generation: em `u7-account/.../traceability.json`, NFR1.25 e NFR1.26 passaram de GAP a OK, com os testes novos; em `u1-walking-skeleton/.../traceability.json`, entraram NFR11.1 a NFR11.4, que a U1 construiu (`vitest.config.ts`, `scripts/verify.mjs`, `ci.yml`) e o registro tinha omitido. Depois disso a checagem passou.
- 2026-12-04T12:41:30Z — as 204 linhas da matriz foram geradas por um script temporário a partir dos requisitos, do `traceability.json` e dos testes que citam cada ID, e inseridas no resumo no lugar de um marcador. Os vereditos que não são Met foram escritos à mão. O script foi apagado em seguida.
- 2026-12-04T12:34:40Z — a primeira execução do `npm run verify` rodou enquanto eu editava `server.test.ts` e falhou na integração por isso, não por defeito do produto. A segunda execução foi feita com os arquivos prontos.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-04T12:34:40Z — NFR1.2 e NFR1.6 (até 300 ms do toque em (+) ao foco) não têm medição de tempo em nenhum teste; os testes conferem só o foco. Fica para você decidir se entra uma medição no Playwright.
- 2026-12-04T12:34:40Z — os 39 arquivos fora do Prettier tinham LF; o problema era de formato, não de quebra de linha, e passou porque a U7 só formatou parte dos arquivos tocados. O CI rodando `prettier --check` em todo pull request evita que isso se repita.
