# Varredura de código do desenvolvedor — 261209-homologation-quick-wins

Varredura FOCADA (escolha da pessoa), só leitura, sem rodar testes nem builds. Repositório `money-circle` no commit `03d7278d6af082aa9580875d4790ec55e8bb442d`, em 2026-12-09. Foco: tokens e temas, diálogos e folhas com campos de texto no celular, limites de navegação de mês e entrada de compra parcelada.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - src/ui-kit/tokens.css
  - src/app/globals.css
  - src/app/layout.tsx
  - src/ui-kit/QuickAdd/QuickAdd.tsx
  - src/ui-kit/QuickAdd/sections.tsx
  - src/ui-kit/QuickAdd/form-context.ts
  - src/ui-kit/AmountField/AmountField.tsx
  - src/ui-kit/TextField/TextField.tsx
  - src/ui-kit/MonthNav/MonthNav.tsx
  - src/ui-kit/AppShell/AppShell.tsx
  - src/ui-kit/Button/Button.tsx
  - src/monthly-overview/domain/month-window.ts
  - src/shared-kernel/month-ref.ts
  - src/shared-kernel/amount-input.ts
  - src/ledger/domain/installment-rules.ts
  - src/ledger/domain/transaction-rules.ts
  - src/app/(app)/painel/panel-month.ts
  - src/app/(app)/inicio/HomeScreen.tsx
  - src/app/(app)/inicio/page.tsx
  - src/personal-balance/domain/starting-wealth.ts
- **Skimmed only**:
  - src/ui-kit/ (demais componentes: só a posição dos `Dialog.Content`/`AlertDialog.Content`, uso de tokens e de cores; `registrations/`)
  - src/components/ui/ (um arquivo gerado pelo shadcn, sem uso)
  - src/app/ (demais telas e handlers: `lancamentos/[id]/EditScreen.tsx` nas partes de parcelas, data máxima e diálogo de escopo; `resumo/`, `divisao/`, `painel/`, `perfil/rendimentos/`, `membros/InviteDialog.tsx`, `perfil/categorias/CategoryDialog.tsx`; `_server/use-cases.ts`, `_server/overview-use-cases.ts`, `_server/personal-balance-use-cases.ts`, `_server/income-split-use-cases.ts`, `_server/personal-income-use-cases.ts`, `overview-handlers.ts`, arquivos `*-actions.ts`)
  - src/ledger/application/ (`ledger-port.ts`, `record-transaction.ts` na compra parcelada, `edit-transaction.ts` nas datas e parcelas)
  - src/ledger/infrastructure/ (`installment-purchase-repository.ts`, `recurring-series-repository.ts`, `transaction-repository.ts` na consulta de intervalo de meses)
  - src/monthly-overview/ (contratos e aplicação)
  - src/personal-balance/ (porta, `month-computation.ts`, contrato V1)
  - src/shared-kernel/money.ts (`splitCents`)
  - src/income-split/application/ e src/personal-income/ (só os limites de mês futuro; fora do conjunto da varredura, lido para confirmar dependências)
  - supabase/migrations/20261203025700_u4_ledger_security.sql (só `app.ensure_series_month`; fora do conjunto da varredura)
  - e2e/ (só as asserções de `month-next`; fora do conjunto da varredura)
- **Left out**:
  - node_modules/
  - .next/
  - coverage/
  - graphify-out/
  - .vercel
  - arquivos `.env*`
  - instalação do AI-DLC (.claude/, aidlc/)

### Packages Found
- `money-circle` — aplicação web (monólito modular) — TypeScript — organizador financeiro Orçabeto; módulos de domínio em `src/<modulo>/` (sem workspaces npm). Os módulos `src/personal-balance/` e `src/personal-income/` surgiram com a intenção 261206 (U1–U4) e não constavam do código base anterior.

### Build System
- **Type**: npm + Next.js 16 (App Router), Tailwind CSS 4 via PostCSS
- **Config Files**: `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.mjs`, `.prettierrc` (sem mudanças nesta varredura; ver `technology-stack.md` da base)
- **Build Dependencies**: `src/app/globals.css` → `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`, `src/ui-kit/tokens.css`; `src/app/layout.tsx` → `next/font/google` (Fraunces e Inter baixadas no build)

### APIs Discovered
- Server Actions — `src/app/(app)/*-actions.ts`, `src/app/(app)/perfil/rendimentos/actions.ts` — 38 ações em 7 arquivos da área autenticada (novas desde a base: `changeOwnershipAction`, `confirmExpenseAction`, `refuseExpenseAction`, `decideRefusedAction`, `setStartingWealthAction`, `deferWelcomeAction`, `giveConsentAction`, oito ações de rendimentos)
- Páginas com `?mes=YYYY-MM` — `/inicio`, `/resumo`, `/divisao`, `/painel`, `/painel/gastos`, `/perfil/rendimentos` — 6 telas com navegação de mês
- Contratos — `LedgerPortV2`, `MonthlyOverviewPortV2`, `PersonalBalancePortV1` (novos), V1 mantidos sem uso até a remoção

