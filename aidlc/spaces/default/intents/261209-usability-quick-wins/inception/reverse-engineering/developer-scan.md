## Developer Code Scan Results

Varredura FOCADA do repositório `money-circle` para a intenção `261209-usability-quick-wins` (escopo express, profundidade Minimal), no commit `5a798c4cf798f3a0b2440de7bee8abfc71a622f5`, em 2026-12-09. O agente desenvolvedor trabalhou sozinho (varredura e síntese). Nenhum teste, build ou programa do projeto foi executado.

### Scan Coverage
- **Analyzed deeply**:
  - src/app/(app)/painel/
  - src/app/(app)/cartoes/
  - src/app/(app)/inicio/
  - src/app/(app)/layout.tsx
  - src/app/(app)/messages.ts
  - src/app/(app)/PanelLink.tsx
  - src/app/boas-vindas/
  - src/ui-kit/QuickAdd/
  - src/ui-kit/AppShell/
  - src/ui-kit/CardList/
  - src/ui-kit/InvoiceSummary/
  - src/ui-kit/MyShareList/
  - src/ui-kit/Toast/
  - src/ui-kit/TransactionRow/
  - (Nessas pastas, todo o código de produção foi lido; os arquivos de teste ao lado foram só percorridos pelos nomes dos casos. Em `messages.ts`, foram lidos os blocos de registro, lançamentos, cartões e `APP_MESSAGES`.)
- **Skimmed only**:
  - src/cards/ (regra do mês da fatura, contrato `CardsPortV1`, `toCardV1`, repositório que lê `app.my_cards`)
  - supabase/migrations/20261209091739_u5_shared_cards.sql (`app.invoice_month`, `app.my_cards`, coluna `counting_month`)
  - src/personal-balance/domain/expense-lines.ts e src/personal-balance/contracts/personal-balance-port.v1.ts
  - src/app/_server/ (`use-cases.ts`: `toItems`, `recordTransactionFor`, limite de mês futuro; `card-use-cases.ts`; `personal-balance-use-cases.ts`: `shouldShowWelcomeFor`; `ledger-use-cases.ts`: `RecordOptions`)
  - src/ledger/application/record-transaction.ts e src/ledger/domain/transaction-rules.ts (`defaultDateInMonth`)
  - src/ui-kit/MonthNav/, src/ui-kit/registrations/, src/ui-kit/tokens.css
  - src/app/(app)/actions.ts, src/app/(app)/ledger-actions.ts, src/app/(app)/perfil/page.tsx
  - src/app/layout.tsx, src/app/globals.css
  - e2e/homologacao/entrega.spec.ts, e2e/u5-cards/purchase.spec.ts, e2e/u4-balance/welcome.spec.ts
  - package.json
- **Left out**:
  - node_modules/
  - .next/
  - coverage/
  - graphify-out/
  - .ux-review/
  - .vercel/
  - .env*
  - .claude/ e aidlc/ (instalação e área de trabalho do AI-DLC)

### Packages Found
- `money-circle` — aplicação web (pacote único, sem workspaces) — TypeScript — Orçabeto, organizador financeiro pessoal e de casal (Next.js App Router + Supabase). Desde a última base (commit `03d7278`), entrou o módulo de domínio `src/cards/` (U5 da intenção 261206: cartões compartilhados, fatura, pagamento e repasse), com o cartão saindo do `Account`.

### Build System
- **Type**: npm (Next.js 16, TypeScript 6)
- **Config Files**: package.json, tsconfig.json, next.config.ts, vitest.config.ts, playwright.config.ts, eslint.config.mjs, .prettierrc, supabase/config.jsonc (sem mudança de versões desde a última base)
- **Build Dependencies**: pacote único; nenhuma dependência entre pacotes

