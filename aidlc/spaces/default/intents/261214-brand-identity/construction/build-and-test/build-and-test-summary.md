# Resumo de build e testes: identidade visual Aconchego

## Situação geral

**Build e testes passaram.** As cinco unidades (U1 fundação da marca, U2 apresentação, U3 componentes comuns, U4 telas do app, U5 emails, kit e guia) estão juntas nos commits `7a30a38` e `767f8b4`, e o `npm run verify` inteiro passou no CI do PR #22: tipos, lint, formatação, 4.147 testes de unidade e integração, cobertura de 87,79% das linhas, 177 de 177 testes de ponta a ponta com axe, orçamento de fontes e o Lighthouse do painel e da fatura.

Pré-requisitos: Node e npm, Docker com o Supabase local, e acesso à internet no build para o `next/font` baixar as fontes (ver `build-instructions.md`). Não há migração, variável de ambiente nem origem nova na política de segurança.

## Tipos de teste

| Tipo | Onde roda | Instruções |
|---|---|---|
| Unidade e componentes | Vitest em Node e em jsdom | `unit-test-instructions.md` de cada unidade |
| Integração com o banco (regressão, sem testes novos) | Vitest contra o Supabase local | `integration-test-instructions.md` |
| Integração entre as unidades (tokens, `Sheet`, estados, ícones, emails) | Vitest e Chromium | `integration-test-instructions.md` |
| Ponta a ponta, acessibilidade (axe) e movimento reduzido | Chromium (Playwright, Pixel 7, pt-BR) | `integration-test-instructions.md` |
| Desempenho (Lighthouse) | Chromium do Lighthouse | `unit-test-instructions.md` da U2; `deliver.yml` em homologação |

Estratégia `Standard`: não há instruções próprias de desempenho nem de segurança (`performance-test-instructions.md`, `security-test-instructions.md`), que são da estratégia `Comprehensive`. As metas de desempenho e de segurança da intenção (NFR3, NFR5) estão na matriz abaixo.

## Cobertura esperada

- Projeto: pelo menos 80% de linhas no conjunto de unidade e integração (`vitest.config.ts`). Medido: 87,79%.
- Nenhuma unidade tem piso próprio.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-NFR1 | requirements.md, NFR1 | contraste de 4,5:1 (3:1 para texto grande e não texto) em todos os pares dos dois temas | todos os pares passam | `src/ui-kit/tokens.test.ts` (Node), nos comandos da U1 e da U5 e no CI | build-and-test | Met |
| T-NFR2 | requirements.md, NFR2 | axe sem violações nos dois temas, incluindo não encontrado, erro e botão de tema | 177 de 177, nenhuma violação | `npx playwright test` no CI (Chromium), com `e2e/u3-shared/not-found.spec.ts` e `e2e/u1-brand/theme.spec.ts` | build-and-test | Met |
| T-NFR3-LH | requirements.md, NFR3; `lighthouserc.landing.json` | desempenho da apresentação de pelo menos 0,9 | asserções passaram em homologação em 2026-12-15 (com U1 a U3 e U5); local na U2: 1, 1 e 0,99 | run 49675338296 do `deliver.yml` (parte "conferir", `lighthouserc.landing.json`); `u2-landing/code-generation/code-summary.md` | build-and-test | Met |
| T-NFR3-FONT | requirements.md, NFR3 | até duas famílias, latinas, `swap`, até 120 KB pré-carregados | duas famílias; 110,7 KB | `node scripts/check-font-budget.mjs` no CI e na U4 | build-and-test | Met |
| T-NFR4 | requirements.md, NFR4 | com "reduzir movimento", nenhuma animação da FR9 roda | nenhuma anima, troca de tema instantânea | `e2e/u3-shared/motion.spec.ts` no CI (Chromium) | build-and-test | Met |
| T-NFR5 | requirements.md, NFR5 | política de segurança sem origem nova | diretivas iguais; `security-headers.ts` não mudou na intenção | `src/platform/http/security-headers.test.ts` (Node); `git diff` desde o primeiro commit da intenção | build-and-test | Met |
| T-NFR6-VERIFY | requirements.md, NFR6 | `npm run verify` passa | `verify: todas as etapas passaram.` | run 49714950025, tentativa 2, no CI | build-and-test | Met |
| T-NFR6-COV | requirements.md, NFR6; team.md, Testing Posture | pelo menos 80% de linhas | 87,79% (8.910 de 10.149) | `npx vitest run --coverage` no CI, mesma execução | build-and-test | Met |
| T-NFR6-KEEP | requirements.md, NFR6 | testes da identidade antiga atualizados, nenhum apagado | nenhum teste apagado nem renomeado na intenção | `git diff --diff-filter=D` e `--diff-filter=R` de `*.test.*` e `*.spec.*` desde `afdbb61~1` | build-and-test | Met |
| T-NFR7 | requirements.md, NFR7 | sem rolagem horizontal de 360 a 1440 px | sem rolagem a 360, 1280 e 1920 px na apresentação e a 360 px nas telas | `e2e/landing/landing.spec.ts`, `e2e/u1-brand/theme.spec.ts`, `e2e/u4-screens/*.spec.ts` no CI (Chromium) | build-and-test | Met |
| T-NFR8 | requirements.md, NFR8 | licenças abertas e arquivos no repositório | OFL das duas famílias em `docs/marca/fontes/`; ícones próprios, sem pacote | os arquivos de licença; `src/ui-kit/Icon/no-lucide.test.ts` | build-and-test | Met |
| T-NFR9 | requirements.md, NFR9 | primeira pintura já no tema escolhido | a classe do tema vem no HTML do servidor, também sem JavaScript | `e2e/u1-brand/theme.spec.ts` no CI (Chromium) | build-and-test | Met |
| T-REG | Testing Contract de U1 a U5 (escopo bugfix: a suíte existente continua verde) | todos os testes que já existiam passam | 4.147 de unidade e integração e 177 de ponta a ponta | run 49714950025, tentativa 2 | build-and-test | Met |
| T-UNIT | `unit-test-instructions.md` de U1 a U5 | os comandos de cada unidade passam | 477, 145, 266, 773 e 152 testes; 30 dos scripts | `test-results.md`, "Testes de cada unidade" | build-and-test | Met |
| T-CI | Testing Contract ("rodar os testes no CI antes do merge") | testes no CI antes do merge | — | — | — | N/A: the plan runs no CI Pipeline (o CI do projeto já existe e rodou no PR #22) |

## Prontidão

- **Build:** pronto.
- **Testes:** prontos; tudo verde.
- **Entrega:** pronta para homologação depois do merge do PR #22 em `develop`, que é seu. O `deliver.yml` mede de novo o Lighthouse da apresentação, agora com as capturas refeitas da U4.

## Limitações e pendências

- O `npm run verify` local foi interrompido pelo próprio Claude Code por falta de memória na máquina e não foi reiniciado. A evidência da suíte inteira é o CI, sobre o mesmo commit.
- O CI passa perto do limite de 45 minutos do job. A primeira tentativa foi cortada no último passo, sem nenhuma falha de teste, e a segunda passou em 37 min 42 s.
- O Lighthouse da apresentação com as capturas novas da U4 ainda não rodou. As quatro imagens mudaram pouco de tamanho (de −11% a +7%) e passam pelo `next/image`; a medida em homologação vem no `deliver.yml` depois do merge.
- No banco local cheio de execuções antigas, o `/admin` (`app.admin_overview()`, da intenção 261213) fica perto do limite de 5 s e falhou uma vez. No CI o banco começa vazio.
