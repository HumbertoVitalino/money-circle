# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-13
- Commit: 1272e9c5ca721c94806272e15d0dee42e775bc05

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261213-pre-release-admin` (ajustes antes da primeira subida para a produção: proteger `/cartoes` e `/investimentos` no `proxy`, números diários do funil junto do `indicators.yml`, duas frases da página de apresentação, link de retorno no Perfil e um painel administrativo), sobre uma base desatualizada (a varredura anterior, de 2026-12-11 no commit `faf3f4f`, para a intenção `261211-sales-landing-page`, ficou para trás com a própria entrega da página de apresentação e a política `2026-12-v3`). Foram lidos a fundo o `proxy`, a página do Perfil e os seus controles, as páginas de Cartões e de Investimentos, os textos da apresentação, o catálogo legal e o cookie de sessão do Account, os dois caminhos ao banco e o pool da Platform, o script e o fluxo dos indicadores diários e as migrações U1, U3 e U7 com tabelas, papéis e tarefas agendadas. Foram só percorridos o restante de `src/account/`, `src/platform/`, das pastas de Perfil, Cartões, Investimentos e da apresentação, o registro de itens do Perfil, `src/app/_server/request.ts` e `account-use-cases.ts`, as rotas de saúde, a segurança da U3, a tabela `card_share`, os nomes das demais migrações, o teste do script de indicadores, `ops-redelete.ts`, `local-env.mjs`, `eslint.config.mjs`, os nomes de `.env.example` e a linha do `node --test` no `ci.yml`. A prosa da base fora dessas áreas foi preservada; a cobertura profunda anterior foi rebaixada para `shallow.paths` porque não foi reverificada. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, o estado local da Vercel, os valores dos arquivos `.env*`, o grafo gerado, a pasta `.ux-review/`, a instalação do AI-DLC e os arquivos não versionados `Orçabeto.zip` e `melhorias.txt`.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: pre-release-admin
fingerprint: cb4f050ad263fd0e69cfda9cb3798221e2c84fd9
analyzed:
  paths:
    - src/proxy.ts
    - src/app/(app)/perfil/page.tsx
    - src/app/(app)/perfil/AccountItems.tsx
    - src/app/(app)/cartoes/page.tsx
    - src/app/(app)/investimentos/page.tsx
    - src/app/_landing/landing-content.ts
    - src/account/legal/catalog.ts
    - src/account/domain/session-meta.ts
    - src/platform/db/client.ts
    - src/platform/db/person-transaction.ts
    - src/platform/db/server-call.ts
    - scripts/check-daily-indicators.mjs
    - .github/workflows/indicators.yml
    - supabase/migrations/20261128211632_u1_tables.sql
    - supabase/migrations/20261128211700_u1_security.sql
    - supabase/migrations/20261129205737_u3_organizers.sql
    - supabase/migrations/20261204011236_u7_account.sql
    - supabase/migrations/20261204011300_u7_account_security.sql
  components:
    - Web App
    - Account
    - Platform
    - Database
    - Operations Scripts
    - CI/CD Pipelines
shallow:
  paths:
    - src/app/(app)/perfil/
    - src/app/(app)/cartoes/
    - src/app/(app)/investimentos/
    - src/app/(app)/layout.tsx
    - src/app/_landing/
    - src/app/_server/request.ts
    - src/app/_server/account-use-cases.ts
    - src/app/api/saude/
    - src/account/
    - src/platform/
    - src/ui-kit/extension-registry.ts
    - src/ui-kit/registrations/
    - supabase/migrations/20261129205800_u3_organizers_security.sql
    - supabase/migrations/
    - scripts/check-daily-indicators.test.mjs
    - scripts/ops-redelete.ts
    - scripts/local-env.mjs
    - eslint.config.mjs
    - .env.example
    - .github/workflows/ci.yml
    - src/app/page.tsx
    - src/app/layout.tsx
    - src/app/globals.css
    - src/app/(auth)/
    - src/app/antes-de-comecar/
    - src/app/boas-vindas/
    - src/app/LegalPage.tsx
    - src/app/politica-de-privacidade/
    - src/app/termos-de-uso/
    - src/app/(app)/PanelLink.tsx
    - src/app/(app)/painel/page.tsx
    - src/app/(app)/painel/PanelQuickAdd.tsx
    - src/app/(app)/painel/panel-month.ts
    - next.config.ts
    - src/ui-kit/AppShell/
    - src/ui-kit/Button/
    - src/ui-kit/BottomNav/
    - src/ui-kit/TextField/
    - src/ui-kit/ViewportFit/
    - src/ui-kit/PolicyAcceptance/
    - src/ui-kit/tokens.css
    - design-system/
    - src/app/(app)/painel/
    - src/app/(app)/inicio/
    - src/app/(app)/messages.ts
    - src/ui-kit/QuickAdd/
    - src/ui-kit/CardList/
    - src/ui-kit/InvoiceSummary/
    - src/ui-kit/MyShareList/
    - src/ui-kit/Toast/
    - src/ui-kit/TransactionRow/
    - src/ui-kit/
    - src/components/ui/
    - src/app/
    - src/ledger/application/
    - src/ledger/infrastructure/
    - src/monthly-overview/
    - src/personal-balance/
    - src/shared-kernel/money.ts
    - src/income-split/application/
    - src/personal-income/
    - src/testing/
    - src/lib/
    - src/account/legal/
    - supabase/config.jsonc
    - supabase/templates/
    - tests/
    - e2e/
    - docs/operacao/
    - src/ui-kit/QuickAdd/QuickAdd.tsx
    - src/ui-kit/QuickAdd/sections.tsx
    - src/ui-kit/QuickAdd/form-context.ts
    - src/ui-kit/AmountField/AmountField.tsx
    - src/ui-kit/MonthNav/MonthNav.tsx
    - src/monthly-overview/domain/month-window.ts
    - src/shared-kernel/month-ref.ts
    - src/shared-kernel/amount-input.ts
    - src/ledger/domain/installment-rules.ts
    - src/ledger/domain/transaction-rules.ts
    - src/app/(app)/inicio/HomeScreen.tsx
    - src/app/(app)/inicio/page.tsx
    - src/personal-balance/domain/starting-wealth.ts
    - src/cards/
    - supabase/migrations/20261209091739_u5_shared_cards.sql
    - src/personal-balance/domain/expense-lines.ts
    - src/personal-balance/contracts/personal-balance-port.v1.ts
    - src/app/_server/
    - src/ledger/application/record-transaction.ts
    - src/app/(app)/actions.ts
    - src/app/(app)/ledger-actions.ts
    - e2e/homologacao/entrega.spec.ts
    - e2e/u5-cards/purchase.spec.ts
    - e2e/u4-balance/welcome.spec.ts
    - package.json
    - src/platform/http/
    - src/platform/auth/identity.ts
    - src/app/(app)/recorded-toast.ts
    - src/savings/
    - src/benefits/
    - src/app/(app)/vr-va/
    - .github/workflows/deliver.yml
    - e2e/u1/privacy.spec.ts
    - vercel.json
    - ./
```