### APIs Discovered
- Páginas do App Router — `src/app/(app)/painel/`, `painel/gastos/`, `inicio/`, `cartoes/`, `cartoes/[cardId]/fatura/`, `src/app/boas-vindas/` — 6 páginas na área da intenção
- Server Actions — `src/app/(app)/cartoes/actions.ts` — 13 ações (cartões, convites, pagamento e repasse), finas sobre `card-handlers.ts` (zod, `guarded`, `observe`); `recordTransactionAction` em `src/app/(app)/actions.ts` revalida `/cartoes` e o painel
- Porta interna — `CardsPortV1` (`src/cards/contracts/cards-port.v1.ts`) — `CardV1.currentInvoice` com mês, total e situação da fatura numa leitura só
- Função SQL — `app.my_cards()` — lista de cartões com a fatura do **mês do calendário** de São Paulo

### Frameworks & Libraries
- next — ^16.4.6 — App Router, Server Components, Server Actions
- react / react-dom — ^19.3.1 — interface
- radix-ui — ^1.8.1 — `Dialog` da folha do registro rápido, `Collapsible` dos arquivados
- lucide-react — ^1.83.0 — ícones
- zod — ^4.6.7 — validação nas ações de cartão
- (demais versões sem mudança; ver `technology-stack.md` da base)

### Test Coverage
- **Test Directories**: testes ao lado do código nas pastas varridas (`QuickAdd.test.tsx`, `HomeScreen.test.tsx`, `CardsScreen.test.tsx`, `InvoiceScreen.test.tsx`, `InvoiceMonthNav.test.tsx`, `cards-block.test.tsx`, `first-part.test.ts` do painel e da fatura, `MyShareList.test.tsx`, `TransactionRow.test.tsx`, `card-handlers.test.ts`); `tests/integration/u5-cards/`; `e2e/u5-cards/`, `e2e/quick-wins/`, `e2e/u4-balance/`, `e2e/homologacao/`
- **Test Frameworks**: Vitest (unidade e componentes com Testing Library e jsdom), Playwright com axe
- **Coverage Config**: present (`vitest.config.ts`, piso de 80% de linhas)

### Code Quality Indicators
- **Linting**: ESLint 9 (`eslint.config.mjs`, `--max-warnings=0`), Prettier 3 (`.prettierrc`)
- **CI/CD**: `.github/workflows/ci.yml`, `deliver.yml`, `auth-config.yml` (sem mudança observada)
- **Documentation**: cabeçalhos de arquivo com o porquê e o rastreio a BR/FR/NFR em todos os arquivos lidos; nenhum TODO, FIXME, `eslint-disable` ou `@ts-ignore` nas pastas varridas

### Technical Debt Signals
- Mês da fatura "atual" é o mês do calendário, não a fatura aberta: `app.my_cards` usa `v_month := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM')` (supabase/migrations/20261209091739_u5_shared_cards.sql L962) e soma só `t.invoice_month = v_month`; depois do dia de fechamento, a compra de hoje vai para a fatura seguinte e a linha do cartão continua mostrando a fatura já fechada. A fatura sem `?mes=` também abre no mês do calendário (`src/app/(app)/cartoes/[cardId]/fatura/page.tsx` L51).
- O item devolvido ao registrar perde o mês da fatura: `toItems` (`src/app/_server/use-cases.ts` L197 em diante) não copia `ExpenseViewV2.card.invoiceMonth`, e a compra parcelada devolve a primeira parcela (`src/ledger/application/record-transaction.ts` L419 a L421).
- A Início insere o item novo na lista local pela data (`item.occurredOn.startsWith(data.month)`, `src/app/(app)/inicio/HomeScreen.tsx` L299 a L303), mas o servidor lista pelo mês em que o gasto conta (`counting_month`, o mês da fatura no cartão). Uma compra sem parcelas no cartão depois do fechamento entra na lista local do mês atual e some na próxima leitura; uma compra parcelada não aparece.
- Navegação montada tela a tela: `src/app/(app)/layout.tsx` só envolve com `AppShell`; `PanelLink` em 4 telas, Perfil volta para `/inicio` (`src/app/(app)/perfil/page.tsx` L37), a fatura volta para `/cartoes`, e `/cartoes` não tem nenhum caminho de volta (`CardsScreen.tsx` L93).
- Camadas fixas na base da tela com deslocamentos fixos: botão (+) `fixed bottom-6 z-30` (`HomeScreen.tsx` L268), toast `fixed bottom-24 z-50` (`Toast.tsx` L35), rodapé `sticky bottom-0` de "Gastos do mês", folha do registro rápido `fixed bottom-0 z-50` e `pb-28` no `AppShell` (L7).
- O toast tem uma só ação (`ToastAction`), hoje ocupada por "Desfazer" na Início.
- `MAX_CENTS = 999_999_999` repetido em `QuickAdd.tsx` (L118), ao lado de `MAX_TRANSACTION_CENTS` do SharedKernel.
- Arquivos grandes: `QuickAdd.tsx` (623 linhas), `CardsScreen.tsx` (357), `blocks.tsx` (334), `HomeScreen.tsx` (319).

