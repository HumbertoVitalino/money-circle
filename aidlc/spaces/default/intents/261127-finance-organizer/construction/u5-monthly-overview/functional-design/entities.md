# Entidades — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- A U5 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- US3.1–US3.3, US4.4 e US6.1 de `inception/user-stories/stories.md` (`stories`).
- FR6.7, FR7 e FR9.1 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O MonthlyOverview em `inception/domain-design/components.md` (`components`), "sem dados próprios".
- `LedgerPortV1` e `MonthlyOverviewPortV1` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q4 de `functional-design-questions.md`.

**MonthlyOverview não guarda nada.** As entidades abaixo são modelos de leitura, montados a cada pedido a partir das portas de Ledger, Organizers e Categories. Nenhuma tabela nova nasce nesta unidade.

```yaml
entities:
  - name: MonthSummary
    owner: MonthlyOverview
    kind: read-model
    description: O saldo, as entradas e as saídas de um organizador num mês (BalanceCard).
    attributes:
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: month, type: month, required: true, notes: "YYYY-MM em America/Sao_Paulo" }
      - { name: incomeCents, type: integer, required: true, min: 0 }
      - { name: expenseCents, type: integer, required: true, min: 0 }
      - { name: balanceCents, type: integer, required: true, notes: "incomeCents − expenseCents; pode ser negativo" }
    constraints:
      - "balanceCents é sempre incomeCents − expenseCents"

  - name: CategoryShare
    owner: MonthlyOverview
    kind: read-model
    description: O gasto de uma categoria num mês, com o percentual do total de saídas.
    attributes:
      - { name: categoryId, type: identifier, required: true, references: Category }
      - { name: name, type: text, required: true, notes: "inclusive de categoria arquivada" }
      - { name: totalCents, type: integer, required: true, min: 0, notes: "0 só para a barra 'Outras' que recebe a sobra (BR19.4)" }
      - { name: percent, type: integer, required: true, min: 0, max: 100 }
    constraints:
      - "a soma dos percentuais de um mês com gasto é exatamente 100"
      - "a soma de totalCents é o total de saídas do mês"

  - name: MonthlyPoint
    owner: MonthlyOverview
    kind: read-model
    description: Entradas e saídas de um mês na janela dos últimos 6 meses.
    attributes:
      - { name: month, type: month, required: true }
      - { name: incomeCents, type: integer, required: true, min: 0 }
      - { name: expenseCents, type: integer, required: true, min: 0 }
    constraints:
      - "no máximo 6 pontos, do mês escolhido para trás; meses sem lançamento ficam de fora"

  - name: OrganizerBalance
    owner: MonthlyOverview
    kind: read-model
    description: O saldo do mês atual de um organizador, para o seletor (MonthlyOverviewPortV1).
    attributes:
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: balanceCents, type: integer, required: true }

  - name: ExportRow
    owner: MonthlyOverview
    kind: read-model
    description: Uma linha do CSV, um lançamento de um organizador da pessoa.
    attributes:
      - { name: occurredOn, type: date, required: true }
      - { name: organizerName, type: text, required: true }
      - { name: kind, type: enum, required: true, allowed: [expense, income] }
      - { name: categoryName, type: text, required: true }
      - { name: amountCents, type: integer, required: true, min: 1 }
      - { name: description, type: text, required: false, max: 140 }
      - { name: authorLabel, type: text, required: true, notes: "nome de exibição ou 'ex-membro'" }
    constraints:
      - "nenhum atributo de renda (BR19.9)"
```

## Resumo

| Modelo de leitura | De onde vem | Onde aparece |
|---|---|---|
| MonthSummary | `getMonthTotals` (Ledger) | BalanceCard no início (T3) e no Resumo (T7) |
| CategoryShare | `getMonthExpensesByCategory` (Ledger) e `getCategoryNames` (Categories) | Gráfico por categoria (T7) |
| MonthlyPoint | `getMonthlyTotals` (Ledger) | Gráfico e tabela dos 6 meses (T7) |
| OrganizerBalance | `getMonthTotals` de cada organizador | Seletor (U3) |
| ExportRow | `listTransactionsForExport` (Ledger), `listMyOrganizers` e `getMembershipLabels` (Organizers), `getCategoryNames` (Categories) | Arquivo CSV |
