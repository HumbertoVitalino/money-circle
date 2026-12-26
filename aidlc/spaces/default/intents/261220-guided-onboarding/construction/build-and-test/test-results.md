# Resultados dos testes: onboarding guiado

Execução de 2026-12-21, na branch `feature/guided-onboarding` (commits `a8c789e`, `5cf09c9` e `19c1048`), nesta máquina (Windows 11, Node 24.16.0, Supabase local no Docker).

## Build

`npm run build` não foi rodado sozinho nesta etapa. O `next build` é feito pelo Playwright, no comando de ponta a ponta, que não rodou (veja abaixo).

Na Code Generation, horas antes, com o mesmo código da aplicação:
- tipos, lint e formatação passaram;
- o `next build` passou dentro do `npm run verify`.

## Comandos executados

| Comando | Onde roda | Código de saída | Resultado |
| --- | --- | --- | --- |
| Unidade e componentes (`unit-test-instructions.md`): `npx vitest run --project unit src/onboarding src/account src/organizers …` | Node e jsdom | 0 | 67 arquivos, 589 testes, todos passaram, 0 pulados (76 s) |
| Complemento, com os componentes que o comando acima não alcança: `npx vitest run --project unit "src/app/(app)/invite" "src/app/(app)/onboarding-handlers.test.ts" "src/app/(app)/organizer-handlers.test.ts" "src/app/(app)/SwitchArea.test.tsx"` | Node e jsdom | 0 | 4 arquivos, 19 testes, todos passaram |

## Comandos não concluídos

| Comando | Motivo |
| --- | --- |
| Integração: `npx vitest run --project integration tests/integration/onboarding tests/integration/u3 tests/integration/u4-balance` | Interrompido pelo sistema por falta de memória (1,9 GB livres de 15,7 GB). Não é falha de teste: nenhum resultado chegou a sair. |
| Ponta a ponta: `npx playwright test e2e/onboarding e2e/u3/invite.spec.ts e2e/u4-balance/welcome.spec.ts` | Não iniciado, pela mesma falta de memória. |
| Suíte inteira com cobertura: `npx vitest run --coverage` | Não iniciado, pela mesma falta de memória. |

Você escolheu deixar esses três para o `ci` do pull request (resposta "Deixar para o CI"). O `.github/workflows/ci.yml` roda o `npm run verify` completo em todo pull request para `develop`, e uma falha bloqueia o merge.

### Referência: a última rodada completa, na Code Generation

Feita com o mesmo código da aplicação; não é evidência desta etapa.

- **Unidade e integração com cobertura:** 409 arquivos e 4298 testes, todos passaram. Cobertura de linhas de 87,85% (9387/10685).
- **Ponta a ponta:** 187 passaram e 3 falharam, em Chromium.
  - As 3 falhas estavam em `e2e/u1-brand/panel.spec.ts` e `e2e/u6-savings/savings.spec.ts`. Os testes foram ajustados ao novo fluxo e os 5 testes desses dois arquivos passaram numa reexecução.
  - O comando de ponta a ponta desta mudança passou com 11 de 11.

## Falhas

Nenhum teste executado nesta etapa falhou.

## Cobertura

Não medida nesta etapa. O piso de 80% de linhas fica com o `ci` do pull request.

## Target Verification Matrix (final)

| Target ID | Expected | Actual | Evidence | Owning Stage | Verdict |
| --- | --- | --- | --- | --- | --- |
| TC-COV | ≥ 80% de linhas na suíte inteira | Não medido aqui | `npx vitest run --coverage` não rodou (memória); será rodado pelo `ci.yml` no pull request | build-and-test | Unverified |
| TC-GREEN | Suíte existente toda verde | Só unidade e componentes desta mudança: 608 de 608 | Comandos acima; integração, ponta a ponta e o restante da unidade não rodaram aqui | build-and-test | Unverified |
| TC-REQ | Um teste por requisito | Testes existem para todos os FR e NFR1–NFR5 (`cross-unit-traceability.md`), mas os de integração e ponta a ponta não rodaram aqui | Comandos acima | build-and-test | Unverified |
| TC-HAPPY | Caminho feliz por componente novo | Todos os componentes novos têm teste de caminho feliz, e todos passaram | Os dois comandos de unidade acima (Node e jsdom) | build-and-test | Met |
| TC-CI | Testes no CI antes do merge | — | — | — | N/A: the plan runs no CI Pipeline |

## Resultado

Build and Test não passou nesta máquina, por limitação de ambiente: três alvos ficaram `Unverified` porque a integração, a ponta a ponta e a suíte com cobertura não rodaram por falta de memória.

Você aceitou isso, escolhendo deixar esses testes para o `ci` do pull request. Nenhum alvo foi relaxado. Nenhuma falha aponta para o código, então não há volta à Code Generation.

Os comportamentos de navegador (passos guiados, folha de convite, telas do convidado, axe) foram conferidos aqui só em jsdom, não em navegador real. O Chromium do Playwright vai conferi-los no `ci`.
