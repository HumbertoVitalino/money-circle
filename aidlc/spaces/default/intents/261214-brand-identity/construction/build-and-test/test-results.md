# Resultados de build e testes: identidade visual Aconchego

Rodados em 2026-12-16, sobre os commits `7a30a38` (código da U4) e `767f8b4` (registros), que fecham as cinco unidades. Nenhum arquivo de código mudou nesta etapa.

## Onde cada coisa rodou

- **Na sua máquina:** os comandos de cada unidade (Vitest e `node --test`) e a verificação do projeto da intenção.
- **No CI do PR #22** (GitHub Actions, `ubuntu-latest`, banco local do Supabase criado do zero): o `npm run verify` inteiro.

O `npm run verify` também foi iniciado na sua máquina, mas o próprio Claude Code o interrompeu porque a máquina ficou sem memória (cerca de 1,9 GB livres de 16 GB). Ele não foi reiniciado por conta própria. A evidência da suíte inteira é o mesmo comando no CI, sobre o mesmo commit.

## Build

| Comando | Onde | Resultado |
|---|---|---|
| `npx tsc --noEmit` | CI | passou (20,1 s) |
| `npx eslint . --max-warnings=0` | CI | passou (20,1 s) |
| `npx prettier --check .` | CI | passou (12,8 s) |
| `npm run build` (feito pela ponta a ponta, contra `next build` e `next start`) | CI | passou |
| `node scripts/check-font-budget.mjs` | CI | passou |

## Testes de cada unidade (comandos de `unit-test-instructions.md`, sem repetição)

| Unidade | Comando | Resultado |
|---|---|---|
| U1 | `npx vitest run --project unit src/ui-kit/tokens.test.ts … "src/app/(app)/perfil/account-handlers.test.ts"` (dentro do comando de verificação da intenção, 04:00) | 40 arquivos, 477 testes, todos passaram |
| U2 | `npx vitest run --project unit src/app/_landing src/ui-kit/brand/brand-rules.test.ts src/ui-kit/BrandMascot src/ui-kit/Icon src/platform/http` | 10 arquivos, 145 testes, todos passaram |
| U3 | `npx vitest run --project unit src/ui-kit/Sheet … src/platform/http` | 32 arquivos, 266 testes, todos passaram |
| U4 | `npx vitest run --project unit src/ui-kit/Sheet src/ui-kit/QuickAdd … src/app/politica-de-privacidade` (revisão da U4, 03:58) | 63 arquivos, 773 testes, todos passaram |
| U5 | `npx vitest run --project unit src/organizers/infrastructure/invitation-mailer.test.ts src/ui-kit/brand src/ui-kit/tokens.test.ts` | 7 arquivos, 152 testes, todos passaram |
| U1 e U5 | `node --test scripts/check-font-budget.test.mjs scripts/apply-auth-config.test.mjs scripts/check-auth-config.test.mjs` | 30 testes, todos passaram |

Os comandos de ponta a ponta de cada unidade (`e2e/u1-brand`, `e2e/landing`, `e2e/u3-shared`, `e2e/u4-screens`, `e2e/u5-emails` e os demais) estão todos dentro do `npx playwright test` inteiro abaixo.

## Suíte inteira (`npm run verify` no CI)

Run 49714950025, tentativa 2, de 04:49 a 05:27 (37 min 42 s): `verify: todas as etapas passaram.` A verificação `ci` do PR #22 está verde. Os números abaixo são dessa tentativa; a tentativa 1 deu os mesmos totais.

| Etapa | Resultado |
|---|---|
| Unidade e integração com cobertura (`npx vitest run --coverage`) | 392 arquivos, 4.147 testes, todos passaram (1.211 s) |
| Cobertura de linhas | **87,79%** (8.910 de 10.149), acima do piso de 80% |
| Ponta a ponta (`npx playwright test`, Chromium emulando o Pixel 7, pt-BR, axe) | **177 de 177** (9,7 min) |
| Orçamento de fontes | passou |
| Painel e fatura (Lighthouse, `scripts/lighthouse-dashboard.mjs`) | passou (290,6 s) |
| Testes dos scripts de operação, varredura de segredos (gitleaks) e variáveis privadas fora do pacote do navegador | passaram |

### O limite de 45 minutos do CI

A primeira execução do CI (run 49714950025, tentativa 1) passou em todas as etapas até as fontes e foi cortada no meio da última, o Lighthouse do painel e da fatura, pelo limite de 45 minutos do job (`timeout-minutes: 45` em `.github/workflows/ci.yml`). Não houve falha de teste. As execuções anteriores já chegavam perto do limite: 43 min 45 s no PR #21, com a unidade e integração em 1.527 s; nesta, a unidade e integração levaram 1.588 s e a ponta a ponta 678 s, contra 546 s. O job foi rodado de novo sem nenhuma mudança e passou inteiro em 37 min 42 s. O limite continua apertado: vale subir o limite ou dividir o job antes que ele corte de novo um pull request (por exemplo o de `develop` para `main`).

## Falhas

Nenhum teste falhou.

## Loop-Back Log

Nenhum.

## Target Verification Matrix

A matriz final, com um veredito por meta, está em `build-and-test-summary.md`: as 14 metas aplicáveis estão `Met`, e a obrigação de CI do Testing Contract é `N/A` porque o plano não roda a etapa de CI Pipeline.
