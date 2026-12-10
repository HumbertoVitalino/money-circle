# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-09
- Commit: 5a798c4cf798f3a0b2440de7bee8abfc71a622f5

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261209-usability-quick-wins`, sobre uma base desatualizada (a varredura anterior, de 2026-12-09 no commit `03d7278`, para a intenção `261209-homologation-quick-wins`, ficou para trás com a U5 da intenção 261206, cartões compartilhados, e com a própria entrega de `homologation-quick-wins`). Foram lidos a fundo o Painel (`painel/`, com "Gastos do mês"), Cartões e Fatura (`cartoes/`), a Início (`inicio/`), o layout do grupo `(app)`, `messages.ts`, `PanelLink`, as boas-vindas e, no UiKit, `QuickAdd`, `AppShell`, `CardList`, `InvoiceSummary`, `MyShareList`, `Toast` e `TransactionRow`; os arquivos de teste dessas pastas foram só percorridos pelos nomes dos casos. Foram só percorridos, fora desse conjunto, o módulo `src/cards/`, a migração da U5 (`app.my_cards`, `app.invoice_month`, `counting_month`), as linhas do mês do PersonalBalance, partes de `src/app/_server/` e do Ledger, o `MonthNav`, os registros do UiKit, os tokens, o layout raiz e três specs ponta a ponta. A prosa da base fora dessas áreas foi preservada; a cobertura profunda anterior foi rebaixada para `shallow.paths` porque não pôde ser reverificada. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, o estado local da Vercel, os arquivos `.env*`, o grafo gerado, a pasta `.ux-review/` e a instalação do AI-DLC.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: usability-quick-wins
fingerprint: ec8d4ab908f16ea23a5854897e27138444ed271f
analyzed:
  paths:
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
  components:
    - Web App
    - UiKit
shallow:
  paths:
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
    - design-system/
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
```
