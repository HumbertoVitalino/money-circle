# Entidades — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U5;
- `inception/domain-design/components.md` (components): Cards, Ledger, Account e PersonalBalance, com ADR-013 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 2, 6, 10, 12 e 13;
- `inception/requirements-analysis/requirements.md` (requirements): FR7.3, FR8.6, FR8.8, FR10 a FR13, com as premissas do Pessoal da convidada, do fim automático do compartilhamento e da compra aguardando confirmação;
- respostas Q1 a Q5 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade do modelo de dados de U5. Valores em dinheiro são sempre centavos inteiros. Meses são `YYYY-MM` e datas são `YYYY-MM-DD`, no fuso America/Sao_Paulo.

U5 muda o dono do cartão, que passa do Account para o Cards (ADR-013), e acrescenta três coisas guardadas:
- o compartilhamento;
- o pagamento;
- o repasse.

A fatura não é guardada: ela é montada na leitura, a partir das compras do Ledger e dos registros do Cards (contrato 13).

```yaml
entities:
  - name: Card
    owner_component: Cards
    status: changed
    description: Um cartão de crédito da pessoa. Já existe (ADR-006); em U5 passa do Account para o Cards, ganha o compartilhamento e serve também para compras à vista.
    attributes:
      - { name: cardId, type: identifier, required: true, unique: true }
      - { name: ownerPersonId, type: identifier, required: true, references: Person, constraints: "quem criou o cartão; nunca muda; sem cascata: a reação a AccountDeleted apaga os cartões antes da pessoa" }
      - { name: name, type: text, required: true, min: 1, max: 40, constraints: "sem espaços nas pontas" }
      - { name: closingDay, type: integer, required: true, min: 1, max: 31, constraints: "num mês mais curto, vale o último dia do mês" }
      - { name: archivedAt, type: timestamp, required: false, default: null, constraints: "preenchido ao arquivar; vazio ao restaurar" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Nunca é apagado pela pessoa, só arquivado (FR10.2); some só na exclusão de conta do dono"
      - "Só o dono cria, renomeia, muda o fechamento, arquiva e restaura"
      - "O dono e a convidada de um compartilhamento ativo leem o cartão; mais ninguém"
    relationships:
      - { to: Person, cardinality: "1 para 0..n", direction: "uma pessoa é dona de vários cartões" }
      - { to: CardShare, cardinality: "1 para 0..n", direction: "um cartão tem o histórico dos seus compartilhamentos, com no máximo um convidado ou ativo por vez" }
      - { to: Expense, cardinality: "1 para 0..n", direction: "as compras lançadas no cartão, em qualquer organizador" }

  - name: CardShare
    owner_component: Cards
    status: new
    description: O convite e o compartilhamento de um cartão com uma pessoa que divide um organizador compartilhado ativo com o dono.
    attributes:
      - { name: cardShareId, type: identifier, required: true, unique: true }
      - { name: cardId, type: identifier, required: true, references: Card }
      - { name: guestPersonId, type: identifier, required: false, references: Person, constraints: "vazio só depois da exclusão de conta da convidada; nunca o dono do cartão" }
      - { name: status, type: enum, required: true, allowed: [invited, active, refused, cancelled, ended], default: invited }
      - { name: endReason, type: enum, required: false, allowed: [owner-stopped, guest-left, no-shared-organizer, account-deleted], constraints: "só com status ended" }
      - { name: invitedAt, type: timestamp, required: true }
      - { name: answeredAt, type: timestamp, required: false, constraints: "gravado ao aceitar, recusar ou cancelar" }
      - { name: endedAt, type: timestamp, required: false, constraints: "só com status ended" }
    constraints:
      - "No máximo um CardShare invited ou active por cartão; um convite novo nesse estado dá CONFLICT"
      - "invited vai para active (aceite), refused (recusa) ou cancelled (o dono cancela); active vai para ended; refused, cancelled e ended não mudam mais"
      - "Convite não vence"
      - "O dono e a convidada leem o próprio CardShare; ninguém mais"
    relationships:
      - { to: Card, cardinality: "n para 1", direction: "vários compartilhamentos ao longo do tempo para um cartão" }
      - { to: Person, cardinality: "n para 1", direction: "a convidada" }

  - name: InvoicePayment
    owner_component: Cards
    status: new
    description: Um pagamento da fatura ao banco, lançado à mão pelo dono do cartão. Nunca muda o saldo de ninguém (FR13.3).
    attributes:
      - { name: paymentId, type: identifier, required: true, unique: true }
      - { name: cardId, type: identifier, required: true, references: Card }
      - { name: invoiceMonth, type: month, required: true }
      - { name: amountCents, type: integer, required: true, min: 1, max: 9999999999 }
      - { name: paidOn, type: date, required: true, constraints: "não pode ser no futuro" }
      - { name: recordedByPersonId, type: identifier, required: true, references: Person, constraints: "sempre o dono do cartão (Q2)" }
      - { name: idempotencyKey, type: identifier, required: true, constraints: "único junto com recordedByPersonId (índice único em recordedByPersonId + idempotencyKey); repetir o envio não grava duas vezes" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Só o dono lança e apaga; não há edição: corrigir é apagar e lançar de novo (Q2, Q3)"
      - "O dono e a convidada de um compartilhamento ativo leem os pagamentos da fatura"
      - "Um pagamento maior que o que falta é aceito, com aviso (R12)"
    relationships:
      - { to: Card, cardinality: "n para 1", direction: "vários pagamentos por fatura de um cartão" }

  - name: InvoiceTransfer
    owner_component: Cards
    status: new
    description: Um repasse da convidada ao dono pela parte dela na fatura, lançado à mão por qualquer um dos dois. Nunca muda o saldo de ninguém (FR13.4).
    attributes:
      - { name: transferId, type: identifier, required: true, unique: true }
      - { name: cardId, type: identifier, required: true, references: Card }
      - { name: invoiceMonth, type: month, required: true }
      - { name: guestPersonId, type: identifier, required: false, references: Person, constraints: "a convidada do compartilhamento em que o repasse foi lançado; vazio depois da exclusão de conta dela" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 9999999999 }
      - { name: transferredOn, type: date, required: true, constraints: "não pode ser no futuro" }
      - { name: recordedByPersonId, type: identifier, required: false, references: Person, constraints: "o dono ou a convidada; vazio depois da exclusão de conta de quem lançou" }
      - { name: idempotencyKey, type: identifier, required: true, constraints: "único junto com recordedByPersonId (índice único em recordedByPersonId + idempotencyKey)" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Só com um compartilhamento ativo no cartão; guestPersonId é sempre a convidada desse compartilhamento"
      - "A fatura soma só os repasses da convidada do compartilhamento ativo (BR6.4); os de convidadas anteriores ficam como histórico, visíveis só ao dono"
      - "Quem lançou pode apagar o próprio repasse; não há edição (Q3)"
      - "Um repasse maior que o que falta é aceito, com aviso (Q5)"
      - "O dono e a convidada do compartilhamento ativo leem os repasses"
    relationships:
      - { to: Card, cardinality: "n para 1", direction: "vários repasses por fatura de um cartão" }

  - name: Expense
    owner_component: Ledger
    status: changed
    description: O gasto que já existe (transação, série e compra parcelada) ganha o cartão e o mês da fatura também nas compras à vista. As compras parceladas já tinham o cartão.
    attributes:
      - { name: cardId, type: identifier, required: false, references: Card, constraints: "só quem pode usar o cartão no momento grava (dono, ou convidada de compartilhamento ativo); o cartão não pode estar arquivado; vira vazio quando o cartão é apagado na exclusão de conta do dono (ON DELETE SET NULL, como hoje nas compras parceladas)" }
      - { name: closingDayUsed, type: integer, required: false, min: 1, max: 31, constraints: "o dia de fechamento do cartão no momento do lançamento; obrigatório com cardId; em app.transaction é anulável; em app.installment_purchase continua NOT NULL, porque a compra parcelada sempre nasce com cartão" }
      - { name: invoiceMonth, type: month, required: false, constraints: "obrigatório com closingDayUsed; calculado da data e de closingDayUsed (BR3.3); nas parcelas, um mês por parcela" }
    constraints:
      - "closingDayUsed e invoiceMonth existem juntos ou faltam juntos (CHECK em app.transaction)"
      - "cardId preenchido exige closingDayUsed e invoiceMonth (CHECK); cardId vazio com os dois preenchidos só acontece quando o cartão foi apagado, e a compra continua contando no invoiceMonth (BR3.5)"
      - "Tirar o cartão de uma compra pela edição limpa os três campos, e ela volta a contar pela data (F9)"
      - "Migração: as parcelas já lançadas (linhas de app.transaction com installment_purchase_id cuja compra tem card_id) recebem card_id e closing_day_used da compra e invoice_month = o mês de occurred_on, porque o cronograma de hoje já põe cada parcela num dia do mês da fatura (installmentSchedule); nenhum saldo muda de mês"
      - "Séries recorrentes não usam cartão, como hoje"
      - "Mudar o dia de fechamento do cartão não muda o invoiceMonth das compras já lançadas"
    relationships:
      - { to: Card, cardinality: "n para 0..1", direction: "uma compra pode ser num cartão" }

  - name: Invoice
    owner_component: Cards
    status: new
    description: A fatura de um cartão num mês. Não é guardada; é montada na leitura pela função restrita do contrato 13.
    attributes:
      - { name: cardId, type: identifier, required: true, references: Card }
      - { name: invoiceMonth, type: month, required: true }
      - { name: totalCents, type: integer, required: true, constraints: "soma de todas as compras do cartão com esse invoiceMonth, em todos os organizadores, inclusive as aguardando confirmação e as recusadas ainda não apagadas" }
      - { name: visibleItems, type: list, required: true, constraints: "as compras que a pessoa vê em detalhe (BR4.2), cada uma com data, descrição, categoria, valor, parcela, organizador (identificador, nome e tipo), \"de quem é\" com o nome da pessoa nomeada e a situação da confirmação (BR4.6)" }
      - { name: notVisibleSumCents, type: integer, required: true, constraints: "uma soma só, de tudo que a pessoa não vê em detalhe" }
      - { name: guestShareCents, type: integer, required: true, constraints: "a parte da convidada do compartilhamento ativo (BR6.1), com as compras que ela lançou em organizadores de que o dono não é membro ativo contadas inteiras (revisto em 2026-12-09); zero quando não há compartilhamento ativo" }
      - { name: guestSharePartial, type: boolean, required: true, constraints: "verdadeiro quando alguma Divisão usada na parte ainda espera (BR6.2)" }
      - { name: waitingOrganizers, type: list, required: true, constraints: "identificador e nome dos organizadores com Divisão em espera, só entre os visíveis a quem lê; nunca um organizador de que quem lê não é membro ativo (BR6.2)" }
      - { name: paidCents, type: integer, required: true }
      - { name: transferredCents, type: integer, required: true }
      - { name: status, type: enum, required: true, allowed: [open, partially-paid, paid] }
    constraints:
      - "totalCents = soma de visibleItems + notVisibleSumCents"
      - "O dono lê sempre, com ou sem compartilhamento ativo; a convidada lê só enquanto o compartilhamento dela está ativo (BR4.4)"
    relationships:
      - { to: Card, cardinality: "n para 1", direction: "uma fatura por cartão e mês" }
      - { to: InvoicePayment, cardinality: "1 para 0..n", direction: "os pagamentos daquele cartão e mês" }
      - { to: InvoiceTransfer, cardinality: "1 para 0..n", direction: "os repasses daquele cartão e mês" }
```

## Resumo

| Entidade | Componente | Situação | O que guarda |
|---|---|---|---|
| Card | Cards | muda de dono | nome, fechamento, arquivado; agora também em compras à vista |
| CardShare | Cards | nova | convite e compartilhamento, com o motivo do fim |
| InvoicePayment | Cards | nova | pagamento ao banco, lançado pelo dono |
| InvoiceTransfer | Cards | nova | repasse da convidada ao dono, lançado por qualquer um dos dois |
| Expense | Ledger | muda | cartão, dia de fechamento usado e mês da fatura, também nas compras à vista |
| Invoice | Cards | calculada | total, compras visíveis, soma do resto, parte da convidada, pago, repassado e situação |
