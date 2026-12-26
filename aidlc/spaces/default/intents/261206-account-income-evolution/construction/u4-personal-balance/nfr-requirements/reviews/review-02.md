## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/security-requirements.md > NFR2.22 e NFR2.21; tech-stack-decisions.md > linha "Marca Fazer depois"; reliability-requirements.md > NFR3.31 | A marca `welcomeDeferredAt` "nunca volta a vazio" e o `startMonth` "nunca muda" (BR1.2), mas o mecanismo escolhido não garante isso. A stack diz "UPDATE por coluna só para a própria pessoa", e é o padrão que já existe em `20261128211700_u1_security.sql:181` (`grant update (display_name)`). Esse grant deixa a pessoa gravar NULL ou outra data na marca pela API direta. NFR2.21 dá à pessoa "muda a própria linha" em `starting_wealth` sem restringir colunas, então ela também pode mudar `start_month` direto no banco. Os testes pedidos só cobrem Rafa tentando gravar a marca de Ana e "gravar de novo não muda a data". Nenhum tenta zerar a marca nem mudar `start_month`. | Exigir imutabilidade no banco. Pode ser um gatilho que recusa trocar a marca já preenchida e `start_month`/`person_id`, ou uma função `security definer` que é o único caminho de gravação. Acrescentar testes de integração negativos: a pessoa tenta `welcome_deferred_at = NULL` ou outra data, e `start_month` diferente, pelo papel `authenticated`, e a gravação é recusada. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/security-requirements.md > NFR2.24; tech-stack-decisions.md > "Organizadores deixados"; reliability-requirements.md > NFR10.8 | A leitura dos organizadores deixados tem dois caminhos no desenho funcional: a função restrita das somas do Ledger e a leitura nova da Divisão congelada (`app.month_split`, contrato 11; `getMyShares` do contrato 3). A stack e NFR10.8 falam de "uma função só" e "a leitura dos organizadores deixados" no singular. NFR2.23 fixa as propriedades de segurança da função das somas (definer, `search_path` vazio, só `authenticated`, `auth.uid()`). NFR2.24 só descreve o comportamento da leitura da Divisão, sem exigir essas propriedades. É a única leitura que passa da regra "só membro ativo" (functional-spec, "Limite da leitura..."). Os casos negativos também ficam curtos: só "Rafa não vê a de Ana". Faltam um membro removido em vez de saído, uma saída seguida de reingresso, e um organizador deixado e depois apagado. | Dizer quantas funções são e quais. Para cada uma que lê além do membro ativo, repetir as propriedades de NFR2.23 (definer, `search_path` vazio, `execute` só para `authenticated`, pessoa por `auth.uid()` e nunca por parâmetro, sem 42501 vazando dados) e conferi-las pelo teste do catálogo. Ajustar NFR10.8 à lista real. Acrescentar os casos negativos acima e a prova de que nenhuma resposta traz renda, proporção de outro membro, nome ou descrição. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/performance-requirements.md > NFR1.40 | O critério do ADR-012 é "3 s no 4G com 36 meses e 3 organizadores". NFR1.40 mede o Lighthouse "na conferência de homologação, com a conta de teste" e não exige que essa conta tenha o volume de referência. Com uma conta quase vazia o teste passa sem provar o critério. "Utilizável em até 3 s" também não nomeia a métrica (LCP, TTI ou outra) nem o limite que reprova a entrega. | Exigir que a conta de teste de homologação seja semeada com os 36 meses, os 3 organizadores e o Pessoal do volume de Q1 (ou outro volume documentado e comparável) antes da medida. Definir a métrica e o limite, por exemplo "LCP ≤ 3 s no perfil móvel 4G do Lighthouse, reprova a entrega". Dizer o que acontece se falhar (o resumo guardado entra, como no ADR-012). | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/performance-requirements.md > NFR1.32, NFR1.33, NFR1.34, NFR1.35 | `getMonthBalance` em 1 s soma três leituras: as somas (400 ms), a Divisão (500 ms) e as entradas. As duas primeiras já ocupam 900 ms se rodarem em série, e a leitura de entradas (`getMonthlyIncomeTotals`, 36 meses) não tem meta nenhuma. NFR1.35 conta as leituras, mas não diz se rodam em paralelo. NFR1.33 também aperta a meta de 12 meses de U3 (NFR1.23) para 250 ms sem dizer que a substitui. | Fixar uma meta para as entradas em 36 meses. Dizer que as três leituras rodam em paralelo (e testar), ou reduzir as metas parciais para que a soma caiba em 1 s. Escrever que NFR1.33 substitui NFR1.23 só no número. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/scalability-requirements.md > NFR1.44 e NFR1.41 | NFR1.44 cita BR6.5, que trata da marca na lista do organizador. O teto de 100 está em BR6.6. BR6.6 mostra "100 ou mais" quando a lista chega a 100 e não fala de ler 101 linhas. Esse teto vale só para "Para confirmar" e "Recusados", e NFR1.44 diz "cada lista das Pendências", o que inclui a Divisão esperando. NFR1.41 limita as linhas por "categorias" sem número, então não dá critério de passa ou falha. | Corrigir a citação para BR6.6. Alinhar com BR6.6 se a leitura é de 100 ou de 101 e quais listas têm teto. Dar a NFR1.41 um número fechado com o volume de Q1 (por exemplo, o número de categorias do cenário). | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/security-requirements.md > tabela de ameaças e requisitos | As leituras novas `listMyMonthExpenses`/`getMyMonthExpenses` (todos os organizadores da pessoa) e `outsideTotalCents` (aguardando e recusados) não aparecem em nenhum requisito de segurança. Não há teste negativo para estes pontos: gasto "Só de [nome]" aguardando de outra pessoa não vira linha nem entra no total de quem não pode vê-lo; organizador deixado só vira a linha de resumo (BR5.4); membro de um organizador não lê os gastos do Pessoal de outro. | Acrescentar um requisito de segurança (ou estender NFR2.23/NFR2.25) cobrindo essas leituras com os testes negativos citados. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u4-personal-balance/nfr-requirements/reliability-requirements.md > NFR3.31 | Para duas primeiras gravações simultâneas do patrimônio, o texto aceita "atualização do valor ou CONFLICT tratável", sem escolher. BR1.2 diz que, se já existe, a gravação muda só o valor. O comportamento fica ambíguo para quem implementa e para o teste. | Escolher um resultado determinístico (por exemplo `insert ... on conflict (person_id) do update set amount_cents`, sem tocar `start_month`) e escrevê-lo como critério do teste de concorrência. | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > contrato 11 e contrato 3 (`listWaitingSplits`) | O contrato 11 não lista `app.my_left_month_splits`, e `listWaitingSplits` ainda tem a assinatura `(month)`. NFR2.24 e NFR1.44 já usam a leitura nova e a assinatura `(from, to)`, como o desenho funcional de U4. | Atualizar o contrato compartilhado na Geração de Código, como já combinado. Não bloqueia este estágio. | New |

