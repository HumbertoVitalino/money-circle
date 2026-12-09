# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-09
- Commit: 03d7278d6af082aa9580875d4790ec55e8bb442d

Varredura FOCADA, feita pelo agente desenvolvedor sozinho (varredura e síntese), para a intenção `261209-homologation-quick-wins`, sobre uma base desatualizada (o escaneamento completo anterior, de 2026-12-05 no commit `51408f3`, ficou para trás com as U1 a U4 da intenção 261206). Foram lidos a fundo os tokens e o tema (`tokens.css`, `globals.css`, `layout.tsx`), o registro rápido e seus campos (`QuickAdd`, `AmountField`, `TextField`), a navegação de mês (`MonthNav`, `month-window.ts`, `month-ref.ts`, `panel-month.ts`, `starting-wealth.ts`), a Início e as regras de data e de parcelas do Ledger. Foram só percorridos os demais diálogos, telas e casos de uso de `src/app`, `src/ui-kit`, `src/ledger`, `src/monthly-overview` e `src/personal-balance`, e, fora do conjunto da varredura, os limites de mês de `src/income-split` e `src/personal-income`, a função `app.ensure_series_month` e as asserções de `e2e/`. A prosa da base fora dessas áreas foi preservada; a cobertura profunda anterior (`./`) foi rebaixada para `shallow.paths` porque não pôde ser reverificada. Ficaram fora, sem abrir, as dependências instaladas, a saída de build e de cobertura, o estado local da Vercel, os arquivos `.env*`, o grafo gerado e a instalação do AI-DLC.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: homologation-quick-wins
fingerprint: ea919c8931b073906e1d19056935713e0526c1ce
analyzed:
  paths:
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
  components:
    - UiKit
    - SharedKernel
    - MonthlyOverview
    - Ledger
    - Web App
    - PersonalBalance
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
```
