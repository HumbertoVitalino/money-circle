# Entidades — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U4;
- `inception/domain-design/components.md` (components): PersonalBalance, MonthlyOverview, Account e IncomeSplit, com ADR-012 e ADR-016;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 3, 4, 5, 10 e 15;
- `inception/requirements-analysis/requirements.md` (requirements): FR2, FR3, FR7, FR8, FR9 e FR17, com as premissas do patrimônio não negativo, da Divisão em espera e do organizador com um só membro;
- respostas Q1 a Q5 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade do modelo de dados de U4. Valores em dinheiro são sempre centavos inteiros. Meses são `YYYY-MM` e datas são `YYYY-MM-DD`, no fuso America/Sao_Paulo. U4 guarda só duas coisas novas: o patrimônio informado e a marca "Fazer depois". Todo o resto é calculado na leitura, a partir das portas dos outros componentes (ADR-012).

```yaml
entities:
  - name: StartingWealth
    owner_component: PersonalBalance
    status: new
    description: O patrimônio que a pessoa informou e o mês em que o saldo dela começa. Uma linha por pessoa.
    attributes:
      - { name: personId, type: identifier, required: true, unique: true, references: Person, constraints: "sempre a própria pessoa; sem cascata: a função do contrato 15 apaga a linha antes da pessoa" }
      - { name: amountCents, type: integer, required: true, min: 0, max: 9999999999, constraints: "zero é válido; negativo nunca (FR2.1, premissa); até R$ 99.999.999,99" }
      - { name: startMonth, type: month, required: true, constraints: "o mês atual no momento em que o patrimônio é informado pela primeira vez; nunca muda depois (FR2.2, R3)" }
      - { name: createdAt, type: timestamp, required: true, constraints: "gravado pelo servidor na primeira vez" }
      - { name: updatedAt, type: timestamp, required: true, constraints: "gravado pelo servidor a cada mudança do valor" }
    constraints:
      - "Uma linha por pessoa (personId único); informar de novo muda amountCents e updatedAt, nunca startMonth"
      - "Só a própria pessoa lê, cria e muda a linha (FR17.1); ninguém apaga, a não ser a exclusão de conta (contrato 15)"
    relationships:
      - { to: Person, cardinality: "1 para 0..1", direction: "a pessoa tem no máximo um patrimônio informado" }

  - name: UserProfile
    owner_component: Account
    status: changed
    description: O perfil que já existe ganha a marca de que a pessoa escolheu "Fazer depois" nas boas-vindas.
    attributes:
      - { name: welcomeDeferredAt, type: timestamp, required: false, default: null, constraints: "gravado pelo servidor quando a pessoa toca \"Fazer depois\"; nunca volta a vazio" }
    constraints:
      - "Só a própria pessoa grava a marca, pelo mesmo caminho em que já muda o próprio perfil"
      - "A marca sai com o perfil na exclusão de conta, como o resto do perfil"
    relationships: []

  - name: MonthBalance
    owner_component: PersonalBalance
    status: derived
    description: O saldo de um mês da pessoa, calculado na leitura desde o mês de início. Nunca é guardado em U4.
    attributes:
      - { name: month, type: month, required: true, constraints: "do startMonth ao mês atual" }
      - { name: openingCents, type: integer, required: true, constraints: "o patrimônio no startMonth; depois, o closingCents do mês anterior; pode ser negativo" }
      - { name: incomeCents, type: integer, required: true, min: 0, constraints: "fontes do mês com os ajustes mais as entradas avulsas do mês (FR7.2; contrato 1, totalIncomeCents)" }
      - { name: myExpensesCents, type: integer, required: true, min: 0, constraints: "a minha parte nas saídas do mês, em todos os organizadores (BR3)" }
      - { name: investedCents, type: integer, required: true, min: 0, default: 0, constraints: "zero até U6" }
      - { name: redeemedCents, type: integer, required: true, min: 0, default: 0, constraints: "zero até U6" }
      - { name: closingCents, type: integer, required: true, constraints: "openingCents + incomeCents − myExpensesCents − investedCents + redeemedCents; pode ser negativo (FR7.1, FR7.4)" }
      - { name: partial, type: list, required: true, constraints: "vazia quando o mês está completo; cada item é (organizerId, month, reason), com reason split-waiting, left-unsettled ou earlier-month-partial (BR3.3, BR4.3, Q1)" }
    constraints:
      - "Todo valor é inteiro seguro; uma soma fora do inteiro seguro é recusada, nunca arredondada (NFR3)"
    relationships:
      - { to: StartingWealth, cardinality: "N para 1", direction: "todos os meses partem do mesmo patrimônio" }

  - name: MyShareLine
    owner_component: PersonalBalance
    status: derived
    description: A minha parte de um organizador num mês, separada por categoria, já com a cota da Divisão distribuída. Base do topo, de "Gastos por organizador", de "Gastos por categoria" e do topo do organizador.
    attributes:
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: month, type: month, required: true }
      - { name: categoryId, type: identifier, required: false, references: Category, constraints: "vazio na linha da cota congelada sem gasto Dividido que a receba (BR3.7) e na linha única de um organizador deixado (BR5.3)" }
      - { name: myShareCents, type: integer, required: true, min: 0 }
    constraints:
      - "A soma das linhas de um organizador e mês é a minha parte daquele organizador e mês, ao centavo (BR3.6)"
      - "O nome da categoria vem da porta do Categories; a junção por nome (BR5.3) é feita no domínio do PersonalBalance sobre estas linhas"
    relationships:
      - { to: Organizer, cardinality: "N para 1", direction: "cada linha é de um organizador" }
      - { to: Category, cardinality: "N para 0..1", direction: "cada linha é de uma categoria do organizador" }

  - name: MonthExpenseLine
    owner_component: PersonalBalance
    status: derived
    description: Uma linha da lista do mês do painel e de R6. É um gasto de um organizador em que a pessoa é membro, com o organizador, a categoria, a marca de quem é e o valor que conta para ela; ou uma linha de resumo de um organizador de que ela saiu (BR5.4).
    attributes:
      - { name: transactionId, type: identifier, required: false, references: Transaction, constraints: "vazio só na linha de resumo de um organizador deixado" }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: categoryId, type: identifier, required: false, references: Category, constraints: "vazio só na linha de resumo de um organizador deixado" }
      - { name: occurredOn, type: date, required: false, constraints: "vazio só na linha de resumo" }
      - { name: description, type: text, required: false }
      - { name: amountCents, type: integer, required: false, min: 1, constraints: "o valor inteiro do gasto; vazio na linha de resumo" }
      - { name: myValueCents, type: integer, required: true, min: 0, constraints: "o que conta para a pessoa: 100%, a parte distribuída da cota, ou zero (BR5.4)" }
      - { name: mark, type: enum, required: true, allowed_values: [personal, split, mine, someone-else, pending-mine, pending-other, refused-mine, refused-other, split-waiting, left-organizer], constraints: "o texto que a linha mostra (BR5.4)" }
    constraints:
      - "As linhas de um mês somam, em myValueCents, a minha parte nas saídas do topo (BR5.4)"
    relationships:
      - { to: Transaction, cardinality: "0..1 para 1", direction: "cada linha de gasto é um gasto; a linha de resumo não é" }

  - name: PendingItem
    owner_component: WebApp
    status: derived
    description: Um item da tela de Pendências, composto no WebApp a partir do Ledger e do IncomeSplit (ADR-012).
    attributes:
      - { name: kind, type: enum, required: true, allowed_values: [to-confirm, refused, split-waiting], constraints: "card-invite chega em U5" }
      - { name: organizerId, type: identifier, required: true, references: Organizer }
      - { name: months, type: list, required: false, constraints: "só em split-waiting: os meses em que a Divisão espera algo da pessoa" }
      - { name: missing, type: enum, required: false, allowed_values: [no-income, no-consent], constraints: "só em split-waiting" }
    constraints:
      - "Só entra o que depende da própria pessoa (FR8.6, Q4)"
    relationships: []
```

## Resumo

| Entidade | Componente | Situação | O que é |
|---|---|---|---|
| `StartingWealth` | PersonalBalance | nova | Patrimônio informado e mês de início do saldo, uma linha por pessoa |
| `UserProfile` | Account | muda | Ganha `welcomeDeferredAt`, a marca de "Fazer depois" |
| `MonthBalance` | PersonalBalance | calculada | Saldo de um mês: anterior, entradas, minha parte, aplicações, resgates, final e "parcial" |
| `MyShareLine` | PersonalBalance | calculada | Minha parte de um organizador num mês, por categoria |
| `MonthExpenseLine` | PersonalBalance | calculada | Gasto da lista do mês com o valor que conta para mim |
| `PendingItem` | WebApp | calculada | Item da tela de Pendências |

U4 não cria tabela além de `StartingWealth` e não muda as tabelas do Ledger, do IncomeSplit nem do PersonalIncome. As leituras que cruzam organizadores, inclusive os meses de um organizador de que a pessoa saiu (Q5), passam por funções restritas do banco, definidas no desenho não funcional.
