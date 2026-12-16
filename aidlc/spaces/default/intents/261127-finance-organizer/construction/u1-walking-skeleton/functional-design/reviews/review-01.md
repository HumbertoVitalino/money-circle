## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-28T14:47:24Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/functional-design/entities.md > Organizer constraints e Membership constraints; rules.md > BR2.1 violation | A unicidade do espaço pessoal ("no máximo um organizador personal por pessoa", AC1.5.2) é dada como garantida por uma "restrição de unicidade" (BR2.1). Mas `Organizer` não tem atributo que ligue o espaço a uma pessoa: o vínculo só existe em `Membership`, e `kind` fica em `Organizer`. Nenhuma das duas entidades, sozinha, consegue expressar a restrição. O desenvolvedor teria de inventar onde ela mora. | Dizer em qual entidade e com quais atributos a regra é imposta. Por exemplo, um atributo na participação que marque o espaço pessoal da pessoa, com unicidade por `personId`. Ou dizer que a garantia é a idempotência do manipulador de `AccountActivated`, mais a ativação única de BR1.8, e retirar a menção à restrição de unicidade. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/functional-design/rules.md > BR4.11 (source AC3.4.1) | O AC3.4.1 exige que cada linha da lista mostre "data, categoria, valor e quem registrou". A BR4.11 cita o AC3.4.1 como fonte, mas esconde o autor no espaço pessoal, apoiada só nos mockups. A divergência com o critério de aceite não é declarada como decisão, e `functional-spec.md` não a lista em "Fora desta unidade". O teste do AC3.4.1 na U1 ficará ambíguo. | Registrar a divergência como decisão explícita, com a justificativa dos mockups T3. Dizer se o critério é atendido na U1 apenas para organizadores compartilhados (U3). Ajustar a `source` da BR4.11 para não afirmar cobertura total do AC3.4.1. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/functional-design/rules.md > BR5.1 e functional-spec.md > F2 passos 3-4 | A BR5.1 diz que `Organizer`, `Membership` e `Category` só são acessíveis por quem tem participação ativa. Mas no F2 essas linhas são criadas pelos manipuladores de evento justamente antes de a participação existir. A regra de quem pode inserir na criação do espaço (a própria pessoa ativada) não está dita. | Acrescentar à BR5.1 ou ao F2 a exceção de criação: só a própria pessoa recém-ativada cria o seu espaço pessoal. Ou registrar isso como pergunta herdada do NFR Design. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/functional-design/rules.md > BR4.6 | "Os mesmos dados" na repetição da chave de idempotência não diz quais campos são comparados. Uma nova tentativa depois da meia-noite de Brasília muda `occurredOn` e gera CONFLICT, em vez de devolver o lançamento já gravado. | Listar os campos comparados (valor, categoria, tipo, organizador) e dizer se `occurredOn` fica fora da comparação. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/functional-design/functional-spec.md > F1 passo 3 | O `UserProfile` é criado já no cadastro, com um email ainda não verificado, mas `entities.md` o define como "o email verificado da credencial" com unicidade. O fluxo não diz o que acontece com o perfil quando o email já tem conta (BR1.4), nem quando o cadastro é repetido antes da confirmação. | Dizer que não se cria segundo perfil para email já cadastrado. Dizer também em qual momento `email` passa a ser o verificado. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (functional-design, u1-walking-skeleton) | PASS: gaps, orphans e invalid_entries vazios, findings_count 0 | A rastreabilidade de `traceability.json` está consistente. As histórias US1.1, US1.5, US2.1, US3.4 e US4.8 estão cobertas. |
| Conferência dos nomes de porta contra contract-summary.md | OK | `requireActiveMembership`, `setLastUsedOrganizer`, `validateForTransaction`, `getCategoryNames`, `listMonthTransactions` e `getCurrentPerson` existem no contrato. Os eventos `AccountActivated` e `OrganizerCreated` também. |

### Summary

O desenho é implementável e consistente com os contratos compartilhados. Os fluxos, as regras e os estados fecham, e as referências resolvem. Restam dois pontos Major, dentro do limite para READY, mas que convém corrigir no gate: a restrição de espaço pessoal único não tem entidade que a sustente, e a BR4.11 diverge do AC3.4.1 sem declarar a decisão.
