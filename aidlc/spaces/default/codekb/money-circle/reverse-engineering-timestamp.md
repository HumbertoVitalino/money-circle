# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-14
- Commit: 7a7a5599cc4a740f6bf1beb18f6110371859ea7a

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261214-brand-identity` (identidade de marca própria para o Orçabeto: tokens claro e escuro, tipografia, logo, ilustrações e animações, página de apresentação nova, redesenho de todas as telas e troca rápida de tema com sol e lua, sem mudar regras de negócio), sobre uma base desatualizada (a varredura anterior, de 2026-12-13 no commit `1272e9c`, para a intenção `261213-pre-release-admin`, ficou para trás com a própria entrega do painel administrativo e da proteção de `/cartoes`, `/investimentos` e `/admin`). Foram lidos a fundo a camada visual inteira: `src/ui-kit/` (tokens e o teste deles, todos os componentes, contratos e registros), `src/app/` (layout raiz, `globals.css`, metadados, favicon, imagem de compartilhamento, `robots`, `sitemap`, a página de apresentação e as suas capturas, as cascas e as telas de cada rota, os `loading.tsx` e `error.tsx`) e o protótipo `design-system/`. Foram só percorridos o domínio do tema e do aviso de cookies do Account, os cabeçalhos de segurança e o `next.config.ts`, o `proxy`, o `components.json`, as cores dos emails (convite e modelos do Auth), os specs ponta a ponta de tema, de acessibilidade e da apresentação, a configuração do Playwright e do Lighthouse da apresentação, e linhas do `package.json`. A prosa da base fora da camada visual foi preservada; a cobertura profunda anterior foi rebaixada para `shallow.paths` porque não foi reverificada. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, o estado local da Vercel, os valores dos arquivos `.env*`, o grafo gerado, a pasta `.ux-review/`, a instalação do AI-DLC e os arquivos não versionados `Orçabeto.zip`, `melhorias.txt` e `scripts/seed-demo.mjs`. A entrada `./` da lista rasa anterior não foi levada adiante, porque um bloco parcial não pode conter `./`.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: brand-identity
fingerprint: 67dccbabeea8b0f862b189d14b338ed1eb07ef3b
analyzed:
  paths:
    - src/ui-kit/
    - src/app/
    - design-system/
  components:
    - Web App
    - UiKit
    - Design System Reference
shallow:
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
