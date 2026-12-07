## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-06T01:48:34Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/wireframes.md > T1 Painel geral, bloco "Saldo do mês" e bloco "Gastos por organizador" | Os números do exemplo se contradizem. "Minha parte saídas" é R$ 4.200,00, mas os organizadores listados abaixo (Casal R$ 3.100,00 + Pessoal R$ 1.100,00) somam os mesmos R$ 4.200,00. Em T5 o Casal tem total de R$ 3.100,00 e "Minha parte" de R$ 1.720,00. Não se sabe se o bloco por organizador mostra o total ou a parte da pessoa, e o exemplo sugere que são iguais. Isso é a regra central do saldo. | Ajustar os valores de exemplo para que "Minha parte" some corretamente as partes por organizador (Casal 1.720 + Pessoal 1.100, por exemplo). Dizer no rótulo se cada linha de organizador mostra o total ou a minha parte. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/user-flow.md > F4 passo 3 e wireframes.md > T7 | A recusa de um gasto "Só de [nome]" não tem tela nem ponto de entrada para quem lançou. O fluxo diz que quem lançou "é avisado" e "abre o lançamento" para escolher Só minha, Dividida ou apagar. Nenhuma tela mostra o aviso, a pendência de decisão no painel (T1 só cobre quem confirma) nem o seletor de destino. Um gasto recusado pode ficar parado, sem desconto e sem dono. | Esboçar o aviso de recusa para quem lançou (linha de pendência no painel ou no organizador) e a escolha entre Só minha, Dividida e apagar. Dizer o estado do gasto enquanto a decisão não vem. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/wireframes.md > T4 Entradas do mês, versus T1 | O exemplo de dezembro mostra entradas de R$ 6.000,00 em T1 e total de R$ 7.500,00 em T4 (13º ajustado). Os dois valores são do mesmo mês. | Alinhar os exemplos ou marcar o valor de T1 como já ajustado. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/user-flow.md > F6 passo 1 e wireframes.md > T8 | O convite "Compartilhar" (escolher a pessoa) não tem tela em T8. Falta dizer quem pode ser convidado (só membros do mesmo organizador?). F7 também não diz quem registra o repasse, o dono ou a convidada. | Acrescentar o diálogo de compartilhar, ou declarar na etapa seguinte que ele está fora dos esboços, com a regra de quem pode ser convidado. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/wireframes.md > T5 (aba Divisão) | O estado da Divisão esperando rendimentos de alguém (que "diz quem falta") só existe em texto. É o diferencial do produto e não tem esboço, nem do caso com ajuste do mês. | Esboçar a aba Divisão em estado de espera e em estado calculado, ou registrar como pendência para os Esboços Refinados. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/wireframes.md > "Fora destes esboços" (IB-11) | Os textos legais dizem que toda conta aceita de novo, mas nenhum fluxo mostra onde esse aceite entra em relação às boas-vindas (F1) para quem já usava o produto. | Dizer em F1 a ordem entre o aceite dos termos e as boas-vindas. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/ideation/rough-mockups/wireframes.md > T6 e T7 | Não há limite de tempo nem lembrete para um gasto "aguardando confirmação" que a outra pessoa nunca responde. Também não se diz como esse gasto aparece na Divisão e na fatura do cartão. | Registrar como pergunta para a Análise de Requisitos, já que a regra é nova (F4). | New |

### Summary

Os esboços cobrem as capacidades do escopo, trazem estados e acessibilidade em todas as telas e seguem as decisões Q1 a Q10. Há dois pontos a pesar antes de aprovar: o exemplo numérico do painel se contradiz na regra do saldo, e a recusa de gasto não tem tela para quem lançou. Os dois são corrigíveis nos Esboços Refinados, e nenhum impede a engenharia de começar.
