# Entidades — U6 (caixinhas)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U6;
- `inception/domain-design/components.md` (components): Savings e PersonalBalance, com ADR-012 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 5, 8 e 10;
- `inception/requirements-analysis/requirements.md` (requirements): FR7.1, FR7.4, FR7.5, FR8.8, FR14, FR17 e NFR9;
- respostas Q1 a Q6 de `functional-design-questions.md`. Você deixou essas escolhas comigo na mensagem em que disse que ia dormir; fiquei com as opções recomendadas (A em todas). Elas estão em `functional-spec.md`, "Decisões deste desenho", para você conferir.

O bloco abaixo é a fonte da verdade do modelo de dados de U6.
- Valores em dinheiro são sempre centavos inteiros.
- Meses são `YYYY-MM` e datas são `YYYY-MM-DD`, no fuso America/Sao_Paulo.

U6 acrescenta duas coisas guardadas, as duas só da própria pessoa:
- a caixinha;
- o movimento (aplicação ou resgate).

O valor da caixinha é guardado nela mesma e muda junto com cada movimento, no mesmo comando. A atualização do valor (rendimento) só troca esse número e não deixa histórico (Q4: os meses passados não mostram o patrimônio total).

```yaml
entities:
  - name: SavingsBox
    owner_component: Savings
    status: new
    description: Uma caixinha de investimento da pessoa, com nome e valor atual.
    attributes:
      - { name: boxId, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "quem criou; nunca muda; sem cascata: a reação a AccountDeleted apaga as caixinhas antes da pessoa" }
      - { name: name, type: text, required: true, min: 1, max: 40, constraints: "sem espaços nas pontas; único entre as caixinhas não arquivadas da pessoa, sem diferenciar maiúsculas de minúsculas (Q6)" }
      - { name: currentValueCents, type: integer, required: true, min: 0, max: 9999999999, default: 0, constraints: "nunca negativo; até R$ 99.999.999,99, o mesmo teto do patrimônio de U4" }
      - { name: archivedAt, type: timestamp, required: false, default: null, constraints: "preenchido ao arquivar, só com valor zero; vazio ao restaurar (Q5)" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Só a própria pessoa lê, cria, muda, arquiva e restaura (FR17.1)"
      - "Nunca é apagada pela pessoa, só arquivada (FR14.6); some só na exclusão de conta"
      - "Arquivada: não recebe aplicação, resgate nem atualização de valor, e o histórico dela fica só para leitura"
    relationships:
      - { to: Person, cardinality: "1 para 0..n", direction: "uma pessoa tem várias caixinhas" }
      - { to: SavingsMovement, cardinality: "1 para 0..n", direction: "uma caixinha tem as suas aplicações e resgates" }

  - name: SavingsMovement
    owner_component: Savings
    status: new
    description: Uma aplicação (dinheiro que sai do saldo do mês e entra na caixinha) ou um resgate (o contrário).
    attributes:
      - { name: movementId, type: identifier, required: true, unique: true }
      - { name: boxId, type: identifier, required: true, references: SavingsBox }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "sempre o dono da caixinha; guardado para isolar a linha sem depender da caixinha" }
      - { name: kind, type: enum, required: true, allowed: [invest, redeem] }
      - { name: amountCents, type: integer, required: true, min: 1, max: 9999999999 }
      - { name: occurredOn, type: date, required: true, constraints: "do primeiro dia do mês de início do saldo (FR2.2) até hoje; nunca no futuro (Q2)" }
      - { name: month, type: month, required: true, constraints: "derivado de occurredOn; é o mês cujo saldo o movimento muda" }
      - { name: idempotencyKey, type: text, required: true, constraints: "única por pessoa; repetir a mesma chave devolve o resultado da primeira vez e não grava de novo" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Só a própria pessoa lê, cria e apaga (FR17.1)"
      - "Não é editado: para corrigir, a pessoa apaga e lança de novo (Q3)"
      - "Apagar uma aplicação tira o valor da caixinha; apagar um resgate devolve o valor à caixinha; nos dois casos o saldo do mês do movimento e os seguintes são recalculados (FR7.5)"
    relationships:
      - { to: SavingsBox, cardinality: "n para 1", direction: "vários movimentos de uma caixinha" }
```

## Resumo

| Entidade | O que é | Quem lê e muda | Some quando |
|---|---|---|---|
| `SavingsBox` | Caixinha com nome e valor atual | Só a própria pessoa | A pessoa exclui a conta |
| `SavingsMovement` | Aplicação ou resgate, com data e mês | Só a própria pessoa | A pessoa apaga o movimento ou exclui a conta |

O que U6 **não** guarda:
- o histórico das atualizações de valor, porque o patrimônio total só aparece no mês atual (Q4);
- o patrimônio total, que é calculado na leitura (saldo final do mês atual mais o total das caixinhas).
