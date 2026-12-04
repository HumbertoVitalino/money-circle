## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T14:12:57Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/observability-requirements.md > NFR13.13 | Os códigos `split.view`, `split.freeze`, `income.save`, `income.visibility` e `income.consent_withdraw` não passam pelo registrador existente. O padrão `ROUTE` em `src/platform/log/logger.ts` só aceita os prefixos `category`, `organizer`, `invitation`, `membership`, `transaction`, `series`, `installment`, `card`, `month` e `overview`. Os prefixos `split` e `income` não estão na lista, então esses registros sairiam com `route: "unknown"`. Só `transaction.split_mode` passa. O critério de passa ou falha ("teste do registrador com esses dados no erro") não pega isso. | Acrescentar ao NFR13.13 a ampliação da lista de prefixos aceitos do registrador (e de qualquer lista equivalente da métrica) com `split` e `income`. Acrescentar um critério que confira que cada um dos seis códigos é gravado com o próprio nome e não com `unknown`. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/security-requirements.md > NFR3.29 e reliability-requirements.md > NFR9.26 | Os dois se contradizem na repetição do evento. NFR3.29 faz o congelamento agir só sobre uma participação encerrada "na transação corrente", e por isso falha em qualquer outra transação. NFR9.26 exige que uma repetição de `MembershipEnded` "não congele de novo nem falhe" e testa publicando o evento duas vezes. Uma segunda publicação feita em outra transação cai na trava de NFR3.29 e falharia. Faltam o resultado exigido da trava numa repetição (sem efeito e sem erro) e a diferença entre repetição e chamada indevida. | Definir em NFR3.29 e NFR9.26 o que o congelamento devolve numa participação já encerrada antes e já tratada (sem efeito e sem erro), mantendo a falha para uma participação ativa de outra pessoa. Ajustar o teste de NFR9.26 para cobrir os dois casos. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/security-requirements.md > NFR3.29 | A leitura do total dividido é "uma função restrita do Ledger" sem trava de membro ativo, mas essa função não está em `contract-summary` (`LedgerPortV1` só tem `getSplitExpensesTotal`, que exige membro ativo). Nenhum requisito diz que ela é entregue pela U4 ou pela U6, nem quem a testa. | Registrar de quem é a função (e o teste de NFR3.29 dela) e como a mudança entra no contrato do Ledger. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/reliability-requirements.md > NFR9.28 | O resultado coerente é exigido (o congelado inclui a renda nova, ou o mês fica aberto), mas nenhum mecanismo de serialização é pedido (trava de linha da participação ou equivalente). O teste em paralelo pode passar por acaso. | Exigir uma trava explícita entre gravar renda e encerrar a participação, com o teste repetido várias vezes. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/security-requirements.md > NFR7.15 | O congelado guarda proporção e cota do ex-membro. Com 2 pessoas, isso permite deduzir a renda dele, como a própria especificação admite. Nenhum requisito diz o que acontece com esse dado quando o ex-membro exclui a conta (NFR7: exclusão disponível). | Decidir e registrar se as cotas guardadas do ex-membro são anonimizadas ou mantidas na exclusão da conta, com teste. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/observability-requirements.md > NFR13.14 | A consulta de métrica lê rendas de todos os organizadores, o que exige um papel que contorne o Row Level Security. Não se diz quem a executa, com qual credencial, nem que ela não passa pelo caminho da aplicação. | Declarar o papel e o ambiente de execução (por exemplo, a conta do dono no painel do banco) e confirmar que NFR4 continua sem segredo novo. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-requirements/traceability.json > coverage | Os IDs novos (NFR3.26 a NFR3.29, NFR5.4, NFR8.6, NFR11.9, NFR13.13, NFR14.7 etc.) não puderam ser conferidos contra a numeração das unidades U1 a U5, que não faz parte do escopo de leitura. As cinco pastas de NFR da U6 usam IDs que podem colidir. | Confirmar na junção que nenhum ID colide com os das unidades anteriores. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Conferência manual de `traceability.json` | Os 14 NFR de `requirements` estão listados e cada alvo existe nos arquivos da unidade. NFR4, NFR6 e NFR12 são N/A com motivo. | Cobertura de origem completa. |
| Conferência de `src/platform/log/logger.ts` | O padrão `ROUTE` não aceita os prefixos `split` e `income`. | Confirma o primeiro achado Major. |
| Conferência de `src/platform/events/bus.ts` | O barramento roda os assinantes na transação de quem publica. | Sustenta a decisão de congelar na mesma transação. |

### Summary

Os requisitos da U6 cobrem os NFR de origem e o modelo de ameaça da renda escondida está bem fundamentado. Restam dois pontos a corrigir antes do design: os códigos de observabilidade que o registrador atual rejeitaria e a contradição entre a trava do congelamento e a repetição idempotente do evento.
