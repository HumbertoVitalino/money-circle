# Entidades — U2 (renda pessoal: ajuste do mês e entrada avulsa) 

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U2;
- `inception/domain-design/components.md` (components): PersonalIncome e IncomeSplit, com ADR-016;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 11 e 15;
- `inception/requirements-analysis/requirements.md` (requirements): FR1.3, FR1.6, FR5.5, FR5.6, FR7.6 e FR17;
- o modelo de U1 (`construction/u1-thin-slice/functional-design/entities.md`): `IncomeSource` e `IncomeSourceAmount`;
- respostas Q1 a Q4 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade do modelo de dados de U2. Valores em dinheiro são sempre centavos inteiros. Meses são `YYYY-MM` e datas são `YYYY-MM-DD`, no fuso America/Sao_Paulo.

```yaml
entities:
  - name: IncomeSourceAdjustment
    owner_component: PersonalIncome
    status: new
    description: O valor de uma fonte num único mês, no lugar do valor padrão daquele mês. Não mexe nos outros meses.
    attributes:
      - { name: sourceId, type: identifier, required: true, references: IncomeSource, constraints: "fonte da própria pessoa; apagar a fonte apaga os ajustes dela em cascata (regra 1.7 de U1)" }
      - { name: month, type: month, required: true, constraints: "um mês em que a fonte vale, de startMonth até o menor entre endMonth e o mês atual (Q2)" }
      - { name: amountCents, type: integer, required: true, min: 0, max: 999999999, constraints: "zero é um ajuste válido (FR1.3)" }
      - { name: updatedAt, type: timestamp, required: true, constraints: "gravado pelo servidor" }
    constraints:
      - "Um ajuste por fonte e mês (sourceId, month únicos); ajustar de novo substitui"
      - "Um ajuste fora dos meses em que a fonte vale não conta, mesmo que exista (fonte encerrada depois de ajustada)"
    relationships:
      - { to: IncomeSource, cardinality: "N para 1", direction: "o ajuste é de uma fonte" }

  - name: OneOffIncome
    owner_component: PersonalIncome
    status: new
    description: Uma entrada de dinheiro que não se repete, como um reembolso ou um freela. Soma só no saldo do mês da data dela, nunca na Divisão.
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "sempre a pessoa que lançou; sem cascata: a função do contrato 15 apaga as entradas antes da pessoa" }
      - { name: receivedOn, type: date, required: true, constraints: "de 2000-01-01 até hoje (Q3)" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
      - { name: description, type: text, required: true, min: 1, max: 140, constraints: "sem espaços nas pontas" }
      - { name: idempotencyKey, type: text, required: true, constraints: "gerada pela tela a cada abertura do formulário; única por pessoa" }
      - { name: createdAt, type: timestamp, required: true, constraints: "gravado pelo servidor" }
    constraints:
      - "(personId, idempotencyKey) únicos: o mesmo envio repetido grava uma vez só"
      - "Sem edição: corrigir é excluir e lançar de novo (Q3)"
    relationships:
      - { to: Person, cardinality: "N para 1", direction: "a entrada é da pessoa" }

  - name: IncomeSource
    owner_component: PersonalIncome
    status: changed
    description: A fonte de rendimento de U1.
    changes:
      - "Passa a ter ajustes por mês (IncomeSourceAdjustment)"
      - "O valor de um mês passa a ser o ajuste daquele mês, quando existe, e o valor padrão quando não existe"

  - name: SplitSnapshot
    owner_component: IncomeSplit
    status: unchanged
    description: A Divisão congelada de um mês. O congelamento passa a ler os ajustes, mas o que ele guarda não muda (proporções e cotas, nunca renda).
```

## Resumo

- **PersonalIncome** ganha duas entidades:
  - `IncomeSourceAdjustment`: o valor de uma fonte num único mês, inclusive zero. Desfazer o ajuste é apagar a linha, e o mês volta ao valor padrão;
  - `OneOffIncome`: a entrada avulsa, com data, valor e descrição. Ela conta só no saldo, que chega em U4.
- **A renda do mês na Divisão** passa a ser, por fonte vigente, o ajuste ou o valor padrão. A entrada avulsa nunca entra.
- **IncomeSplit** não ganha tabela. O congelamento passa a ler os ajustes e continua guardando só proporções e cotas.
