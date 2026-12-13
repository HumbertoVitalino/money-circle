# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-11T22:21:44Z
- Commit: faf3f4fdbc4f740f2963d8c5a57573be17c7e88d

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261211-sales-landing-page` ("algo para viabilizar a venda, começar com uma landing page"), sobre uma base desatualizada (a varredura anterior, de 2026-12-09 no commit `5a798c4`, para a intenção `261209-usability-quick-wins`, ficou para trás com 47 commits: a própria entrega de `usability-quick-wins`, as U6 e U7 da intenção 261206, investimentos e VR/VA, e a política de privacidade `2026-12-v2`). Foram lidos a fundo a superfície pública e a casca do produto: a raiz (`src/app/page.tsx`), o layout raiz e `globals.css`, o `proxy`, `next.config.ts`, o grupo `(auth)` (entrar, criar conta, recuperar senha, com as ações e os estados), "Antes de começar", as boas-vindas, `LegalPage` e as duas páginas legais, o layout do grupo `(app)`, `PanelLink`, a página do Painel com o (+) `PanelQuickAdd` e `panel-month.ts`, e no UiKit `AppShell` (com `BrandLockup`), `Button`, `BottomNav`, `TextField`, `ViewportFit`, `PolicyAcceptance` e `tokens.css`, além do protótipo `design-system/`. Foram só percorridos, fora desse conjunto, os cabeçalhos de segurança e a origem (`src/platform/http/`), a leitura da identidade, o catálogo e os textos legais, o toast de registro, os módulos e as telas de investimentos e VR/VA, `deliver.yml`, `e2e/u1/privacy.spec.ts`, `vercel.json` e o restante das telas de Painel, Início e Cartões (por diferença ou por nome). A prosa da base fora dessas áreas foi preservada; a cobertura profunda anterior foi rebaixada para `shallow.paths` porque não foi reverificada por inteiro. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, o estado local da Vercel, os arquivos `.env*`, o grafo gerado, a pasta `.ux-review/`, a instalação do AI-DLC e os arquivos não versionados `Orçabeto.zip` e `melhorias.txt`.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: sales-landing-page
fingerprint: ed29854eddf7ca788cffcedad0c65aec0c4b5d5e
analyzed:
  paths:
    - src/app/page.tsx
    - src/app/layout.tsx
    - src/app/globals.css
    - src/app/(auth)/
    - src/app/antes-de-comecar/
    - src/app/boas-vindas/
    - src/app/LegalPage.tsx
    - src/app/politica-de-privacidade/
    - src/app/termos-de-uso/
    - src/app/(app)/layout.tsx
    - src/app/(app)/PanelLink.tsx
    - src/app/(app)/painel/page.tsx
    - src/app/(app)/painel/PanelQuickAdd.tsx
    - src/app/(app)/painel/panel-month.ts
    - src/proxy.ts
    - next.config.ts
    - src/ui-kit/AppShell/
    - src/ui-kit/Button/
    - src/ui-kit/BottomNav/
    - src/ui-kit/TextField/
    - src/ui-kit/ViewportFit/
    - src/ui-kit/PolicyAcceptance/
    - src/ui-kit/tokens.css
    - design-system/
  components:
    - Web App
    - UiKit
shallow:
  paths:
    - src/app/(app)/painel/
    - src/app/(app)/cartoes/
    - src/app/(app)/inicio/
    - src/app/(app)/messages.ts
    - src/ui-kit/QuickAdd/
    - src/ui-kit/CardList/
    - src/ui-kit/InvoiceSummary/
    - src/ui-kit/MyShareList/
    - src/ui-kit/Toast/
    - src/ui-kit/TransactionRow/
    - ./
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
    - supabase/migrations/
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
    - src/ui-kit/registrations/
    - src/app/(app)/actions.ts
    - src/app/(app)/ledger-actions.ts
    - src/app/(app)/perfil/page.tsx
    - e2e/homologacao/entrega.spec.ts
    - e2e/u5-cards/purchase.spec.ts
    - e2e/u4-balance/welcome.spec.ts
    - package.json
    - src/platform/http/
    - src/platform/auth/identity.ts
    - src/app/(app)/recorded-toast.ts
    - src/savings/
    - src/benefits/
    - src/app/(app)/investimentos/
    - src/app/(app)/vr-va/
    - .github/workflows/deliver.yml
    - e2e/u1/privacy.spec.ts
    - vercel.json
```
