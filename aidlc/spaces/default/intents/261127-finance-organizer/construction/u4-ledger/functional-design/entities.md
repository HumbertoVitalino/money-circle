# Entidades — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Entradas:**
- A U4 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- As histórias US2.2–US2.6, US2.9–US2.13 e US3.4 de `inception/user-stories/stories.md` (`stories`).
- FR2, FR4 e FR5 de `inception/requirements-analysis/requirements.md` (`requirements`).
- Os componentes Ledger e Account, ADR-003, ADR-004 e ADR-006 em `inception/domain-design/` (`components`).
- `LedgerPortV1`, `AccountPortV1` e os eventos em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q4 de `functional-design-questions.md`.

**O que muda em relação à U1:** `Transaction` ganha a ligação com a série e com a compra parcelada. `RecurringSeries`, `InstallmentPurchase` e `Card` são novas. A marca de divisão (`splitMode`) chega com a U6.

```yaml
entities:
  - name: Transaction
    owner: Ledger
    description: Um lançamento de despesa ou receita, avulso, ocorrência de uma série ou parcela de uma compra.
    attributes:
      - { name: transactionId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer, notes: "não muda depois de criado" }
      - { name: kind, type: enum, required: true, allowed: [expense, income], notes: "não muda depois de criado" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
      - { name: categoryId, type: identifier, required: true, references: Category, notes: "ativa e do mesmo tipo ao gravar" }
      - { name: occurredOn, type: date, required: true, notes: "data civil de São Paulo; a data digitada vai até 12 meses depois de hoje (Q4); parcelas e ocorrências geradas podem cair depois disso" }
      - { name: description, type: text, required: false, max: 140 }
      - { name: authorMembershipId, type: identifier, required: true, references: Membership }
      - { name: idempotencyKey, type: identifier, required: false, notes: "obrigatória nos lançamentos feitos pelo formulário; vazia nas ocorrências e parcelas geradas" }
      - { name: recurringSeriesId, type: identifier, required: false, references: RecurringSeries }
      - { name: occurrenceMonth, type: month, required: false, notes: "o mês da série a que a ocorrência pertence; preenchido junto com recurringSeriesId" }
      - { name: installmentPurchaseId, type: identifier, required: false, references: InstallmentPurchase }
      - { name: installmentNumber, type: integer, required: false, min: 1, max: 24 }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "no máximo uma ocorrência por série e mês (recurringSeriesId, occurrenceMonth)"
      - "installmentPurchaseId e installmentNumber andam juntos e são únicos juntos"
      - "um lançamento não é ao mesmo tempo ocorrência e parcela"

  - name: RecurringSeries
    owner: Ledger
    description: Um lançamento que se repete todo mês no mesmo dia (ADR-003).
    attributes:
      - { name: seriesId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: kind, type: enum, required: true, allowed: [expense, income] }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
      - { name: categoryId, type: identifier, required: true, references: Category }
      - { name: description, type: text, required: false, max: 140 }
      - { name: dayOfMonth, type: integer, required: true, min: 1, max: 31 }
      - { name: startMonth, type: month, required: true }
      - { name: endMonth, type: month, required: false, notes: "primeiro mês em que não aparece mais (FR4.4)" }
      - { name: lastMaterializedMonth, type: month, required: true, notes: "até que mês as ocorrências já foram gravadas; nunca volta" }
      - { name: authorMembershipId, type: identifier, required: true, references: Membership }
      - { name: idempotencyKey, type: identifier, required: false, notes: "a chave do formulário que criou a série; vazia nas séries criadas por 'este e os próximos'" }
    constraints:
      - "endMonth, quando há, é depois de startMonth"
      - "idempotencyKey é única por authorMembershipId"
      - "startMonth é no máximo 12 meses antes do mês em que a série foi criada"

  - name: InstallmentPurchase
    owner: Ledger
    description: Uma compra no cartão em 2 a 24 parcelas, todas gravadas no registro (ADR-003).
    attributes:
      - { name: purchaseId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: totalAmountCents, type: integer, required: true, min: 2, max: 999999999 }
      - { name: installmentCount, type: integer, required: true, min: 2, max: 24 }
      - { name: cardId, type: identifier, required: false, references: Card, notes: "fica vazio só quando a dona do cartão exclui a conta" }
      - { name: purchasedOn, type: date, required: true }
      - { name: firstInstallmentMonth, type: month, required: true }
      - { name: categoryId, type: identifier, required: true, references: Category, notes: "sempre de despesa" }
      - { name: description, type: text, required: false, max: 140 }
      - { name: authorMembershipId, type: identifier, required: true, references: Membership }
      - { name: closingDayUsed, type: integer, required: true, min: 1, max: 31, notes: "o dia de fechamento do cartão no momento do registro; as edições recalculam com ele, mesmo sem acesso ao cartão (R-05)" }
      - { name: idempotencyKey, type: identifier, required: true, notes: "a chave do formulário que registrou a compra" }
    constraints:
      - "totalAmountCents dividido por installmentCount dá pelo menos 1 centavo por parcela"
      - "idempotencyKey é única por authorMembershipId"

  - name: Card
    owner: Account
    description: Um cartão de crédito da pessoa, usado só para decidir o mês das parcelas (ADR-006).
    attributes:
      - { name: cardId, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: UserProfile }
      - { name: name, type: text, required: true, min: 1, max: 40 }
      - { name: closingDay, type: integer, required: true, min: 1, max: 31 }
      - { name: archivedAt, type: instant, required: false, default: null, notes: "arquivar no lugar de apagar (Q1)" }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "só a própria pessoa vê e altera os seus cartões"
```

## Resumo

| Entidade | Dono | O que a U4 faz com ela |
|---|---|---|
| Transaction | Ledger | Registra receita, muda data, descrição e organizador, desfaz, edita e exclui; liga ocorrências e parcelas |
| RecurringSeries | Ledger | Cria, grava as ocorrências mês a mês, muda "só este" ou "este e os próximos", encerra |
| InstallmentPurchase | Ledger | Cria com todas as parcelas, edita e exclui todas juntas |
| Card | Account | Cadastra, renomeia, arquiva e restaura; apaga na exclusão da conta |

**Elementos acrescentados ao que `components.md` lista:**
- **`archivedAt` em `Card`:** decorre da resposta Q1 (arquivar no lugar de apagar).
- **`occurrenceMonth` em `Transaction`:** permite "no máximo uma ocorrência por série e mês" mesmo quando a data da ocorrência é mudada ("só este mês").
- **`closingDayUsed` em `InstallmentPurchase`:** permite que qualquer membro edite a compra sem ler o cartão de outra pessoa, e que a compra continue editável depois que o cartão some (R-05).
- **`idempotencyKey` em `RecurringSeries` e `InstallmentPurchase`:** impede que um reenvio duplique a série ou a compra inteira (FR2.7).

Os dois ficam listados nas suposições da especificação.
