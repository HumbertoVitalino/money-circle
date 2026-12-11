# Entidades — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- A U1 em `inception/units-generation/unit-of-work.md`.
- A posse das entidades em `inception/domain-design/components.md`.
- As portas e os eventos em `inception/contract-design/contract-summary.md`.
- Os requisitos FR1.1, FR1.6, FR2.1, FR2.5, FR2.7, FR3.1, FR7.5, FR7.6, NFR3 e NFR5 de `inception/requirements-analysis/requirements.md`.
- As respostas Q1–Q4 de `functional-design-questions.md`.

**Quais entidades entram:** a U1 cria só as entidades e os atributos de que a fatia fina precisa. As unidades seguintes acrescentam atributos opcionais e entidades novas sem mudar os que estão aqui, seguindo as regras de mudança do contrato.

```yaml
entities:
  - name: UserProfile
    owner: Account
    description: A pessoa que usa o produto. A credencial (email e senha) fica no provedor de autenticação; aqui ficam os dados de que o domínio precisa.
    attributes:
      - { name: personId, type: identifier, required: true, unique: true, notes: "o mesmo identificador da credencial no provedor de autenticação" }
      - { name: displayName, type: text, required: true, min: 1, max: 60, constraints: "sem espaços no início ou no fim; não pode ser só espaços (Q2)" }
      - { name: email, type: email, required: true, unique: true, constraints: "o email verificado da credencial; nunca vai para logs (NFR13)" }
      - { name: activatedAt, type: instant, required: false, default: null, notes: "preenchido na primeira entrada depois da confirmação do email" }
      - { name: createdAt, type: instant, required: true }
    relationships:
      - { to: Membership, cardinality: "1 para 0..N", direction: "UserProfile é referenciado por Membership.personId" }

  - name: Organizer
    owner: Organizers
    description: Um espaço onde lançamentos são registrados. Na U1 só existe o espaço pessoal.
    attributes:
      - { name: organizerId, type: identifier, required: true, unique: true }
      - { name: name, type: text, required: true, min: 1, max: 60, default: "Pessoal" }
      - { name: kind, type: enum, required: true, allowed: [personal, shared], notes: "a U1 só cria personal" }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "cada pessoa tem no máximo um organizador personal (AC1.5.2)"
      - "o organizador personal não é renomeado nem apagado na U1"
    relationships:
      - { to: Membership, cardinality: "1 para 1..N", direction: "Membership.organizerId aponta para Organizer" }
      - { to: Category, cardinality: "1 para 1..N", direction: "Category.organizerId aponta para Organizer" }
      - { to: Transaction, cardinality: "1 para 0..N", direction: "Transaction.organizerId aponta para Organizer" }

  - name: Membership
    owner: Organizers
    description: A participação de uma pessoa num organizador. É a base de todo o isolamento de dados e é quem aparece como autor de um lançamento (ADR-004).
    attributes:
      - { name: membershipId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: personId, type: identifier, required: true, references: UserProfile, notes: "a U3 apaga este vínculo quando a participação termina" }
      - { name: role, type: enum, required: true, allowed: [owner, member], default: owner, notes: "no espaço pessoal, sempre owner" }
      - { name: status, type: enum, required: true, allowed: [active, ended], default: active, notes: "a U1 só cria active" }
      - { name: joinedAt, type: instant, required: true }
      - { name: lastUsedAt, type: instant, required: false, default: null, notes: "o organizador com o lastUsedAt mais recente é o último usado (FR2.1)" }
    constraints:
      - "no máximo uma participação active por pessoa em cada organizador"
    relationships:
      - { to: Transaction, cardinality: "1 para 0..N", direction: "Transaction.authorMembershipId aponta para Membership" }

  - name: Category
    owner: Categories
    description: Uma categoria de despesa ou de receita de um organizador.
    attributes:
      - { name: categoryId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: name, type: text, required: true, min: 1, max: 40 }
      - { name: kind, type: enum, required: true, allowed: [expense, income] }
      - { name: isDefault, type: boolean, required: true, default: false }
      - { name: sortOrder, type: integer, required: true, min: 0, notes: "ordem da lista padrão (Q1)" }
      - { name: archivedAt, type: instant, required: false, default: null, notes: "a U2 arquiva; na U1 sempre null" }
    constraints:
      - "nome único por organizador e tipo, sem diferença de maiúsculas e acentos"

  - name: Transaction
    owner: Ledger
    description: Um lançamento de despesa ou receita. Na U1 só se registram despesas pelo caminho mínimo.
    attributes:
      - { name: transactionId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: kind, type: enum, required: true, allowed: [expense, income], notes: "a U1 grava só expense; income chega pela tela na U4" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999, notes: "centavos inteiros, nunca ponto flutuante (NFR5)" }
      - { name: categoryId, type: identifier, required: true, references: Category }
      - { name: occurredOn, type: date, required: true, notes: "data civil no fuso America/Sao_Paulo; na U1, sempre hoje" }
      - { name: description, type: text, required: false, max: 140, default: null, notes: "a U4 preenche; na U1 sempre null" }
      - { name: authorMembershipId, type: identifier, required: true, references: Membership }
      - { name: idempotencyKey, type: identifier, required: true, notes: "gerada pelo formulário a cada abertura do registro (Q3)" }
      - { name: createdAt, type: instant, required: true, notes: "instante com fuso; usado para desempatar a ordem da lista" }
    constraints:
      - "idempotencyKey é única por authorMembershipId"
      - "a categoria é do mesmo organizador e do mesmo tipo do lançamento"
```

## Resumo

| Entidade | Dono | O que guarda na U1 |
|---|---|---|
| UserProfile | Account | Nome de exibição pedido no cadastro, email verificado e o momento da primeira entrada |
| Organizer | Organizers | O espaço "Pessoal", um por pessoa |
| Membership | Organizers | A participação da pessoa como dona do seu espaço pessoal, e o último organizador usado |
| Category | Categories | As 15 categorias padrão de cada organizador (10 de despesa, 5 de receita) |
| Transaction | Ledger | O gasto registrado pelo caminho mínimo, com valor em centavos, data de hoje, autor e a chave contra duplicados |

**O que fica para outras unidades:**
- **Nome na participação:** o nome de exibição copiado em `Membership` e a fonte da verdade do nome ficam para a U3 (R-06 do Domain Design). Na U1, o nome vem de `UserProfile`.
- **Atributos de séries, parcelas e divisão:** os atributos de `Transaction` ligados a séries, a parcelas e à divisão (`recurringSeriesId`, `installmentPurchaseId`, `installmentNumber`, `splitMode`) chegam com a U4 e a U6.