### Frameworks & Libraries
- next — ^16.4.6 — App Router, `Viewport` em `layout.tsx` sem `interactiveWidget`
- react — ^19.3.1 — componentes de cliente
- radix-ui — ^1.8.1 — `Dialog` e `AlertDialog` de todos os modais e folhas
- tailwindcss — ^4.3.5 — `@theme inline` mapeando os tokens CSS
- next/font (Fraunces 500/600, Inter) — com o Next — fontes servidas pela própria aplicação (NFR7.3)

### Test Coverage
- **Test Directories**: testes ao lado do código nas áreas de foco: `src/monthly-overview/domain/month-window.test.ts`, `src/ui-kit/MonthNav/MonthNav.test.tsx`, `src/ui-kit/QuickAdd/QuickAdd.test.tsx`, `src/ui-kit/AmountField/AmountField.test.tsx`, `src/ledger/domain/installment-rules.test.ts`, `src/ledger/domain/transaction-rules.test.ts`, `src/shared-kernel/month-ref.test.ts`, `src/shared-kernel/amount-input.test.ts`, `src/app/(app)/inicio/HomeScreen.test.tsx`, `src/app/(app)/resumo/SummaryScreen.test.tsx`; ponta a ponta `e2e/u4/installments.spec.ts`, `e2e/u5/summary.spec.ts`, `e2e/u4-balance/dashboard.spec.ts`, `e2e/u2-income/adjust.spec.ts`, `e2e/homologacao/entrega.spec.ts`
- **Test Frameworks**: Vitest (unidade e jsdom), Testing Library, Playwright (Pixel 7, Chromium) com axe
- **Coverage Config**: present (`vitest.config.ts`, piso de 80% de linhas)

### Code Quality Indicators
- **Linting**: ESLint 9 (`eslint.config.mjs`, `--max-warnings=0`); nenhum `eslint-disable` encontrado nas áreas lidas
- **CI/CD**: `.github/workflows/ci.yml`, `deliver.yml`, `auth-config.yml` (não relidos; ver a base)
- **Documentation**: cabeçalhos de arquivo com rastreio a BR/FR/NFR em todas as áreas lidas

### Technical Debt Signals
- Folhas inferiores ancoradas em `fixed inset-x-0 bottom-0` com `max-h-[100dvh]` (ou sem limite e sem rolagem em `InviteDialog`, `CategoryDialog`, `CardDialog` e na folha de criação do `OrganizerSwitcher`); nenhum tratamento de teclado virtual (`visualViewport`, `interactiveWidget`, `env(keyboard-inset-*)`, `scrollIntoView`) em `src/`.
- Limite "nunca mês futuro" repetido em sete lugares com regras próprias: `resolveMonth`/`nextMonth` (`month-window.ts`), `MonthNav` (`atCurrent`), `panelMonthOf` (`panel-month.ts`), `checkPanelMonth` (`month-computation.ts`), `checkBalanceMonth` (`starting-wealth.ts`), `entriesMonthOf` (`personal-income-use-cases.ts`), `loadSplitMonth`/`affectedSplits` (`income.futureMonth`). `nextMonth` de `month-window.ts` só é usada nos testes; o `MonthNav` refaz a conta.
- `maxDate` (data até 12 meses à frente) duplicada em `QuickAdd.tsx` e `EditScreen.tsx`, espelhando `validateOccurredOn`/`DATE_WINDOW_MONTHS`.
- Cores de marca cruas fora da camada semântica: `--gold-500`, `--gold-300`, `--ink-900` em `AppShell.tsx` (marca) e na variante `gold` de `Button.tsx`; `themeColor` com hex em `layout.tsx`; verde `#0f5a47` fixo no email de convite (`src/organizers/infrastructure/invitation-mailer.ts`) e nos modelos `supabase/templates/*.html`.
- `src/components/ui/button.tsx` (gerado pelo shadcn) não é importado por nenhum arquivo.
- Arquivos grandes de UI: `EditScreen.tsx` (831 linhas), `MonthIncomeDialog.tsx` (562), `QuickAdd.tsx` (549), `PendingList.tsx` (499); `transaction-repository.ts` (892).

