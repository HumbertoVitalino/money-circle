# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-16T03:03:34Z
- Commit: db1bd1d93fe99fd438f6dd2fa08bede8c88c6992

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261215-keyboard-and-date` (duas correções no celular: ao abrir a folha de um gasto, ela sobe e o teclado cobre os campos; e preencher a data do gasto não é intuitivo), sobre uma base desatualizada (a varredura anterior, de 2026-12-14 no commit `7a7a559`, para a intenção `261214-brand-identity`, ficou para trás com a própria entrega das U1 a U5 dessa intenção). Foram lidos a fundo a folha comum (`Sheet`), o `ViewportFit`, o registro rápido (`QuickAdd.tsx` e `sections.tsx`), o `AmountField`, o `InvoiceRecordForm`, o agrupamento por dia (`group-by-day.ts`), o layout raiz, `globals.css` e o `design-system/` (agora só um README que o declara obsoleto). Foram só percorridos os outros campos de data (edição, entrada avulsa, caixinhas, recargas de VR/VA), quem abre o registro rápido (Início e Painel), `TextField`, `tokens.css`, os testes do `Sheet`, do `ViewportFit` e do `QuickAdd`, e o spec ponta a ponta do teclado. A árvore de trabalho tinha mudanças da U4 da intenção 261214 sem commit (`QuickAdd.tsx`, `TextField.tsx`, `layout.tsx` e outras telas); a varredura leu esse estado, e a impressão digital cobre esses bytes. A prosa da base fora desses arquivos foi preservada; a cobertura profunda anterior de `src/ui-kit/` e `src/app/` foi rebaixada para `shallow.paths` porque não foi reverificada inteira. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, os valores dos arquivos `.env*`, o grafo gerado, a instalação do AI-DLC e os arquivos não versionados. Nenhum teste, build ou programa do projeto foi rodado.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: keyboard-and-date
fingerprint: 856ec943af30a3bdf789c51a705796c6544ed832
analyzed:
  paths:
    - src/ui-kit/Sheet/Sheet.tsx
    - src/ui-kit/ViewportFit/ViewportFit.tsx
    - src/ui-kit/QuickAdd/QuickAdd.tsx
    - src/ui-kit/QuickAdd/sections.tsx
    - src/ui-kit/AmountField/AmountField.tsx
    - src/ui-kit/InvoiceRecordForm/InvoiceRecordForm.tsx
    - src/ui-kit/TransactionRow/group-by-day.ts
    - src/app/layout.tsx
    - src/app/globals.css
    - design-system/
  components:
    - Web App
    - UiKit
    - Design System Reference
shallow:
  paths:
    - src/ui-kit/
    - src/app/
    - src/app/(app)/lancamentos/[id]/EditScreen.tsx
    - src/app/(app)/investimentos/SavingsDialogs.tsx
    - src/app/(app)/vr-va/BenefitsDialogs.tsx
    - src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx
    - src/ui-kit/TextField/TextField.tsx
    - src/ui-kit/Sheet/Sheet.test.tsx
    - src/ui-kit/ViewportFit/ViewportFit.test.tsx
    - src/ui-kit/QuickAdd/QuickAdd.test.tsx
    - e2e/quick-wins/keyboard.spec.ts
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
    - src/app/(app)/painel/
    - src/app/(app)/inicio/
    - src/app/(app)/messages.ts
    - src/ui-kit/QuickAdd/
    - src/ui-kit/CardList/
    - src/ui-kit/InvoiceSummary/
    - src/ui-kit/MyShareList/
    - src/ui-kit/Toast/
    - src/ui-kit/TransactionRow/
    - src/components/ui/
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
    - src/ui-kit/QuickAdd/form-context.ts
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
    - src/account/domain/theme.ts
    - src/account/domain/cookie-consent.ts
    - src/platform/http/security-headers.ts
    - components.json
    - src/organizers/infrastructure/invitation-mailer.ts
    - e2e/u7/a11y-keyboard.spec.ts
    - e2e/landing/
    - e2e/screenshots/
    - e2e/support/month-income.ts
    - lighthouserc.landing.json
    - playwright.config.ts
```
