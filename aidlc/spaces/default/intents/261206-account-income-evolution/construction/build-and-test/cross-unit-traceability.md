# Rastreabilidade entre unidades — Intenção 261206 (U1 a U7)

Fonte: saída de `aidlc engine sensor-traceability --stage build-and-test`, rodado em 2026-12-11 sobre os `traceability.json` das sete unidades.

## Veredito

**PASSOU.** 202 requisitos e critérios rastreados, 202 cobertos, 0 sem cobertura.
Nenhum critério foi passado de uma unidade para outra sem que alguma unidade o construísse (nenhum item em `handed_off`).

## Requisitos funcionais e não funcionais

Cada requisito `FR` é coberto pelos critérios de aceite das histórias. Cada grupo `NFR` é coberto pelos `NFRx.y` detalhados das unidades.

| Requisito | Coberto | Por meio de |
|---|---|---|
| FR1.1 | Sim | AC1.1.1, AC1.1.2, AC1.1.3, AC1.1.4, AC1.1.5 |
| FR1.2 | Sim | AC1.1.1, AC1.1.2, AC1.1.3, AC1.1.4, AC1.1.5 |
| FR1.3 | Sim | AC1.3.1, AC1.3.2, AC1.3.3, AC1.3.4, AC1.3.5, AC1.3.6, AC1.3.7, AC1.3.8 |
| FR1.4 | Sim | AC1.1.1, AC1.1.2, AC1.1.3, AC1.1.4, AC1.1.5 |
| FR1.5 | Sim | AC1.1.1, AC1.1.2, AC1.1.3, AC1.1.4, AC1.1.5 |
| FR1.6 | Sim | AC1.3.1, AC1.3.2, AC1.3.3, AC1.3.4, AC1.3.5, AC1.3.6, AC1.3.7, AC1.3.8 |
| FR2.1 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR2.2 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR2.3 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR3.1 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR3.2 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR3.3 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7, AC6.3.1 e mais 2 |
| FR4.1 | Sim | AC1.5.3, AC1.5.4, AC1.5.1, AC1.5.2 |
| FR4.2 | Sim | AC1.5.3, AC1.5.4, AC1.5.1, AC1.5.2 |
| FR4.3 | Sim | AC3.5.1, AC3.5.2, AC3.5.3 |
| FR5.1 | Sim | AC1.2.1, AC1.2.2, AC1.2.3, AC1.2.4, AC1.2.5, AC1.2.6 |
| FR5.2 | Sim | AC1.2.1, AC1.2.2, AC1.2.3, AC1.2.4, AC1.2.5, AC1.2.6 |
| FR5.3 | Sim | AC1.2.1, AC1.2.2, AC1.2.3, AC1.2.4, AC1.2.5, AC1.2.6, AC3.4.1, AC3.4.2 e mais 2 |
| FR5.4 | Sim | AC1.2.1, AC1.2.2, AC1.2.3, AC1.2.4, AC1.2.5, AC1.2.6, AC7.1.1, AC7.1.2 e mais 2 |
| FR5.5 | Sim | AC1.3.1, AC1.3.2, AC1.3.3, AC1.3.4, AC1.3.5, AC1.3.6, AC1.3.7, AC1.3.8 |
| FR5.6 | Sim | AC1.3.1, AC1.3.2, AC1.3.3, AC1.3.4, AC1.3.5, AC1.3.6, AC1.3.7, AC1.3.8 |
| FR6.1 | Sim | AC2.1.1, AC2.1.2, AC2.1.3, AC2.1.4, AC2.1.5, AC2.1.6 |
| FR6.2 | Sim | AC2.1.1, AC2.1.2, AC2.1.3, AC2.1.4, AC2.1.5, AC2.1.6 |
| FR6.3 | Sim | AC2.1.1, AC2.1.2, AC2.1.3, AC2.1.4, AC2.1.5, AC2.1.6 |
| FR6.4 | Sim | AC2.2.1, AC2.2.2, AC2.2.3, AC2.2.4, AC2.2.5, AC2.2.6, AC2.2.7 |
| FR6.5 | Sim | AC2.2.1, AC2.2.2, AC2.2.3, AC2.2.4, AC2.2.5, AC2.2.6, AC2.2.7 |
| FR6.6 | Sim | AC2.2.1, AC2.2.2, AC2.2.3, AC2.2.4, AC2.2.5, AC2.2.6, AC2.2.7, AC3.4.1 e mais 3 |
| FR6.7 | Sim | AC2.3.1, AC2.3.2, AC2.3.3, AC2.3.4 |
| FR6.8 | Sim | AC2.1.1, AC2.1.2, AC2.1.3, AC2.1.4, AC2.1.5, AC2.1.6 |
| FR7.1 | Sim | AC3.1.1, AC3.1.2, AC3.1.3, AC3.1.4, AC3.1.5, AC3.1.6 |
| FR7.2 | Sim | AC3.1.1, AC3.1.2, AC3.1.3, AC3.1.4, AC3.1.5, AC3.1.6 |
| FR7.3 | Sim | AC3.1.1, AC3.1.2, AC3.1.3, AC3.1.4, AC3.1.5, AC3.1.6, AC4.3.1, AC4.3.2 e mais 5 |
| FR7.4 | Sim | AC3.1.1, AC3.1.2, AC3.1.3, AC3.1.4, AC3.1.5, AC3.1.6 |
| FR7.5 | Sim | AC3.2.1, AC3.2.2, AC3.2.3 |
| FR7.6 | Sim | AC1.3.1, AC1.3.2, AC1.3.3, AC1.3.4, AC1.3.5, AC1.3.6, AC1.3.7, AC1.3.8 |
| FR8.1 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6 |
| FR8.2 | Sim | AC3.1.1, AC3.1.2, AC3.1.3, AC3.1.4, AC3.1.5, AC3.1.6 |
| FR8.3 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6 |
| FR8.4 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6 |
| FR8.5 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6 |
| FR8.6 | Sim | AC3.4.1, AC3.4.2, AC3.4.3, AC3.4.4, AC4.2.1, AC4.2.2, AC4.2.3, AC4.2.4 e mais 2 |
| FR8.7 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6, AC1.3.1, AC1.3.2 e mais 6 |
| FR8.8 | Sim | AC3.3.1, AC3.3.2, AC3.3.3, AC3.3.4, AC3.3.5, AC3.3.6, AC4.1.1, AC4.1.2 e mais 11 |
| FR8.9 | Sim | AC1.4.1, AC1.4.2, AC1.4.3, AC1.4.4, AC1.4.5, AC1.4.6, AC1.4.7 |
| FR9.1 | Sim | AC3.5.1, AC3.5.2, AC3.5.3 |
| FR9.2 | Sim | AC3.5.1, AC3.5.2, AC3.5.3 |
| FR10.1 | Sim | AC4.1.1, AC4.1.2, AC4.1.3 |
| FR10.2 | Sim | AC4.1.1, AC4.1.2, AC4.1.3 |
| FR11.1 | Sim | AC4.2.1, AC4.2.2, AC4.2.3, AC4.2.4, AC4.2.5, AC4.2.6 |
| FR11.2 | Sim | AC4.2.1, AC4.2.2, AC4.2.3, AC4.2.4, AC4.2.5, AC4.2.6 |
| FR11.3 | Sim | AC4.2.1, AC4.2.2, AC4.2.3, AC4.2.4, AC4.2.5, AC4.2.6 |
| FR11.4 | Sim | AC4.3.1, AC4.3.2, AC4.3.3, AC4.3.4 |
| FR12.1 | Sim | AC4.4.1, AC4.4.2, AC4.4.3 |
| FR12.2 | Sim | AC4.4.1, AC4.4.2, AC4.4.3 |
| FR13.1 | Sim | AC4.5.1, AC4.5.2, AC4.5.3, AC4.5.4, AC4.5.5, AC4.5.6 |
| FR13.2 | Sim | AC4.5.1, AC4.5.2, AC4.5.3, AC4.5.4, AC4.5.5, AC4.5.6 |
| FR13.3 | Sim | AC4.5.1, AC4.5.2, AC4.5.3, AC4.5.4, AC4.5.5, AC4.5.6 |
| FR13.4 | Sim | AC4.6.1, AC4.6.2, AC4.6.3, AC4.6.4 |
| FR13.5 | Sim | AC4.5.1, AC4.5.2, AC4.5.3, AC4.5.4, AC4.5.5, AC4.5.6 |
| FR14.1 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR14.2 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR14.3 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR14.4 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR14.5 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR14.6 | Sim | AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5, AC5.1.6 |
| FR15.1 | Sim | AC6.1.1, AC6.1.2, AC6.1.3, AC6.1.4 |
| FR15.2 | Sim | AC6.2.1, AC6.2.2, AC6.2.3 |
| FR15.3 | Sim | AC6.1.1, AC6.1.2, AC6.1.3, AC6.1.4 |
| FR15.4 | Sim | AC6.1.1, AC6.1.2, AC6.1.3, AC6.1.4 |
| FR16.1 | Sim | AC6.3.1, AC6.3.2, AC6.3.3 |
| FR16.2 | Sim | AC6.3.1, AC6.3.2, AC6.3.3 |
| FR17.1 | Sim | AC7.1.1, AC7.1.2, AC7.1.3, AC7.1.4 |
| FR17.2 | Sim | AC7.1.1, AC7.1.2, AC7.1.3, AC7.1.4 |
| FR17.3 | Sim | AC7.2.1, AC7.2.2, AC7.2.3 |
| NFR1 | Sim | u1-thin-slice: NFR1.1, u1-thin-slice: NFR1.2, u1-thin-slice: NFR1.3, u1-thin-slice: NFR1.4, u1-thin-slice: NFR1.5, u1-thin-slice: NFR1.6, u1-thin-slice: NFR1.7, u1-thin-slice: NFR1.8 e mais 95 |
| NFR2 | Sim | u1-thin-slice: NFR2.1, u1-thin-slice: NFR2.2, u1-thin-slice: NFR2.3, u1-thin-slice: NFR2.4, u1-thin-slice: NFR2.5, u1-thin-slice: NFR2.6, u1-thin-slice: NFR2.7, u2-personal-income: NFR2.8 e mais 57 |
| NFR3 | Sim | u1-thin-slice: NFR3.1, u1-thin-slice: NFR3.2, u1-thin-slice: NFR3.3, u1-thin-slice: NFR3.4, u1-thin-slice: NFR3.5, u1-thin-slice: NFR3.6, u2-personal-income: NFR3.7, u2-personal-income: NFR3.2 e mais 57 |
| NFR4 | Sim | u1-thin-slice: NFR4.1, u2-personal-income: NFR4.2, u3-expense-ownership: NFR4.3, u4-personal-balance: NFR4.4, u5-shared-cards: NFR4.5, u6-savings: NFR4.6, u7-benefits: NFR4.7 |
| NFR5 | Sim | u1-thin-slice: NFR5.1, u2-personal-income: NFR5.2, u3-expense-ownership: NFR5.3, u4-personal-balance: NFR5.4, u5-shared-cards: NFR5.5, u6-savings: NFR5.6, u7-benefits: NFR5.7 |
| NFR6 | Sim | u6-savings: NFR6.8, u7-benefits: NFR6.9 |
| NFR7 | Sim | u1-thin-slice: NFR7.1, u1-thin-slice: NFR7.6, u1-thin-slice: NFR7.2, u1-thin-slice: NFR7.4, u2-personal-income: NFR7.7, u2-personal-income: NFR7.8, u2-personal-income: NFR7.6, u3-expense-ownership: NFR7.12 e mais 23 |
| NFR8 | Sim | u3-expense-ownership: NFR8.7, u4-personal-balance: NFR8.8, u4-personal-balance: NFR8.9, u5-shared-cards: NFR8.10, u5-shared-cards: NFR8.11, u5-shared-cards: NFR8.8, u6-savings: NFR8.12 |
| NFR9 | Sim | u4-personal-balance: NFR9.1, u5-shared-cards: NFR9.2, u6-savings: NFR9.3, u7-benefits: NFR9.4 |
| NFR10 | Sim | u1-thin-slice: NFR10.1, u1-thin-slice: NFR10.2, u1-thin-slice: NFR10.3, u2-personal-income: NFR10.1, u2-personal-income: NFR10.3, u2-personal-income: NFR10.4, u2-personal-income: NFR10.5, u3-expense-ownership: NFR10.6 e mais 10 |