## Handoff Summary
- **Intent-relevant finding**: os sete pedidos têm causa localizada no código. (1) Um gasto no cartão conta no mês da fatura (`counting_month`, migração U5 L117 a L126; `countingMonth` em `src/cards/domain/invoice-month.ts` L17), mas o registro termina com o toast genérico "Gasto registrado." (`APP_MESSAGES.recorded`) sem dizer a fatura, o cartão mostra a fatura do mês do calendário (`app.my_cards` L962) e o painel não passa do mês atual (`panelMonthOf`, `src/app/(app)/painel/panel-month.ts` L11; `PanelMonthNav` sem `lastMonth`, `PanelClient.tsx` L16). O `QuickAdd` já calcula "Entra na fatura de [mês]" antes de salvar (`invoicePreview`, `QuickAdd.tsx` L291) e `invoiceHref` (`CardList.tsx` L30) monta o link da fatura. (3) O painel não tem `QuickAdd`; o formulário depende de dados que só `loadHomeFor` (organizador atual) entrega. (4) `/cartoes` não tem volta nem navegação. (5) `WELCOME_TITLE = "Bem-vindo ao novo Orçabeto"` e o texto de migração (`WelcomeScreen.tsx` L14 e L47) aparecem para qualquer pessoa sem renda, patrimônio nem "Fazer depois", inclusive quem acabou de criar a conta. (6) `canRecord` exige categoria (`QuickAdd.tsx` L254), mas o texto de ajuda (L258 a L268) só cobre valor zero, valor alto e falta de cartão. (7) A escolha do cartão fica em `InstallmentsSection` (`sections.tsx` L130 a L158), dentro de "Mais opções" fechado, começando em "Sem cartão" (`QuickAdd.tsx` L214, decisão R-03 da U5). (9) A linha pendente do painel mostra `myValueCents = 0` (`expense-lines.ts` L38 e L39; `ExpenseLines.tsx` L22 e L29; `TransactionRow.tsx` L135), embora a linha traga o valor inteiro em `amountCents`.
- **Risks / follow-up**: a conferência de homologação (`e2e/homologacao/entrega.spec.ts` L39, L40 e L43) e `e2e/u5-cards/purchase.spec.ts` clicam em `more-options`, esperam `record-card` com valor `""` e o toast exatamente "Gasto registrado."; mudar os itens 1 e 7 quebra esses testes, e a conferência de homologação bloqueia a promoção para `main`. `e2e/u4-balance/welcome.spec.ts` confere o título das boas-vindas. As linhas do painel precisam continuar somando a parte da pessoa (`reconcile.ts`): o item 9 é só de exibição, sem mudar `myValueCents`. O painel tem testes de primeira parte da resposta e de LCP (`painel/first-part.test.ts`, NFR1.40); o `QuickAdd` hoje é carregado depois da primeira pintura (`next/dynamic`) e deve continuar assim. A navegação inferior fixa precisa conviver com o (+), o toast, o rodapé fixo de "Gastos do mês" e as folhas; `/boas-vindas` fica fora do grupo `(app)` e não herda o layout. A troca da fatura "atual" do cartão para a fatura aberta muda uma função SQL (`app.my_cards`) e o dublê em memória (`src/testing/in-memory.ts`), conforme a regra do time.
