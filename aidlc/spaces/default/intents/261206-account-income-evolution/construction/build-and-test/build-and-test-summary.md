# Resumo de build e testes — Intenção 261206 (U1 a U7)

## Situação geral

- **Build: pronto.** O `next build` roda sem erro dentro do `npm run verify` do CI (run [48744380672](https://github.com/HumbertoVitalino/money-circle/actions/runs/48744380672), commit `661b94c`).
- **Testes: prontos.**
  - Nesta máquina: tipos, lint, unidade e integração passaram, com 349 arquivos e 3.576 testes.
  - No CI do mesmo commit: as 6 etapas do `verify` passaram, inclusive a cobertura (86,55% de linhas), a ponta a ponta em Chromium (112 testes) e o Lighthouse.
- **Pré-requisitos:** os de `build-instructions.md` (Node 24, npm, Docker com o Supabase local, Git Bash).

## Testes gerados (estratégia Standard)

| Tipo | Onde | Arquivo de instruções |
|---|---|---|
| Unidade e componentes (Vitest, jsdom) | `src/**/*.test.ts(x)` | `unit-test-instructions.md` de cada unidade |
| Integração (Vitest + Supabase local) | `tests/integration/u1-income` a `u7-benefits` | `integration-test-instructions.md` |
| Ponta a ponta e acessibilidade (Playwright, Chromium, axe) | `e2e/u1-income` a `e2e/u7-benefits` | `integration-test-instructions.md` |
| Desempenho no servidor (p95 com o volume de referência) | os `performance.test.ts` e `plans.test.ts` de cada unidade | `integration-test-instructions.md` |
| Desempenho na tela (Lighthouse, 4G simulado) | `scripts/lighthouse-dashboard.mjs` e os `e2e/*/performance.spec.ts` | `build-instructions.md` |

A estratégia Standard não pede `performance-test-instructions.md` nem `security-test-instructions.md`. Os testes de RLS, de privilégios e de isolamento estão nas pastas de integração de cada unidade.

## Cobertura esperada

- **Projeto:** piso de 80% de linhas na suíte completa (`vitest.config.ts`, NFR8.1 e NFR8.4, e o Testing Contract das sete unidades). Medido: 86,55%.
- **Por unidade:** nenhuma unidade definiu piso próprio. O piso vale para o código todo.

## Target Verification Matrix

Abreviações da coluna Evidence:
- **CI-V** é o `npm run verify` do run 48744380672.
- **Loc-I** é a integração local, o comando 5 de `test-results.md`.

As metas de desempenho no servidor rodaram em Node, contra o Postgres local. As de tela rodaram num navegador de verdade (Chromium, pelo Playwright).

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-COV | Testing Contract de U1 a U7; `vitest.config.ts`; NFR8.1, NFR8.4 | Linhas ≥ 80% na suíte completa | 86,55% de linhas | CI-V, etapa 4, `npx vitest run --coverage`, saída 0 | build-and-test | Met |
| TC-CI | Testing Contract de U1 a U7: "Run the selected tests in CI before merge." | Testes no CI antes do merge | — | CI Pipeline, mais adiante neste plano, configura o CI para rodar esses testes antes do merge | ci-pipeline | N/A |
| TC-VERIFY | NFR8.1 (U1), NFR8.4 (U2) | `npm run verify` passa | 6/6 etapas OK | CI-V | build-and-test | Met |
| U1-NFR1.1 | u1 `nfr-requirements` | `app.month_split` p95 ≤ 400 ms (10 membros, 20 fontes, 24 mudanças, 10.000 lançamentos) | Teste passou (p95 dentro da meta) | `tests/integration/u1-income/performance.test.ts`; Loc-I e CI-V | build-and-test | Met |
| U1-NFR1.2 | u1 | Fontes e renda do mês p95 ≤ 300 ms | Passou | `u1-income/performance.test.ts`, `plans.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U1-NFR1.3 | u1 | Criar, mudar, encerrar e excluir fonte p95 ≤ 300 ms | Passou | `u1-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U1-NFR1.4 | u1 | Congelamento acrescenta ≤ 1 s à saída (10 membros, 36 meses, 10.000 lançamentos) | Passou | `u1-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.10 | u2 | R4 (`getMonthIncome` + `my_month_split_targets`) p95 ≤ 300 ms | Passou | `u2-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.11 | u2 | Salvar R4 (20 linhas), lançar e excluir avulsa p95 ≤ 300 ms | Passou | `u2-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.12 | u2 | `getMonthlyIncomeTotals` de 12 meses p95 ≤ 300 ms | Passou | `u2-income/performance.test.ts`, `plans.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.13 | u2 | `month_split` continua p95 ≤ 400 ms com ajustes | Passou | `u2-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.14 | u2 | Congelamento continua ≤ 1 s com ajustes | Passou | `u2-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U2-NFR1.18 | u2 | Mesmo número de travas com 1 e com 20 linhas | Passou | `u2-income/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.19 | u3 | `listMonthExpenses` (página de 50, com marcas) p95 ≤ 300 ms | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.20 | u3 | Registrar Só de [nome], editar confirmado, mudar de quem é p95 ≤ 300 ms | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.21 | u3 | `answer_expense_confirmation` p95 ≤ 300 ms (avulso, 24 parcelas, série de 36) | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.22 | u3 | Pendências e recusados p95 ≤ 300 ms cada | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.23 | u3 (apertado em U4) | `getMyShareInputs` de 12 meses p95 ≤ 400 ms; em U4, ≤ 250 ms | Passou nas duas | `u3-ownership/performance.test.ts`, `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.24 | u3 | Reação do Ledger à saída acrescenta ≤ 300 ms | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U3-NFR1.26 | u3 | `month_split` ≤ 400 ms com o filtro `ownership = 'split'` | Passou | `u3-ownership/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.32 | u4 | `getMonthBalance` (36 meses) p95 ≤ 1 s | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.33 | u4 | `getMyShareInputs` de 36 meses p95 ≤ 400 ms | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.34 | u4 | `getMyShares` de 36 meses p95 ≤ 500 ms | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.36 | u4 | `getMyMonthBreakdown` e `getMyMonthExpenses` p95 ≤ 500 ms cada | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.37 | u4 | Pendências p95 ≤ 600 ms | Passou | `u4-balance/performance.test.ts`, `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.38 | u4 | Topo do organizador p95 ≤ 300 ms cada | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.40 | u4 | LCP do painel ≤ 3.000 ms, mediana de 3 Lighthouse (mobile, 4G) | 868 ms (838, 870, 868) | CI-V, etapa 6, Chromium | build-and-test | Met |
| U4-NFR1.41 | u4 | O custo do saldo cresce com os meses, não com os gastos | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.42 | u4 | 36 meses ≤ 1 s e 60 meses ≤ 2 s | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U4-NFR1.46 | u4 | `getMonthlyIncomeTotals` de 36 meses p95 ≤ 200 ms | Passou | `u4-balance/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.47 | u5 | `card_invoice` p95 ≤ 500 ms, para o dono e para a convidada | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.48 | u5 | `listMyCards` numa consulta só | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.49 | u5 | `canUseCard` e `getClosingDay` p95 ≤ 50 ms | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.50 | u5 | Ações do cartão p95 ≤ 300 ms cada | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.52 | u5 | LCP da fatura ≤ 3.000 ms, mediana de 3 | Dono 803 ms; convidada 779 ms | CI-V, etapa 6, Chromium | build-and-test | Met |
| U5-NFR1.54 | u5 | A fatura de um mês não depende do histórico | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U5-NFR1.56 | u5 | Sem corte; total = visíveis + resto | Passou | `u5-cards/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U6-NFR1.58 | u6 | `getMonthlyMovements` numa consulta agrupada, p95 ≤ 100 ms | Passou | `u6-savings/performance.test.ts`, `plans.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U6-NFR1.59 | u6 | Ações das caixinhas p95 ≤ 300 ms cada | Passou | `u6-savings/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U6-NFR1.61 | u6 | R13 utilizável em ≤ 3 s com 4G simulado e 20 caixinhas | Passou (2,6 s de execução do teste) | `e2e/u6-savings/performance.spec.ts`; CI-V, etapa 5, Chromium | build-and-test | Met |
| U6-NFR1.63 | u6 | O crescimento das caixinhas cabe no plano gratuito (500 MB) | ~382 B por movimento; ~46 MB/ano para mil pessoas a 10 por mês | Medida desta etapa, `test-results.md` § "Medida feita nesta etapa" | build-and-test | Met |
| U7-NFR1.65 | u7 | `my_benefit_balances()` e `my_benefit_usage()` p95 ≤ 100 ms | Passou | `u7-benefits/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U7-NFR1.66 | u7 | Sem Seq Scan nos planos | Passou | `u7-benefits/plans.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U7-NFR1.67 | u7 | Recarga, cadastrar, arquivar e apagar recarga p95 ≤ 300 ms | Passou | `u7-benefits/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U7-NFR1.68 | u7 | Gasto pago com benefício p95 ≤ 300 ms, com no máximo uma conferência a mais | Passou | `u7-benefits/performance.test.ts`; Loc-I, CI-V | build-and-test | Met |
| U7-NFR1.69 | u7 | R14 utilizável em ≤ 3 s com 4G simulado | Passou | `e2e/u7-benefits/performance.spec.ts`; CI-V, etapa 5, Chromium | build-and-test | Met |
| U7-NFR1.70 | u7 | LCP do painel continua ≤ 3.000 ms com o bloco VR/VA | 868 ms | CI-V, etapa 6, Chromium (o painel medido já tem o bloco) | build-and-test | Met |
| A11Y-U1 | NFR6.1 | Rendimentos e Divisão em WCAG 2.1 AA (axe sem violações), por teclado | Passou | `e2e/u1-income/sources.spec.ts`, `split.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U2 | NFR6.2 | Entradas do mês, R4 e R5 em WCAG 2.1 AA, por teclado | Passou | `e2e/u2-income/keyboard.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U3 | NFR6.3 | "De quem é" é radiogroup e funciona por teclado; sem violações do axe | Passou | `e2e/u3-ownership/keyboard.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U4 | NFR6.4, NFR6.5 | Painel, lista e Pendências sem violações do axe; seletor de mês por teclado | Passou | `e2e/u4-balance/*.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U5 | NFR6.6, NFR6.7 | Cartões e fatura sem violações do axe; seletor e diálogos por teclado | Passou | `e2e/u5-cards/*.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U6 | NFR6.8 | R13 sem violações do axe nos temas claro e escuro; por teclado | Passou | `e2e/u6-savings/a11y-keyboard.spec.ts`; CI-V, Chromium | build-and-test | Met |
| A11Y-U7 | NFR6.9 | R14 sem violações do axe nos dois temas; Pago com por teclado | Passou | `e2e/u7-benefits/a11y-keyboard.spec.ts`; CI-V, Chromium | build-and-test | Met |

Todas as metas aplicáveis ficaram `Met`, menos TC-CI, que é da etapa CI Pipeline e fica `N/A`. Nenhuma ficou `Pending`, `Not Met` ou `Unverified`.

## Prontidão

| Aspecto | Situação |
|---|---|
| Pronto para build | Sim. `next build` sem erro no CI. |
| Pronto para testes | Sim. As suítes locais e o `verify` do CI passaram no mesmo commit. |
| Pronto para publicar | Em homologação, sim: o PR #14 está verde e espera o seu merge em `develop`. Em produção, ainda não. Faltam a sua revisão da política 2026-12-v2 e a lista de `docs/operacao/liberacao.md`. |

## Limitações e pendências

- **Rodaram só no CI:**
  - **O quê:** a suíte completa com cobertura, o `next build`, a ponta a ponta e o Lighthouse. Eles rodaram no commit `661b94c`.
  - **Por quê:**
    - a máquina tem pouca memória livre;
    - um `next start` antigo ocupa a porta 3000; ele não foi aberto nesta etapa e não foi encerrado.
- **Rodam só depois do merge em `develop`:** a conferência de homologação (`e2e/homologacao/entrega.spec.ts`, a semente e o Lighthouse em homologação). Elas rodam no `deliver.yml`, na etapa Deployment Execution.
- **NFR1.63:** a meta foi atendida, mas a estimativa de bytes por movimento estava baixa pela metade. O texto do NFR e de `observabilidade.md` precisa de correção.
- **Formatação local:** `npx prettier --check .` acusa 2 arquivos em `.ux-review/`, uma pasta sua fora do repositório.
- **Rastreabilidade entre unidades:** passou. São 202 requisitos e critérios, todos cobertos (`cross-unit-traceability.md`).