## Critérios de aceite

| Critério | Coberto | Unidade: arquivo que constrói |
|---|---|---|
| AC1.1.1 | Sim | u1-thin-slice: `src/app/(app)/perfil/rendimentos/IncomeSourcesScreen.tsx` |
| AC1.5.3 | Sim | u1-thin-slice: `supabase/migrations/20261206151733_u1_income_profile.sql` |
| AC1.5.4 | Sim | u1-thin-slice: `tests/integration/u1-income/migration.test.ts` |
| AC1.1.2 | Sim | u1-thin-slice: `src/personal-income/domain/income-source.ts` |
| AC1.1.3 | Sim | u1-thin-slice: `src/personal-income/infrastructure/income-source-repository.ts` |
| AC1.1.4 | Sim | u1-thin-slice: `src/personal-income/domain/income-source.ts` |
| AC1.1.5 | Sim | u1-thin-slice: `src/personal-income/domain/income-source.test.ts` |
| AC1.2.1 | Sim | u1-thin-slice: `supabase/migrations/20261206151733_u1_income_profile.sql` |
| AC1.2.2 | Sim | u1-thin-slice: `src/ui-kit/SplitPanel/SplitPanel.tsx` |
| AC1.2.3 | Sim | u1-thin-slice: `e2e/u1-income/split.spec.ts` |
| AC1.2.4 | Sim | u1-thin-slice: `src/ui-kit/SplitPanel/SplitConsent.tsx` |
| AC1.2.5 | Sim | u1-thin-slice: `tests/integration/u1-income/month-split.test.ts` |
| AC1.2.6 | Sim | u1-thin-slice: `tests/integration/u1-income/freeze.test.ts` |
| AC1.3.1 | Sim | u2-personal-income: `src/personal-income/domain/income-source.ts` |
| AC1.3.2 | Sim | u2-personal-income: `src/personal-income/application/personal-income-port.ts` |
| AC1.3.3 | Sim | u2-personal-income: `src/personal-income/domain/income-source.ts` |
| AC1.3.4 | Sim | u2-personal-income: `src/ui-kit/MonthIncomeDialog/MonthIncomeDialog.tsx` |
| AC1.3.5 | Sim | u2-personal-income: `src/personal-income/domain/one-off.ts` |
| AC1.3.6 | Sim | u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql` |
| AC1.3.7 | Sim | u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql` |
| AC1.3.8 | Sim | u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql` |
| AC1.4.1 | Sim | u4-personal-balance: `e2e/u4-balance/welcome.spec.ts` |
| AC1.4.2 | Sim | u4-personal-balance: `e2e/u4-balance/welcome.spec.ts` |
| AC1.4.3 | Sim | u4-personal-balance: `e2e/u4-balance/welcome.spec.ts` |
| AC1.4.4 | Sim | u4-personal-balance: `src/personal-balance/domain/starting-wealth.test.ts` |
| AC1.4.5 | Sim | u4-personal-balance: `tests/integration/u4-balance/wealth.test.ts` |
| AC1.4.6 | Sim | u4-personal-balance: `e2e/u4-balance/wealth.spec.ts` |
| AC1.4.7 | Sim | u4-personal-balance: `src/ui-kit/StartingWealthForm/StartingWealthForm.test.tsx` |
| AC1.5.1 | Sim | u1-thin-slice: `src/ui-kit/QuickAdd/QuickAdd.tsx` |
| AC1.5.2 | Sim | u1-thin-slice: `src/ledger/domain/transaction-rules.ts` |
| AC2.1.1 | Sim | u3-expense-ownership: `src/ui-kit/QuickAdd/QuickAdd.tsx` |
| AC2.1.2 | Sim | u3-expense-ownership: `tests/integration/u3-ownership/split.test.ts` |
| AC2.1.3 | Sim | u3-expense-ownership: `src/ledger/domain/ownership.ts` |
| AC2.1.4 | Sim | u3-expense-ownership: `src/ledger/application/record-transaction.ts` |
| AC2.1.5 | Sim | u3-expense-ownership: `src/ui-kit/OwnershipChoice/OwnershipChoice.tsx` |
| AC2.1.6 | Sim | u3-expense-ownership: `src/ledger/application/change-ownership.ts` |
| AC2.2.1 | Sim | u3-expense-ownership: `src/ledger/infrastructure/transaction-repository.ts` |
| AC2.2.2 | Sim | u3-expense-ownership: `src/ledger/application/answer-confirmation.ts` |
| AC2.2.3 | Sim | u3-expense-ownership: `tests/integration/u3-ownership/answer.test.ts` |
| AC2.2.4 | Sim | u3-expense-ownership: `supabase/migrations/20261207125423_u3_expense_ownership.sql` |
| AC2.2.5 | Sim | u3-expense-ownership: `src/ledger/application/ledger-port.ts` |
| AC2.2.6 | Sim | u3-expense-ownership: `src/ledger/application/decide-refused.ts` |
| AC2.2.7 | Sim | u3-expense-ownership: `src/app/(app)/lancamentos/[id]/EditScreen.tsx` |
| AC2.3.1 | Sim | u3-expense-ownership: `supabase/migrations/20261207125423_u3_expense_ownership.sql` |
| AC2.3.2 | Sim | u3-expense-ownership: `tests/integration/u3-ownership/trigger.test.ts` |
| AC2.3.3 | Sim | u3-expense-ownership: `tests/integration/u3-ownership/trigger.test.ts` |
| AC2.3.4 | Sim | u3-expense-ownership: `tests/integration/u3-ownership/answer.test.ts` |
| AC3.1.1 | Sim | u4-personal-balance: `src/personal-balance/domain/month-balance.test.ts` |
| AC3.1.2 | Sim | u4-personal-balance: `src/personal-balance/domain/month-balance.test.ts` |
| AC3.1.3 | Sim | u4-personal-balance: `tests/integration/u4-balance/balance.test.ts` |
| AC3.1.4 | Sim | u4-personal-balance: `tests/integration/u4-balance/summary.test.ts` |
| AC3.1.5 | Sim | u4-personal-balance: `src/ui-kit/PersonBalanceCard/PersonBalanceCard.test.tsx` |
| AC3.1.6 | Sim | u4-personal-balance: `src/personal-balance/domain/share-lines.test.ts` |
| AC3.2.1 | Sim | u4-personal-balance: `tests/integration/u4-balance/summary.test.ts` |
| AC3.2.2 | Sim | u4-personal-balance: `e2e/u4-balance/recalc.spec.ts` |
| AC3.2.3 | Sim | u4-personal-balance: `tests/integration/u4-balance/summary.test.ts` |
| AC3.3.1 | Sim | u4-personal-balance: `e2e/u4-balance/dashboard.spec.ts` |
| AC3.3.2 | Sim | u4-personal-balance: `src/ui-kit/MyShareList/MyShareList.test.tsx` |
| AC3.3.3 | Sim | u4-personal-balance: `src/personal-balance/domain/category-key.test.ts` |
| AC3.3.4 | Sim | u4-personal-balance: `e2e/u4-balance/month-list.spec.ts` |
| AC3.3.5 | Sim | u4-personal-balance: `e2e/u4-balance/dashboard.spec.ts` |
| AC3.3.6 | Sim | u4-personal-balance: `src/app/(app)/painel/page.tsx` |
| AC3.4.1 | Sim | u4-personal-balance: `e2e/u4-balance/pending.spec.ts` |
| AC3.4.2 | Sim | u3-expense-ownership: `src/ledger/domain/ownership.ts`<br>u4-personal-balance: `src/ui-kit/TransactionRow/TransactionRow.test.tsx` |
| AC3.4.3 | Sim | u4-personal-balance: `e2e/u4-balance/pending.spec.ts` |
| AC3.4.4 | Sim | u3-expense-ownership: `src/ui-kit/TransactionRow/TransactionRow.tsx`<br>u4-personal-balance: `src/ui-kit/PendingList/PendingList.test.tsx` |
| AC3.5.1 | Sim | u4-personal-balance: `e2e/u4-balance/organizer-top.spec.ts` |
| AC3.5.2 | Sim | u4-personal-balance: `src/ui-kit/BalanceCard/BalanceCard.test.tsx` |
| AC3.5.3 | Sim | u4-personal-balance: `e2e/u4-balance/organizer-top.spec.ts` |
| AC4.1.1 | Sim | u5-shared-cards: `src/app/(app)/painel/cards-block.test.tsx` |
| AC4.1.2 | Sim | u5-shared-cards: `src/app/(app)/cartoes/CardsScreen.test.tsx` |
| AC4.1.3 | Sim | u5-shared-cards: `tests/integration/u5-cards/card-guard.test.ts` |
| AC4.2.1 | Sim | u5-shared-cards: `tests/integration/u5-cards/shares.test.ts` |
| AC4.2.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/server.test.ts` |
| AC4.2.3 | Sim | u5-shared-cards: `e2e/u5-cards/share.spec.ts` |
| AC4.2.4 | Sim | u5-shared-cards: `e2e/u5-cards/share.spec.ts` |
| AC4.2.5 | Sim | u5-shared-cards: `e2e/u5-cards/share.spec.ts` |
| AC4.2.6 | Sim | u5-shared-cards: `tests/integration/u5-cards/auto-end.test.ts` |
| AC4.3.1 | Sim | u5-shared-cards: `src/ledger/application/card-purchase.test.ts` |
| AC4.3.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/month-readers.test.ts` |
| AC4.3.3 | Sim | u5-shared-cards: `src/cards/domain/invoice-month.test.ts` |
| AC4.3.4 | Sim | u5-shared-cards: `tests/integration/u5-cards/guest-share.test.ts` |
| AC4.4.1 | Sim | u5-shared-cards: `tests/integration/u5-cards/invoice.test.ts` |
| AC4.4.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/invoice.test.ts` |
| AC4.4.3 | Sim | u5-shared-cards: `tests/integration/u5-cards/invoice.test.ts` |
| AC4.5.1 | Sim | u5-shared-cards: `tests/integration/u5-cards/invoice.test.ts` |
| AC4.5.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/payments.test.ts` |
| AC4.5.3 | Sim | u5-shared-cards: `tests/integration/u5-cards/payments.test.ts` |
| AC4.5.4 | Sim | u5-shared-cards: `tests/integration/u5-cards/payments.test.ts` |
| AC4.5.5 | Sim | u5-shared-cards: `src/app/(app)/cartoes/CardsScreen.test.tsx` |
| AC4.5.6 | Sim | u5-shared-cards: `src/app/(app)/cartoes/[cardId]/fatura/InvoiceScreen.test.tsx` |
| AC4.6.1 | Sim | u5-shared-cards: `tests/integration/u5-cards/guest-share.test.ts` |
| AC4.6.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/transfers.test.ts` |
| AC4.6.3 | Sim | u5-shared-cards: `tests/integration/u5-cards/transfers.test.ts` |
| AC4.6.4 | Sim | u5-shared-cards: `tests/integration/u5-cards/month-readers.test.ts` |
| AC5.1.1 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC5.1.2 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC5.1.3 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC5.1.4 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC5.1.5 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC5.1.6 | Sim | u6-savings: `e2e/u6-savings/savings.spec.ts` |
| AC6.1.1 | Sim | u7-benefits: `src/benefits/application/benefits-port.test.ts` |
| AC6.1.2 | Sim | u7-benefits: `tests/integration/u7-benefits/functions.test.ts` |
| AC6.1.3 | Sim | u7-benefits: `src/benefits/domain/usage.test.ts` |
| AC6.1.4 | Sim | u7-benefits: `src/app/(app)/painel/benefits-block.test.tsx` |
| AC6.2.1 | Sim | u7-benefits: `tests/integration/u7-benefits/balance.test.ts` |
| AC6.2.2 | Sim | u7-benefits: `tests/integration/u7-benefits/equivalence.test.ts` |
| AC6.2.3 | Sim | u7-benefits: `tests/integration/u7-benefits/paid-with.test.ts` |
| AC6.3.1 | Sim | u7-benefits: `src/account/legal/catalog.test.ts` |
| AC6.3.2 | Sim | u7-benefits: `src/proxy.test.ts` |
| AC6.3.3 | Sim | u7-benefits: `e2e/u7-benefits/legal.spec.ts` |
| AC7.1.1 | Sim | u1-thin-slice: `tests/integration/u1-income/rls.test.ts`<br>u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql`<br>u3-expense-ownership: `tests/integration/u3-ownership/repositories.test.ts`<br>u4-personal-balance: `tests/integration/u4-balance/privileges.test.ts`<br>u5-shared-cards: `tests/integration/u5-cards/deletion.test.ts`<br>u6-savings: `tests/integration/u6-savings/isolation.test.ts`<br>u7-benefits: `tests/integration/u7-benefits/isolation.test.ts` |
| AC7.1.2 | Sim | u1-thin-slice: `tests/integration/u1-income/privileges.test.ts`<br>u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql`<br>u3-expense-ownership: `tests/integration/u3-ownership/privileges.test.ts`<br>u4-personal-balance: `tests/integration/u4-balance/share-inputs.test.ts`<br>u6-savings: `tests/integration/u6-savings/isolation.test.ts`<br>u7-benefits: `tests/integration/u7-benefits/isolation.test.ts` |
| AC7.1.3 | Sim | u4-personal-balance: `tests/integration/u5/export.test.ts`<br>u7-benefits: `src/monthly-overview/application/export-transactions.test.ts` |
| AC7.1.4 | Sim | u1-thin-slice: `tests/integration/u1-income/logs.test.ts`<br>u2-personal-income: `src/app/(app)/perfil/rendimentos/income-source-handlers.ts`<br>u3-expense-ownership: `tests/integration/u3-ownership/logs.test.ts`<br>u4-personal-balance: `src/platform/log/logger.test.ts`<br>u5-shared-cards: `tests/integration/u5-cards/deletion.test.ts`<br>u6-savings: `src/savings/application/logging.test.ts`<br>u7-benefits: `src/benefits/application/logging.test.ts` |
| AC7.2.1 | Sim | u1-thin-slice: `src/personal-income/application/on-account-deleted.ts`<br>u2-personal-income: `supabase/migrations/20261207042226_u2_income_adjustments.sql`<br>u4-personal-balance: `tests/integration/u4-balance/deletion.test.ts`<br>u5-shared-cards: `tests/integration/u5-cards/deletion.test.ts`<br>u6-savings: `tests/integration/u6-savings/account-deletion.test.ts`<br>u7-benefits: `tests/integration/u7-benefits/account-deletion.test.ts` |
| AC7.2.2 | Sim | u5-shared-cards: `tests/integration/u5-cards/deletion.test.ts` |
| AC7.2.3 | Sim | u1-thin-slice: `tests/integration/u1-income/events.test.ts`<br>u2-personal-income: `tests/integration/u2-income/events.test.ts`<br>u4-personal-balance: `tests/integration/u4-balance/deletion.test.ts`<br>u5-shared-cards: `tests/integration/u5-cards/deletion.test.ts`<br>u6-savings: `tests/integration/u6-savings/account-deletion.test.ts`<br>u7-benefits: `tests/integration/u7-benefits/account-deletion.test.ts` |

## Itens sem cobertura

Nenhum.
