## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T13:57:57Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 11. Renda na Divisão, `app.freeze_split_on_exit` | O contrato descreve `freeze_split_on_exit(p_membership_id uuid) returns void`, chamável só pelo assinante de `MembershipEnded`. A função atual (`supabase/migrations/20261203200900_u6_income_split_security.sql`, linha 581) tem `(p_membership_id uuid, p_reason text) returns integer` e aceita `consent-withdrawn`, chamado pela própria pessoa (linhas 610-614 e 733) para retirar o consentimento. O contrato apaga esse caminho e o parâmetro `reason` sem tratar isso como mudança que quebra (Q2), e deixa a retirada de consentimento sem dono. | Declarar a assinatura real (com `p_reason` e o retorno inteiro) e manter o caminho `consent-withdrawn` com quem pode chamá-lo. Se a intenção é removê-lo, registrar como mudança que quebra, com a unidade que troca o adaptador e o teste de integração. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 10. Eventos (`MembershipEnded.personId`) e 11 (`freeze_split_on_exit`); Perguntas em aberto, última linha | O congelamento (U1) precisa achar as fontes de renda da pessoa que saiu, mas `end_membership` zera a pessoa do vínculo (como a própria pergunta em aberto admite) e a função só recebe `p_membership_id`. O `personId` só chega em U5 e é aceito só para Cards. Em U1 o congelamento não consegue ler a renda de quem saiu, o que quebra a regra do ADR-018. A pergunta em aberto marca o bloqueio como U5, mas ele é de U1. | Resolver em U1: ou `personId` entra em `MembershipEnded` e na assinatura da função já em U1, ou o vínculo guarda a pessoa até o congelamento acontecer. Trocar o "Blocks" da pergunta para U1 (e U5 para o uso do Cards). | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/units-generation/unit-of-work-dependency.md > Pontos de integração, linhas U4 -> U3 e U5 -> U3 | A tabela cita `LedgerPortV1` e que o Ledger chama `CardsPortV1`, mas o contrato nomeia `LedgerPortV2` (a V1 sai em U1). Quem lê só a dependência implementa contra uma versão que será apagada. | Trocar `LedgerPortV1` por `LedgerPortV2` nesse documento. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 13. `app.card_invoice` | `visibleItems` traz só compras em organizadores de que quem chama é membro mais o Pessoal dela, e `otherPersonalSumCents` cobre só o Pessoal da outra pessoa. Compras da outra pessoa em organizador compartilhado do qual quem chama não é membro não aparecem em nenhum dos dois campos, e `totalCents` pode não fechar com a soma do que se vê. | Dizer em que campo essa parcela entra (por exemplo, somada em `otherPersonalSumCents` renomeado, ou um campo próprio), ou declarar que o total não fecha com os itens. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > 11. `never_returns` e Perguntas em aberto (U1) | `incomeCents` aparece só para visibilidade `amount`, mas a pergunta sobre mostrar só o total ou também o número de fontes está em aberto. A lista de "nunca devolve" cita nome de fonte e ajuste, mas não a contagem de fontes. | Fechar a proposta (só o total) e acrescentar "número de fontes" ao `never_returns`, com o teste de integração correspondente. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Conferência manual do grafo de `unit-of-work-dependency.md` contra os contratos | Todas as nove arestas têm contrato (1, 2, 3, 5, 6, 8, 12, 14, 15, mais 10 para eventos) | Sem aresta órfã; o grafo é acíclico |
| Conferência da assinatura atual de `app.freeze_split_on_exit` | Diverge do contrato 11 | Origem do primeiro achado Major |

### Summary

Os contratos cobrem as arestas do grafo, a privacidade (FR5.4, FR12.2, FR17) está bem protegida pelas listas de "nunca devolve", e a versão V2 por Q1 está coerente. As ressalvas são duas Major em torno de `app.freeze_split_on_exit`: a assinatura descrita não bate com a atual, que perde o caminho de retirada de consentimento, e o congelamento em U1 não tem como achar as fontes de quem saiu sem o `personId`, que só entra em U5. Corrigir os dois antes de aprovar evita retrabalho em U1; as demais são menores.
