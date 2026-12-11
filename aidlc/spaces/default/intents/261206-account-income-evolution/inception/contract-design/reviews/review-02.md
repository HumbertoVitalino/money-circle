## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T14:03:42Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 11. Renda na Divisão, `app.freeze_split_on_exit` | O contrato descreve `freeze_split_on_exit(p_membership_id uuid) returns void`, chamável só pelo assinante de `MembershipEnded`. A função atual (`supabase/migrations/20261203200900_u6_income_split_security.sql`, linha 581) tem `(p_membership_id uuid, p_reason text) returns integer` e aceita `consent-withdrawn`, chamado pela própria pessoa (linhas 610-614 e 733) para retirar o consentimento. O contrato apaga esse caminho e o parâmetro `reason` sem tratar isso como mudança que quebra (Q2), e deixa a retirada de consentimento sem dono. | Declarar a assinatura real (com `p_reason` e o retorno inteiro) e manter o caminho `consent-withdrawn` com quem pode chamá-lo. Se a intenção é removê-lo, registrar como mudança que quebra, com a unidade que troca o adaptador e o teste de integração. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 10. Eventos (`MembershipEnded.personId`) e 11 (`freeze_split_on_exit`); Perguntas em aberto, última linha | O congelamento (U1) precisa achar as fontes de renda da pessoa que saiu, mas `end_membership` zera a pessoa do vínculo (como a própria pergunta em aberto admite) e a função só recebe `p_membership_id`. O `personId` só chega em U5 e é aceito só para Cards. Em U1 o congelamento não consegue ler a renda de quem saiu, o que quebra a regra do ADR-018. A pergunta em aberto marca o bloqueio como U5, mas ele é de U1. | Resolver em U1: ou `personId` entra em `MembershipEnded` e na assinatura da função já em U1, ou o vínculo guarda a pessoa até o congelamento acontecer. Trocar o "Blocks" da pergunta para U1 (e U5 para o uso do Cards). | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/units-generation/unit-of-work-dependency.md > Pontos de integração, linhas U4 -> U3 e U5 -> U3 | A tabela cita `LedgerPortV1` e que o Ledger chama `CardsPortV1`, mas o contrato nomeia `LedgerPortV2` (a V1 sai em U1). Quem lê só a dependência implementa contra uma versão que será apagada. | Trocar `LedgerPortV1` por `LedgerPortV2` nesse documento. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 13. `app.card_invoice` | `visibleItems` traz só compras em organizadores de que quem chama é membro mais o Pessoal dela, e `otherPersonalSumCents` cobre só o Pessoal da outra pessoa. Compras da outra pessoa em organizador compartilhado do qual quem chama não é membro não aparecem em nenhum dos dois campos, e `totalCents` pode não fechar com a soma do que se vê. | Dizer em que campo essa parcela entra (por exemplo, somada em `otherPersonalSumCents` renomeado, ou um campo próprio), ou declarar que o total não fecha com os itens. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 11. `never_returns` e Perguntas em aberto (U1) | `incomeCents` aparece só para visibilidade `amount`, mas a pergunta sobre mostrar só o total ou também o número de fontes está em aberto. A lista de "nunca devolve" cita nome de fonte e ajuste, mas não a contagem de fontes. | Fechar a proposta (só o total) e acrescentar "número de fontes" ao `never_returns`, com o teste de integração correspondente. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 16. Pessoa do vínculo encerrado, `lifetime` e `readers` | A marca é local da transação e fica "keyed by the membership", mas não está dito o que acontece quando `end_membership` roda para vários vínculos na mesma transação (exclusão de conta) nem que a marca de um vínculo não pode ser lida para outro. O teste descrito cobre só a transação nova e a remoção pela dona. | Dizer que a chave inclui o id do vínculo (uma marca por vínculo) e acrescentar ao teste de integração a exclusão de conta com dois vínculos encerrados na mesma transação. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 16, `change_u1` | O contrato 16 muda uma função do U3 de Organizers (`app.end_membership`, migração `20261129205800_u3_organizers_security.sql`, linha 249) mas pede só o teste de integração do congelamento; o `Mudança que quebra?` do contrato 11 não menciona o dublê em memória (`src/testing/in-memory.ts`), que a equipe exige atualizar em toda mudança de função SQL. | Registrar no contrato 16 que o dublê em memória de `end_membership` e do congelamento passa a reproduzir a marca, e que o teste de equivalência cobre isso. | New |

> R-01 Reviewer note: O contrato 11 agora declara `app.freeze_split_on_exit(p_membership_id uuid, p_reason text) returns integer`, com os quatro motivos e os dois caminhos de chamada, inclusive `consent-withdrawn` por `app.withdraw_income_consent`.

> R-02 Reviewer note: O novo contrato 16 faz `app.end_membership` deixar, antes de limpar `person_id`, uma marca local da transação com a pessoa, lida só pelo congelamento, já em U1. O `personId` do evento fica em U5, só para o Cards.

> R-03 Reviewer note: `unit-of-work-dependency.md` (linha U4 para U3) agora cita `LedgerPortV2`.

> R-04 Reviewer note: A fatura passa a ter `notVisibleSumCents` e o invariante `totalCents = sum(visibleItems) + notVisibleSumCents`, nos contratos TypeScript e do banco.

> R-05 Reviewer note: `never_returns` de `month_split` agora inclui o número de fontes e diz que `incomeCents` é só o total do mês.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Verificação manual de referências (índice 1-16, `LedgerPortV2`, assinatura de `freeze_split_on_exit`, `end_membership` na migração U3) | Coerente | O índice lista o contrato 16, a assinatura bate com a função atual e a `LedgerPortV2` aparece de forma uniforme nos dois documentos. Nenhuma ferramenta de validação automática foi executada nesta passagem. |

### Summary

As cinco questões anteriores foram tratadas de forma coerente nos dois documentos. Restam apenas duas lacunas menores no contrato 16 (várias marcas por transação e o dublê em memória), sem impedir quem for implementar.
