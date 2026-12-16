## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T04:00:11Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/nfr-design/security-design.md > NFR2.39, teto de caixinhas | O gatilho `savings_box_limit_guard` conta as caixinhas sem nenhuma trava. Dois INSERTs simultâneos da mesma pessoa, feitos direto pela API, podem passar de 100. A conta "100 caixinhas, total abaixo de 10^12" fica um pouco acima do prometido, embora ainda longe de `Number.MAX_SAFE_INTEGER`. | Registrar que o teto é aproximado sob concorrência. Se for preciso exatidão, travar a linha de `user_profile` da pessoa dentro do gatilho. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/nfr-design/security-design.md > NFR2.41, passo 2 (idempotência) | A busca pela chave acontece antes da trava da caixinha. Duas chamadas simultâneas com a mesma chave podem ambas passar e uma delas bate no índice único `savings_movement_key_uidx` com 23505. A tradução de códigos (P0002, 23514, 22023) não cobre 23505. Além disso, apagar um movimento libera a chave, então repetir a chamada antiga regrava o movimento apagado. | Mapear 23505 na chave de idempotência para "devolve o movimento existente" ou refazer a busca. Documentar que a chave morre com o movimento. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (nfr-design) | pass: true, sem lacunas, órfãos nem alvos inválidos | A rastreabilidade de NFR2.39 a NFR2.43, NFR4.6, NFR5.6 e NFR7.27 está completa. |
| Conferência da ordem de exclusão em `src/platform/events/registry.ts` | "Cards (U5)", "PersonalIncome (U1)" e "PersonalBalance (U4)" ficam antes do ponto onde Savings entra | O desenho não depende de uma ordem impossível. O padrão é o mesmo de U5. |

### Summary

O desenho de segurança é implementável: ele fecha os três achados Minor da revisão dos requisitos com CHECK, gatilho e privilégios por coluna. Mantém RLS forçada e escrita de movimentos só por funções restritas. Os dois achados restantes são Minor (corrida no teto e na chave de idempotência) e não bloqueiam.
