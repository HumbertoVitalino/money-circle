# Resumo do Build and Test: onboarding guiado

## Situação do build

Não confirmado nesta etapa. O `next build` roda dentro do comando de ponta a ponta, que não pôde rodar por falta de memória nesta máquina. Na Code Generation, com o mesmo código da aplicação, tipos, lint, formatação e `next build` passaram. Os pré-requisitos estão em `build-instructions.md`.

## Tipos de teste

Estratégia Minimal, escopo express: não há arquivos de instrução além dos da Code Generation.

| Tipo | Onde roda | Nesta etapa |
| --- | --- | --- |
| Unidade e componentes | Node e jsdom | 608 testes, todos passaram |
| Integração | Supabase local | Interrompido por falta de memória |
| Ponta a ponta, com axe | Chromium pelo Playwright | Não rodou (memória) |
| Suíte inteira com cobertura | Node, jsdom e Supabase local | Não rodou (memória) |

## Cobertura esperada

Piso de 80% de cobertura de linhas para o projeto inteiro (`vitest.config.ts`), medido na suíte inteira. Não há alvo por unidade.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| TC-COV | `team.md` › Testing Posture › Cobertura; `vitest.config.ts` › thresholds.lines | ≥ 80% de linhas na suíte inteira | Não medido aqui | `npx vitest run --coverage` não rodou (memória); fica com o `ci.yml` do pull request | build-and-test | Unverified |
| TC-GREEN | Testing Contract › obligations.scope_floor | Suíte existente toda verde | Unidade e componentes desta mudança: 608 de 608 | `test-results.md`; integração e ponta a ponta não rodaram | build-and-test | Unverified |
| TC-REQ | Testing Contract › obligations.strategy_volume[0] | Um teste verificável por requisito (FR1.1–FR6.4, NFR1–NFR5) | Testes existem para todos; os de integração e ponta a ponta não rodaram aqui | `cross-unit-traceability.md`, `test-results.md` | build-and-test | Unverified |
| TC-HAPPY | Testing Contract › obligations.strategy_volume[1] | Um teste de caminho feliz por componente novo | Todos têm, e passaram | `test-results.md` (Node e jsdom) | build-and-test | Met |
| TC-CI | `team.md` › Testing Posture (testes no CI antes do merge) | Testes rodando no CI antes do merge | — | — | — | N/A: the plan runs no CI Pipeline (a etapa ci-pipeline está fora do plano; o `ci.yml` que já existe roda no pull request) |

## Prontidão

- **Build:** não confirmado aqui; passou na Code Generation.
- **Testes:** parcial. Unidade e componentes estão verdes; integração, ponta a ponta e cobertura ficam com o `ci` do pull request, por sua escolha.
- **Publicação:** só depois do `ci` verde no pull request para `develop`.

## Limitações

- A memória livre desta máquina (1,9 GB de 15,7 GB) não comportou a integração e a ponta a ponta junto com o Docker.
- O comportamento em navegador real (passos guiados, folha de convite, telas do convidado e axe) foi conferido aqui só em jsdom. O Chromium o confere no `ci`.
- NFR5 (conta de homologação chegando ao Painel) e NFR6 (3 duplas) acontecem em homologação, depois do merge.
