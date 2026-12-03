# Entidades — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- A U6 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- US5.1–US5.6 e a parte da U6 em US3.4, US4.5–US4.7 e US6.2 de `inception/user-stories/stories.md` (`stories`).
- FR8 e NFR7 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O IncomeSplit, `MonthlyIncome` e `IncomeSharingSettings` em `inception/domain-design/components.md` (`components`).
- `LedgerPortV1` (`splitMode`, `getSplitExpensesTotal`) e os eventos em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q3 de `functional-design-questions.md`.

```yaml
entities:
  - name: MonthlyIncome
    owner: IncomeSplit
    description: A renda de um membro num mês de um organizador compartilhado.
    attributes:
      - { name: incomeId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: membershipId, type: identifier, required: true, references: Membership }
      - { name: month, type: month, required: true, notes: "até o mês atual" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
      - { name: reportedAt, type: instant, required: true, notes: "desempate da sobra (BR20.8)" }
      - { name: updatedAt, type: instant, required: true }
    constraints:
      - "uma por (membershipId, month)"
      - "a participação é do mesmo organizador"

  - name: IncomeSharingSettings
    owner: IncomeSplit
    description: A preferência de visibilidade e o consentimento de um membro num organizador.
    attributes:
      - { name: membershipId, type: identifier, required: true, unique: true, references: Membership }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: visibility, type: enum, required: true, allowed: [proportion, amount], default: proportion }
      - { name: consentAcceptedAt, type: instant, required: true, notes: "a base legal registrada (Q3); a linha só existe com consentimento" }

  - name: SplitSnapshot
    owner: IncomeSplit
    description: A divisão congelada de um mês fechado, gravada quando um membro sai ou retira o consentimento (Q1).
    attributes:
      - { name: snapshotId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: month, type: month, required: true }
      - { name: splitTotalCents, type: integer, required: true, min: 0 }
      - { name: frozenAt, type: instant, required: true }
      - { name: reasonMembershipId, type: identifier, required: true, references: Membership, notes: "quem saiu; mostrado pelo rótulo, ex-membro" }
      - { name: reason, type: enum, required: true, allowed: [left, removed, account-deleted, consent-withdrawn], notes: "escolhe o texto do mês congelado (BR20.9)" }
    constraints:
      - "um por (organizerId, month); o primeiro congelado vale, e nenhuma saída seguinte o muda"
      - "nenhum valor de renda"

  - name: SplitSnapshotShare
    owner: IncomeSplit
    description: A proporção e a cota de um membro num mês congelado.
    attributes:
      - { name: snapshotId, type: identifier, required: true, references: SplitSnapshot }
      - { name: membershipId, type: identifier, required: true, references: Membership }
      - { name: proportionBasisPoints, type: integer, required: true, min: 0, max: 10000, notes: "proporção em centésimos de ponto percentual" }
      - { name: shareCents, type: integer, required: true, min: 0 }
    constraints:
      - "a soma de shareCents é splitTotalCents"

  - name: Transaction (acréscimo)
    owner: Ledger
    description: A U6 acrescenta a marca de divisão ao lançamento da U1/U4.
    attributes:
      - { name: splitMode, type: enum, required: false, allowed: [split, individual], notes: "só em despesa de organizador compartilhado; vazia em receita e no Pessoal" }

  - name: RecurringSeries (acréscimo)
    owner: Ledger
    attributes:
      - { name: splitMode, type: enum, required: false, allowed: [split, individual], notes: "copiada para cada ocorrência (BR15.1)" }

  - name: InstallmentPurchase (acréscimo)
    owner: Ledger
    attributes:
      - { name: splitMode, type: enum, required: false, allowed: [split, individual], notes: "copiada para cada parcela" }

  - name: MonthSplit
    owner: IncomeSplit
    kind: read-model
    description: O resultado da Divisão de um mês, montado a cada leitura ou lido do congelado.
    attributes:
      - { name: month, type: month, required: true }
      - { name: status, type: enum, required: true, allowed: [frozen, missing, no-split, complete], notes: "nessa ordem de precedência (BR20.10)" }
      - { name: splitTotalCents, type: integer, required: true }
      - { name: members, type: list, required: true, notes: "por membro: rótulo, renda 'informada' / 'falta' / valor quando visível, proporção e cota" }
```

## Resumo

| Entidade | Dono | O que a U6 faz com ela |
|---|---|---|
| MonthlyIncome | IncomeSplit | Informar, sugerir, alterar, apagar |
| IncomeSharingSettings | IncomeSplit | Visibilidade e consentimento |
| SplitSnapshot e SplitSnapshotShare | IncomeSplit | Congelar meses fechados quando alguém sai (Q1) |
| `splitMode` em Transaction, RecurringSeries e InstallmentPurchase | Ledger | Marcar dividida ou individual |
| MonthSplit | IncomeSplit (leitura) | A tela Divisão |

**Elementos acrescentados ao que `components.md` lista:**
- **`consentAcceptedAt`** substitui o `legalBasisAcceptedAt` de `components.md`, com o mesmo papel, pela resposta Q3.
- **`SplitSnapshot` e `SplitSnapshotShare`** decorrem da resposta Q1 (R-03).
- **`splitMode` nas três tabelas do Ledger** vem de FR8.4 e de `TransactionViewV1.splitMode` no contrato.