## Handoff Summary
- **Intent-relevant finding**:
  - (1) Paleta: os componentes consomem tokens semânticos (`bg-primary`, `text-primary`, `bg-accent`, `text-accent-foreground`, `text-destructive`, `--chart-1..5`) definidos em `src/ui-kit/tokens.css` (`:root` claro, bloco `@media (prefers-color-scheme: dark) :root:not(.light)` e `:root.dark`, com os valores escuros repetidos duas vezes) e mapeados em `src/app/globals.css` (`@theme inline`). Trocar o verde é, no essencial, trocar esses valores; restam as exceções cruas acima e o `themeColor` de `layout.tsx` (L30–L34).
  - (2) Teclado: `QuickAdd.tsx` L129 (`fixed inset-x-0 bottom-0 … max-h-[100dvh] overflow-y-auto`) e o mesmo padrão em `IncomeSourceForm.tsx` L133, `OneOffIncomeForm.tsx` L87, `StartingWealthForm.tsx` L64, `MonthIncomeDialog.tsx` L161 (`max-h-[90dvh]` com rodapé `sticky`), `CardDialog.tsx` L60, `InviteDialog.tsx` L69, `CategoryDialog.tsx` L44, `OrganizerSwitcher.tsx` L320; diálogos centralizados com campo em `ConfirmDialog.tsx` L102 (usado por `DeleteAccountDialog` com `TextField`). `viewport` em `layout.tsx` não define `interactiveWidget`. Hipótese (não verificada em aparelho): no Chrome do Android (padrão `resizes-visual`) e no Safari do iOS, o teclado cobre a viewport de layout e `dvh` não encolhe, então a parte de baixo da folha (campo focado, "Registrar") fica atrás do teclado.
  - (3) Meses: `resolveMonth` (`month-window.ts` L34) devolve o mês atual para qualquer mês futuro e alimenta `/inicio`, `/resumo` (`overview-use-cases.ts` L65, L89) e `/divisao` (`income-split-use-cases.ts` L67); o `MonthNav` (L24) desativa ">" no mês atual e é compartilhado por Início, Resumo, Divisão, Painel e Rendimentos. A base para "até o mês da última parcela ou lançamento" já existe: `LedgerPortV2.getTransactionMonthRange(organizerIds)` (`ledger-port.ts` L205, consulta `buildMonthRangeQuery` com `max(occurred_on)`).
  - (4) Parcelas: o valor digitado no registro rápido é sempre o TOTAL (`QuickAddInput.amountCents`, `previewOf({ totalAmountCents })`, `validateInstallments({ totalAmountCents })`, `installment_purchase.total_amount_cents`); o banco divide com `splitCents` (resto na última). A edição (`EditScreen.tsx`) também edita o total (`centsToInput(purchase.totalAmountCents)`).
- **Risks / follow-up**:
  - Abrir um mês futuro na Início chama `ensureMonth`, que executa `app.ensure_series_month` e GRAVA as ocorrências das séries recorrentes até aquele mês (o SQL aceita até 12 meses à frente). Essas ocorrências futuras passam a contar em `getTransactionMonthRange` (o limite cresce sozinho) e na exportação, que hoje diz "future months never enter" (`ledger-port.ts` L183). O desenho precisa decidir se mês futuro garante séries ou só lê.
  - A Divisão (`loadSplitMonth`, `income.futureMonth`), o Painel e o saldo da pessoa (`checkPanelMonth`, `checkBalanceMonth`) e Rendimentos (`entriesMonthOf`) recusam mês futuro de propósito; se `resolveMonth` ou o `MonthNav` mudarem de forma global, `OrganizerTabs` leva `?mes=` futuro para a Divisão e ela passa a responder erro. `loadOrganizerTopFor` (topo da Início) chama `computeMonthFor`, que recusa mês futuro: o "Minha parte" some em mês futuro (já cai no `top` nulo).
  - Ponta a ponta que hoje exigem ">" desativado no mês atual: `e2e/u5/summary.spec.ts` L76, `e2e/u4-balance/dashboard.spec.ts` L76, `e2e/u2-income/adjust.spec.ts` L54 e a conferência de homologação `e2e/homologacao/entrega.spec.ts` L52 (Rendimentos) — mudar o `MonthNav` sem manter o limite nas telas de renda quebra a entrega de homologação.
  - O registro rápido usa a data de hoje como padrão mesmo quando a Início mostra um mês futuro; registrar a conta futura exige abrir "Hoje · Casa" e trocar a data.
  - Parcela informada: `total = parcela × N` precisa respeitar `MAX_TRANSACTION_CENTS` (R$ 9.999.999,99) e `total >= N`; o contrato do servidor pode continuar recebendo o total. Um segundo `AmountField` precisa de `id` e `aria-label` próprios (hoje `id="amount"` e "Valor em reais" fixos). A conferência de idempotência (`isSamePurchase`) compara o total.
  - Paleta: o contraste é conferido pelo axe nos ponta a ponta; mudar tokens pode quebrar as verificações de acessibilidade. As mensagens de email (convite e modelos do Auth) continuam verdes se não forem tratadas.