> R-01 Reviewer note: NFR2.21, NFR2.22 e NFR3.31 impõem no banco: gravação só por função definer, gatilho contra mudar `start_month` e `person_id`, e testes negativos 42501 e de concorrência.

> R-02 Reviewer note: NFR2.24 aplica o mesmo limite aos dois caminhos de leitura dos organizadores deixados, com os casos de saída, remoção, volta, apagado e sem renda alheia.

> R-03 Reviewer note: NFR1.40 mede o LCP pela mediana de 3 execuções, com volume de homologação e do `verify` definidos.

> R-04 Reviewer note: NFR1.32 e NFR1.35 pedem leituras em paralelo e NFR1.46 traz a meta da renda. A soma (500 + 50 + 100 ms) cabe em 1 s. NFR1.33 agora tem um número por faixa: 36 meses em 400 ms e 12 meses em 250 ms.

> R-05 Reviewer note: NFR1.44 cita BR6.6 com o teto de 100, e o teto de NFR1.41 (6.480 linhas) confere.

> R-06 Reviewer note: NFR2.28 cobre `listMyMonthExpenses` e `outsideTotalCents` com testes.

> R-07 Reviewer note: NFR3.31 exige que as duas primeiras gravações simultâneas terminem com sucesso e deixem uma linha só.

### Validation Tool Results

| Tool | Result | Interpretation |
| --- | --- | --- |
| Conferência manual de `traceability.json` | NFR1 a NFR10 cobertos, e os alvos citados existem nos arquivos | Rastreabilidade sem lacunas |
| Referências cruzadas (BR6.6, NFR1.22, NFR1.23, NFR2.23 a NFR2.28) | Todas resolvem | Sem referência quebrada |

### Summary

Os sete achados da iteração 1 estão resolvidos, e a ambiguidade de NFR1.33 também. Resta um ponto Minor, a atualização do contrato compartilhado, adiada para a Geração de Código.

**READY**
