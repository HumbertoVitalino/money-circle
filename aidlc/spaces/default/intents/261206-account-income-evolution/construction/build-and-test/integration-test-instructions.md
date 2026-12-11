# Instruções dos testes de integração — Intenção 261206 (U1 a U7)

Estratégia de testes: **Standard**. Este arquivo cobre as fronteiras principais e as interações entre unidades. Os testes de unidade de cada unidade estão no `unit-test-instructions.md` dela.

## Ferramentas e configuração

- **Vitest**, projeto `integration` (`vitest.config.ts`), contra o Supabase local.
  - Antes de tudo, o `globalSetup` (`tests/integration/global-setup.ts`) confere que o Supabase local responde e reaplica todas as migrações do zero (`supabase db reset --no-seed`). Depois, grava a senha do papel `app_server` a partir do `DATABASE_URL`.
- **Playwright** (`playwright.config.ts`): Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe, contra `next build` e `next start`.
- **Pré-requisitos:** os passos 1 e 2 de `build-instructions.md`, rodando pelo Git Bash.

## Como rodar

| O quê | Comando |
|---|---|
| Toda a integração | `npx vitest run --project integration` |
| Uma unidade desta intenção | `npx vitest run --project integration tests/integration/<pasta>` |
| Toda a ponta a ponta | `npx playwright test` |
| A ponta a ponta de uma unidade | `npx playwright test e2e/<pasta>` |
| Tudo, com a cobertura e o Lighthouse | `npm run verify` |

As pastas desta intenção são estas:

| Unidade | Integração | Ponta a ponta |
|---|---|---|
| U1, fatia fina | `u1-income` | `u1-income` |
| U2, renda pessoal | `u2-income` | `u2-income` |
| U3, de quem é o gasto | `u3-ownership` | `u3-ownership` |
| U4, saldo pessoal | `u4-balance` | `u4-balance` |
| U5, cartões compartilhados | `u5-cards` | `u5-cards` |
| U6, caixinhas | `u6-savings` | `u6-savings` |
| U7, VR/VA | `u7-benefits` | `u7-benefits` |

- As pastas sem sufixo (`u1` a `u7`) são da primeira entrega. Elas continuam rodando e precisam continuar passando.
- A pasta `e2e/quick-wins` é do pacote de usabilidade 261209.

## Fronteiras e interações entre unidades que os testes cobrem

| Fronteira | O que se confere | Onde |
|---|---|---|
| Renda do perfil (U1, U2) → Divisão | `app.month_split` lê as fontes e os ajustes da pessoa; a proporção do mês e o congelamento na saída | `u1-income/month-split.test.ts`, `u1-income/freeze.test.ts`, `u2-income/*`, `u3-ownership/split.test.ts` |
| De quem é o gasto (U3) → Divisão e saldo | Só os gastos `split` entram na Divisão; `my_share_inputs` soma a parte da pessoa | `u3-ownership/equivalence.test.ts`, `u4-balance/*` |
| Saldo pessoal (U4) ← renda, gastos, cartões, caixinhas e VR/VA | O resumo guardado é invalidado pelas escritas de cada unidade; há equivalência TS↔SQL | `u4-balance/summary.test.ts`, `u4-balance/equivalence.test.ts`, `u5-cards/equivalence.test.ts`, `u7-benefits/balance.test.ts`, `u7-benefits/equivalence.test.ts` |
| Cartões (U5) ↔ Ledger | Os gatilhos do cartão e da propriedade rodam na ordem certa; uma compra parcelada no cartão | `u5-cards/*` |
| VR/VA (U7) ↔ Ledger e cartões | O gatilho `zz_paid_with_benefit_guard` roda depois dos de propriedade e cartão; só a autora troca a marca; arquivar ao mesmo tempo que se gera o mês ou se marca uma série | `u7-benefits/paid-with.test.ts`, `u7-benefits/concurrency.test.ts` |
| Exclusão da conta (eventos) | Os assinantes de cada unidade rodam em ordem (Savings, depois Benefits) e nada fica para trás | `u6-savings/account-deletion.test.ts`, `u7-benefits/account-deletion.test.ts`, `src/platform/events` |
| Isolamento por organizador (RLS) | O catálogo de RLS cobre todas as tabelas novas; papel a papel e não membro | `u1/rls.test.ts`, os `rls.test.ts` e `isolation.test.ts` das unidades |
| Migrações sobre dados existentes | Cada migração só acrescenta (ou recria funções com a mesma assinatura) e mantém os dados e as Divisões | `u*-*/migration.test.ts` |
| Textos legais (U7) ↔ "Antes de começar" | Quem só aceitou a v1 aceita a 2026-12-v2 antes de continuar | `e2e/u7-benefits/legal.spec.ts` |

## Metas de cobertura

- **Piso de 80% de linhas** (Testing Contract de cada unidade e `vitest.config.ts`), medido na suíte completa com `npx vitest run --coverage`.
- A estratégia Standard não define piso por unidade.

## Dados de teste

- **Integração:** cada arquivo monta os próprios organizadores, membros e volumes pelos apoios de `tests/integration/support/`, como `income-split.ts`, `cards-volume.ts`, `savings-volume.ts` e `benefits-volume.ts`. Nenhum teste depende da ordem de outro.
- **Ponta a ponta:** as contas são criadas pelos apoios de `e2e/support/`. A conta de teste fixa só é usada em `e2e/homologacao/entrega.spec.ts`, no `deliver.yml`.
- Os testes de migração e de concorrência deixam o banco com todas as migrações aplicadas e fecham as conexões que abrem.
