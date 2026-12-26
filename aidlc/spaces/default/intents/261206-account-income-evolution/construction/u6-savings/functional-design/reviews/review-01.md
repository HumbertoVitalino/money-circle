## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T03:50:43Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/functional-design/functional-spec.md > Fluxos F3, F4, F6 e "Mudanças nos contratos" | O desenho exige que gravar o movimento, mexer no valor da caixinha e acrescentar a marca de invalidação aconteçam numa transação só (BR2.2, NFR9). Mas em `20261208092800_u4_balance_dirty_log.sql` `private.invalidate_balance` não é executável por nenhum papel de cliente. O desenho também não diz por qual caminho do banco isso é feito: gatilho em `savings_movement` ou função restrita. A lista de funções do contrato 10 só tem a função de exclusão. Quem for implementar tem de adivinhar o mecanismo, e a regra de lint dos dois caminhos permitidos ao banco depende dessa escolha. | Escolher e escrever o caminho: gatilho em `savings_movement`, ou funções restritas `app.*` para aplicar, resgatar e apagar movimento. Dizer que a trava da caixinha e o ajuste do valor ficam na mesma função. Acrescentar essas funções à lista de mudanças de contrato. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/functional-design/functional-spec.md > F10 Excluir a conta | O texto diz "depois dos cartões e antes dos benefícios". No registro atual (`src/platform/events/registry.ts`), "PersonalBalance (U4)" já apagou o resumo e o patrimônio antes de Savings rodar. Se a remoção dos movimentos acionar a invalidação sem o guarda de `app.account_deleting`, ela acrescentaria marcas em `balance_dirty_log`, que tem chave estrangeira sem cascata para `user_profile`. A exclusão da conta falharia. | Dizer que Savings entra depois de PersonalBalance, e que apagar movimento durante `app.account_deleting` não invalida o saldo. Pode usar o guarda que `private.invalidate_balance` já tem. Pedir um teste de integração para esse caso. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/functional-design/functional-spec.md > "Testes que este desenho pede", Equivalência TypeScript e SQL | A equivalência está escrita como "se ela existir nos dois lados". O desenho não decide se a soma de aplicações e resgates por mês também roda em SQL. Isso deixa em aberto se o teste existe. | Decidir que a soma só roda em TypeScript, via `getMonthlyMovements`, e tirar o item. Ou decidir que existe em SQL e tornar o teste obrigatório. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/functional-design/functional-spec.md > F1, F3 e "Casos de borda" | Sem patrimônio informado, aplicar e resgatar dão NOT_FOUND (BR1.9). O desenho não diz como R13 se comporta nesse caso: o topo de R13, a mensagem e o estado dos botões. Sobre a regra de movimento: BR1.11 não diz o que acontece quando a mesma chave chega com valor, data ou caixinha diferentes, e apagar um movimento já apagado não tem resposta definida. Também não há regra para uma data anterior à criação da caixinha. | Definir o estado de R13 sem patrimônio, por exemplo o convite para informar o patrimônio. Definir a resposta para chave repetida com conteúdo diferente (devolver o resultado da primeira vez ou CONFLICT). Definir NOT_FOUND ao apagar movimento inexistente. Registrar que a data anterior à criação da caixinha é aceita de propósito. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (functional-design, u6-savings) | PASS: sem lacunas, órfãos nem alvos inválidos | Os critérios AC5.1.1 a AC5.1.6 e AC7.x aplicáveis têm regra. Os N/A de AC7.1.3 e AC7.2.2 apontam para U4 e U5, o que bate com `unit-of-work-story-map.md`. |

### Summary

O desenho é implementável e coerente com os requisitos, as histórias e os contratos, e os números de AC5.1.1 a AC5.1.4 batem. O principal risco é que o mecanismo que une escrita e invalidação numa transação só (BR2.2, NFR9) não está definido, e que a posição de Savings na exclusão da conta precisa de uma ressalva sobre a invalidação. Há 1 Major, dentro do limite de 2, e os demais achados são Minor.
