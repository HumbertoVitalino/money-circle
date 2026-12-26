# Entidades — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U1;
- `inception/domain-design/components.md` (components): PersonalIncome e IncomeSplit, com ADR-016;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 11 e 16;
- `inception/requirements-analysis/requirements.md` (requirements): FR1, FR4, FR5 e FR17;
- respostas Q1 a Q4 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade do modelo de dados de U1. Ele traz as entidades novas, as que mudam e as que deixam de existir. Valores em dinheiro são sempre centavos inteiros. Meses são `YYYY-MM` no fuso America/Sao_Paulo.

```yaml
entities:
  - name: IncomeSource
    owner_component: PersonalIncome
    status: new
    description: Uma fonte de rendimento da pessoa, como um salário ou uma das partes dele. Vale todo mês, do mês de início até o mês de fim.
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "sempre a pessoa que criou; nunca muda; a referência não apaga em cascata: a reação a AccountDeleted apaga as fontes antes da pessoa (BR5.4), e uma fonte que sobrar faz a exclusão falhar e ser desfeita (BR5.5)" }
      - { name: name, type: text, required: true, min: 1, max: 60, constraints: "sem espaços nas pontas; não precisa ser único" }
      - { name: startMonth, type: month, required: true, default: "mês atual", constraints: "de 2000-01 até o mês atual (Q1)" }
      - { name: endMonth, type: month, required: false, constraints: "último mês em que a fonte conta; vazio = aberta; quando existe, é maior ou igual a startMonth" }
      - { name: createdAt, type: timestamp, required: true, constraints: "gravado pelo servidor" }
    constraints:
      - "Até 20 fontes abertas por pessoa; aberta = endMonth vazio ou endMonth maior ou igual ao mês atual (BR1.4)"
    relationships:
      - { to: IncomeSourceAmount, cardinality: "1 para 1..N", direction: "a fonte tem os valores" }
      - { to: Person, cardinality: "N para 1", direction: "a fonte é da pessoa" }

  - name: IncomeSourceAmount
    owner_component: PersonalIncome
    status: new
    description: O valor padrão de uma fonte a partir de um mês. O valor de um mês é o da linha com o maior mês de início que não passa daquele mês.
    attributes:
      - { name: sourceId, type: identifier, required: true, references: IncomeSource }
      - { name: fromMonth, type: month, required: true, constraints: "a primeira linha tem fromMonth = startMonth da fonte; as seguintes, o mês em que o valor mudou" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
    constraints:
      - "Uma linha por fonte e mês (sourceId, fromMonth únicos)"
      - "Nenhuma linha com fromMonth antes do startMonth da fonte"
      - "Uma linha com fromMonth depois do endMonth pode existir e não conta (BR1.5)"
    relationships:
      - { to: IncomeSource, cardinality: "N para 1", direction: "o valor é de uma fonte" }

  - name: IncomeSharingSettings
    owner_component: IncomeSplit
    status: changed
    description: O consentimento de um membro para usar a renda do perfil na Divisão de um organizador compartilhado, e quem vê o valor. A linha existe só com o consentimento.
    attributes:
      - { name: membershipId, type: identifier, required: true, unique: true, references: Membership }
      - { name: organizerId, type: identifier, required: true, references: Organizer, constraints: "o mesmo organizador do vínculo" }
      - { name: visibility, type: enum, required: true, allowed: [proportion, amount], default: proportion }
      - { name: consentAcceptedAt, type: timestamp, required: true, constraints: "gravado pelo servidor; desempata os centavos que sobram (Q3, BR2.4), com membershipId como último desempate" }
    changes:
      - "O consentimento passa a ser dado por uma ação própria na aba Divisão, e não junto com a primeira renda do mês"
      - "A migração apaga todas as linhas existentes (Q4)"
    relationships:
      - { to: Membership, cardinality: "0..1 para 1", direction: "o consentimento é de um vínculo ativo" }

  - name: SplitSnapshot
    owner_component: IncomeSplit
    status: unchanged
    description: A Divisão de um mês fechado, congelada quando um membro sai, é removido, exclui a conta ou retira o consentimento. Guarda proporções e cotas, nunca renda.

  - name: SplitSnapshotShare
    owner_component: IncomeSplit
    status: unchanged
    description: A proporção e a cota de um membro num mês congelado.

  - name: MonthlyIncome
    owner_component: IncomeSplit
    status: removed
    description: A renda de um membro num mês de um organizador. Deixa de existir; a migração apaga as linhas e a tabela (FR4.2).

  - name: Transaction
    owner_component: Ledger
    status: changed
    description: Um lançamento num organizador.
    changes:
      - "kind passa a aceitar só expense (gasto); o banco recusa entrada (BR4.1)"
      - "A migração apaga os lançamentos de entrada (BR4.3)"

  - name: RecurringSeries
    owner_component: Ledger
    status: changed
    description: Uma série de lançamentos que se repete todo mês.
    changes:
      - "kind passa a aceitar só expense; a migração apaga as séries de entrada e as ocorrências delas"

  - name: Category
    owner_component: Categories
    status: changed
    description: Uma categoria de lançamento de um organizador.
    changes:
      - "kind passa a aceitar só expense; a migração apaga as categorias de entrada, e os organizadores novos não as recebem mais"

  - name: MembershipEndMark
    owner_component: Organizers
    status: new
    description: A pessoa de um vínculo encerrado, guardada só durante a transação que o encerrou (contrato 16). Nunca é tabela, nunca é devolvida e nunca vai para log.
    attributes:
      - { name: membershipId, type: identifier, required: true, constraints: "uma marca por vínculo encerrado na transação" }
      - { name: personId, type: identifier, required: true }
    constraints:
      - "Existe só até o fim da transação; uma transação nova não a enxerga"
      - "Só o congelamento lê, e só a marca do vínculo que está congelando"
```

## Resumo

- **PersonalIncome** guarda a renda da pessoa em duas entidades novas:
  - `IncomeSource`: o nome, o início e o fim de cada fonte;
  - `IncomeSourceAmount`: o histórico do valor padrão. Por ele, mudar o valor a partir de março não mexe em dezembro, janeiro e fevereiro.
- **IncomeSplit** deixa de guardar renda. `MonthlyIncome` sai, e a Divisão lê as fontes do perfil dentro do banco. `IncomeSharingSettings` continua sendo o consentimento por organizador e a escolha de visibilidade, agora com o horário do consentimento usado para desempatar os centavos.
- **Ledger e Categories** passam a aceitar só gastos.
- **Organizers** ganha a marca da transação que diz ao congelamento quem saiu.
