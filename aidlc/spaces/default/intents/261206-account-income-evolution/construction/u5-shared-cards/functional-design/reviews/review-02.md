## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08T23:05:10Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/rules.md > BR6.2 and functional-spec.md > F10 item 3 ("Parte parcial: a Divisão de [organizador] ainda espera") | A mensagem de parte parcial cita o nome do organizador. A fatura lida pelo dono inclui compras em organizadores de que ele não participa (caso "Viagem"). O contrato 13 diz `never_returns ... never which other organizers exist`, e BR4.3 proíbe devolver o organizador de qualquer compra somada. O texto e o `guestSharePartial` vazam a existência e o nome desse organizador. | Mostrar o nome só quando o organizador é visível a quem lê. Para os outros, texto genérico ("Parte parcial: uma Divisão ainda espera"). Registrar em BR6.2 e BR4.3 que `guestSharePartial` não carrega identificador de organizador. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/rules.md > BR6.1, BR6.2 e BR3.4 | A Divisão que vale para a cota é descrita de duas formas. BR3.4 e o contrato 2 dizem que a compra conta no mês da fatura (`ShareInputV2.month = invoiceMonth`). BR6.1 e BR6.2 dizem "Divisão do mês de cada compra" e "Divisão ... no mês da compra". Se for o mês da data, a cota da fatura diverge do que o organizador mostra e do que o saldo de U4 usa. Além disso, a pergunta aberta do contract-summary (compra no cartão num organizador de que a pessoa saiu antes do mês da fatura: que mês e qual cota, congelada ou não) está marcada como bloqueio de U5 e não foi respondida. Sem vínculo ativo, a pessoa fica sem `person_id` no vínculo (`app.end_membership`), então a cota dela não é achada sem regra explícita. | Dizer em BR6.1 e BR6.2 que a Divisão usada é a do `invoiceMonth`, alinhando com BR3.4. Resolver a pergunta aberta: como se calcula a cota de quem saiu do organizador antes do mês da fatura (Divisão congelada, `app.membership_exit`) e como o "de quem é" dessa compra é atribuído depois da saída. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/functional-spec.md > F10 item 3 e "Mudanças nos contratos" (contrato 6 e 13) | F10 diz que a tela mostra as compras visíveis "agrupadas por organizador, com 'de quem é' e as marcas de confirmação". Mas `InvoiceV1.visibleItems` e o retorno de `app.card_invoice` só têm `transactionId, occurredOn, description, categoryId, amountCents, installment`. Faltam organizador, `ownership`/de quem é e confirmação. A lista de mudanças nos contratos não acrescenta esses campos. O desenvolvedor não consegue montar R12 só com o contrato. | Acrescentar em `visibleItems`, no contrato 6 e no 13, os campos de organizador (identificador e nome, só para os visíveis), de quem é e situação de confirmação, e dizer que valem só para itens visíveis. | Resolved (reviewer) |
| R-04 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/entities.md > Expense (invariante "cardId, closingDayUsed e invoiceMonth existem juntos ou faltam juntos") e functional-spec.md > F13 item 4 | A invariante conflita com o esquema atual. `app.installment_purchase.closing_day_used` é `NOT NULL` e `card_id` é `ON DELETE SET NULL` (supabase/migrations/20261203025558_u4_ledger.sql), então hoje um cartão apagado deixa `closing_day_used` preenchido sem `card_id`. Em F13 ("as compras ficam sem cartão") nada diz se `invoiceMonth` é limpo. Se não for, o gasto continua com mês de fatura sem cartão. Se for, as compras passam a contar pela data. O saldo de quem mantém compras num cartão apagado muda de mês, sem regra de invalidação. Também falta dizer como as parcelas já lançadas, que hoje não têm `invoice_month`, são preenchidas na migração. Sem isso BR3.4 ("SE tem cartão ENTÃO invoiceMonth") não vale para os dados existentes. | Definir: (a) como as parcelas existentes recebem `invoice_month` na migração; (b) se `closing_day_used` passa a ser anulável e a invariante é aplicada por CHECK; (c) o efeito de apagar o cartão sobre os três campos e a invalidação do saldo (BR7.2) dos meses afetados. | Resolved (reviewer) |
| R-05 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/rules.md > BR6.4, BR4.4 e entities.md > InvoiceTransfer.guestPersonId | A fatura é por cartão e mês, mas `transferredCents` soma "os repasses da fatura" sem filtrar pela convidada. Um cartão pode ter vários compartilhamentos ao longo do tempo (A encerrado, depois B). Não está definido quem é "a convidada" da fatura de um mês passado, qual compartilhamento vale quando nenhum está ativo (o dono lê a fatura de um cartão com compartilhamento encerrado?) nem se os repasses de A entram no "falta repassar" de B, nem as compras de A na parte de B. Isso afeta dinheiro e o `guestShareCents`. | Dizer a quem pertence a parte em cada situação: sem compartilhamento ativo, `guestShareCents` e os repasses do dono. Com troca de convidada, somar só os repasses com `guestPersonId` igual à convidada ativa, e como a parte de B trata compras lançadas por A. Atualizar BR4.4 e BR6.4. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/entities.md > InvoicePayment.idempotencyKey e InvoiceTransfer.idempotencyKey | O atributo é `unique: true` e, na restrição, "único por pessoa que lança". As duas formulações dão índices diferentes (global ou por pessoa). Uma chave global permite que uma pessoa bloqueie ou colida com a de outra. | Escolher uma só: índice único em `(recordedByPersonId, idempotencyKey)`. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u5-shared-cards/functional-design/rules.md > BR6.2 (texto da tela) | A regra dá dois textos: com nomes quando `waitingOrganizers` não está vazio, e genérico quando está vazio. Se há uma Divisão em espera visível e outra oculta, o texto cita só a visível e esconde que há mais uma. | Dizer na regra e em F10 que, havendo organizador oculto em espera, a tela acrescenta "e outra Divisão" sem nome. Não bloqueia a implementação. | New |

> R-01 Reviewer note: BR6.2 e F10 usam o texto genérico "uma Divisão ainda espera" quando o organizador não é visível. BR4.3 e `waitingOrganizers` só trazem organizadores visíveis a quem lê.

> R-02 Reviewer note: BR6.1, BR6.2 e BR3.4 usam a Divisão do `invoiceMonth`. BR3.5 responde a pergunta aberta 2: depois da saída, a compra conta zero para quem saiu e entra na Divisão dos que ficaram.

> R-03 Reviewer note: BR4.6, `Invoice.visibleItems` e os contratos 6 e 13 em F10 trazem organizador, "de quem é" e confirmação, só para itens visíveis.

> R-04 Reviewer note: A migração das parcelas existentes está em `Expense`. `closing_day_used` é anulável em `app.transaction` e NOT NULL na compra parcelada. Há CHECK para os três campos. BR3.6 define o cartão apagado e que nenhum saldo é invalidado.

> R-05 Reviewer note: BR6.4 soma só os repasses da convidada do compartilhamento ativo. Os repasses de convidadas anteriores viram histórico. BR6.1 diz "qualquer que seja quem lançou".

> R-06 Reviewer note: `idempotencyKey` agora é único junto com `recordedByPersonId`.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability sensor | Not run | A leitura manual das regras, entidades e contratos não mostrou referência quebrada. O resultado do sensor não foi conferido. |

### Summary

Os seis achados anteriores foram resolvidos nos artefatos. Sobra um ajuste de texto menor, e um desenvolvedor consegue implementar o desenho sem orientação adicional.
