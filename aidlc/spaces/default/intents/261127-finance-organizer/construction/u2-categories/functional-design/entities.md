# Entidades — U2 Categorias (`u2-categories`)

**Entradas:**
- A U2 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- As histórias US2.7 e US2.8 de `inception/user-stories/stories.md` (`stories`).
- Os requisitos FR3.1–FR3.4 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O componente Categories em `inception/domain-design/components.md` (`components`).
- `CategoriesPortV1`, `LedgerPortV1.getCategoryUsage` e o evento `OrganizerDeleted` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q3 de `functional-design-questions.md`.

**O que muda em relação à U1:** a entidade `Category` já existe. A U2 não acrescenta atributo: passa a usar `archivedAt`, permite mudar `name` e define a categoria fixa "Outras". A contagem de uso é um valor de leitura do Ledger, sem armazenamento próprio.

```yaml
entities:
  - name: Category
    owner: Categories
    description: Uma categoria de despesa ou de receita de um organizador.
    attributes:
      - { name: categoryId, type: identifier, required: true, unique: true }
      - { name: organizerId, type: identifier, required: true, references: Organizer, notes: "nunca muda" }
      - { name: name, type: text, required: true, min: 1, max: 40, constraints: "aparado nas pontas, sem espaços internos repetidos (BR6.1)" }
      - { name: kind, type: enum, required: true, allowed: [expense, income], notes: "nunca muda" }
      - { name: isDefault, type: boolean, required: true, default: false, notes: "true só para a lista padrão; as criadas pelos membros são false" }
      - { name: sortOrder, type: integer, required: true, min: 0, notes: "ordem padrão dentro do tipo; uma categoria nova entra no fim (BR6.4)" }
      - { name: archivedAt, type: instant, required: false, default: null, notes: "preenchido ao arquivar, vazio ao restaurar" }
    constraints:
      - "nome único por organizador e tipo, sem diferença de maiúsculas e acentos, contando ativas e arquivadas (BR6.2)"
      - "a categoria padrão Outras de cada tipo não muda de nome nem é arquivada (BR6.8)"
    relationships:
      - { to: Organizer, cardinality: "N para 1", direction: "Category.organizerId aponta para Organizer" }
      - { to: Transaction, cardinality: "1 para 0..N", direction: "Transaction.categoryId aponta para Category" }

  - name: CategoryUsage
    owner: Ledger
    description: Quantas vezes quem chama usou cada categoria num organizador. É calculado na leitura, a partir dos lançamentos, e não é guardado.
    attributes:
      - { name: categoryId, type: identifier, required: true, references: Category }
      - { name: uses, type: integer, required: true, min: 1, notes: "lançamentos com a participação de quem chama como autora, em todo o histórico (BR7.2)" }
```

## Resumo

| Entidade | Dono | O que a U2 faz com ela |
|---|---|---|
| Category | Categories | Cria, renomeia, arquiva, restaura, ordena para o registro rápido e apaga quando o organizador é apagado |
| CategoryUsage | Ledger | Leitura nova, acrescentada ao Ledger pela U2, que a área de registro entrega à regra de ordem |
