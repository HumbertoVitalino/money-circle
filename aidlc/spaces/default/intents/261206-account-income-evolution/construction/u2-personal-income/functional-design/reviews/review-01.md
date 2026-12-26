## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 1
**Verdict Dictated:** no

### Prior findings
None. (This is iteration 1.)

### New findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/functional-design/rules.md > BR1.1, BR3.1, BR3.4, BR5.3; functional-spec.md > F6, F7 | O ajuste para R$ 0,00 (AC1.3.3) é aceito, mas o design não diz o que ele faz com a Divisão. Em U1, `app.month_split` trata renda 0 como `ready = false` e devolve `missing` com `missingReason = 'no-income'`, sem proporções nem cotas para ninguém. `app.freeze_split_on_exit` só congela o mês se todos têm renda > 0. Ou seja, um ajuste a zero faz a Divisão do mês inteiro deixar de ser calculada e o mês deixa de congelar na saída. BR3.1 diz que "o resto de U1 não muda" e BR5.3 só avisa "será recalculada", sem avisar que o mês fica incompleto. Nenhuma regra nem teste cobre isso. | Acrescentar uma regra (ou ampliar BR3.1/BR3.4) dizendo que renda do mês igual a zero com o ajuste mantém a regra de U1 (`missing`/`no-income`, sem congelar na saída), com um teste de integração de ajuste zero na Divisão e no congelamento. Decidir e escrever o texto do aviso de R4 para esse caso (por exemplo "a Divisão de [mês] ficará esperando a renda"). | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/functional-design/functional-spec.md > "Mudanças por componente" (IncomeSplit, leitura para R4); rules.md > BR3.5 | BR3.5 e F1 exigem uma leitura nova de IncomeSplit (organizadores afetados e se o mês está congelado), mas ela não tem nome, assinatura, privilégios, retorno nem lugar no contrato 11. A lista de `reads` e `never_returns` do contrato 11 só prevê `month_split` e `freeze_split_on_exit`. Essa leitura junta vínculo e consentimento (Organizers) com `split_snapshot` (IncomeSplit), fora das funções restritas listadas. Um desenvolvedor teria de inventar o contrato, e o risco de vazar renda alheia ou de listar organizadores sem vínculo ativo fica sem teste. | Especificar a função (nome, parâmetros, `security definer`, `search_path ''`, retorno só nome do organizador e `frozen`, 42501 sem chamador), registrá-la no contrato 11 e acrescentar teste de integração do que ela nunca devolve (renda, outros membros, organizador sem consentimento). Alinhar o escopo do "vínculo ativo" de BR3.5 com o "participa" de BR1.6 (membro que já saiu do organizador). | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/functional-design/functional-spec.md > F2 passos 2 e 3, falhas | [Salvar] envia um `adjustMonth` por linha mudada, cada um com a sua transação e a sua trava. Se a segunda falhar, a primeira já está gravada, mas a tela mostra erro e "os campos ficam". Além disso, um congelamento entre as chamadas vê só parte das linhas, o que contradiz a frase de F7 de que o congelamento vê "o ajuste inteiro". Também não está dito se salvar um valor igual ao padrão cria um ajuste ou nada (fica "ajustado" e deixa de seguir mudanças futuras do padrão). | Definir a semântica do salvar: ou um único caso de uso em lote numa transação, ou o tratamento de falha parcial (recarregar R4 após erro). Definir que valor igual ao padrão não cria ajuste (ou cria, e dizer o efeito). Ajustar a frase de F7. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/inception/contract-design/contract-summary.md > contrato 1, linhas de `adjustMonth` e "CONFLICT para o ajuste de um mês congelado"; construction/u2-personal-income/functional-design/rules.md > "Mudança de contrato (Q1)" | A mudança deliberada do contrato 1 (sai o `CONFLICT`) está só no resumo de rules.md. O contrato compartilhado continua prevendo `CONFLICT`, e outras unidades ou a revisão de código podem ler o texto antigo. | Registrar na lista de tarefas de U2 a atualização das linhas do contrato 1 (comentário de `adjustMonth` e a lista de falhas) e do cabeçalho de `personal-income-port.v1.ts`, no mesmo trabalho de U2. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/functional-design/rules.md > BR1.2, BR1.4; entities.md > IncomeSourceAdjustment | BR1.4 diz que desfazer um mês sem ajuste responde sucesso, mas BR1.2 recusa com VALIDATION qualquer mês fora do intervalo da fonte, também ao desfazer. Um ajuste órfão (fonte encerrada para antes do mês ajustado) não conta, mas não pode mais ser apagado e volta a valer em silêncio se a fonte for reaberta. | Dizer se `clearAdjustment` aplica BR1.2 (e então o órfão é inalcançável por desenho, com a justificativa) ou se aceita qualquer mês da fonte; cobrir o caso com um teste. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/functional-design/rules.md > BR3.5, BR5.3 | A lista de organizadores afetados não considera o mês de criação do organizador: para um mês anterior a ele, R4 avisaria "será recalculada" sobre uma Divisão que não existe (o congelamento de U1 parte do mês de criação). | Excluir da lista (ou marcar como "sem Divisão") os organizadores criados depois do mês aberto. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor fire traceability (functional-design, u2-personal-income, traceability.json) | passed (fire_id b4e7dd13) | Os 15 ACs de entrada estão cobertos ou marcados N/A (AC7.1.3 para U4, AC7.2.2 para U5) e as regras têm origem. Confere com o que li: o mapeamento é coerente, mas a cobertura de AC1.3.3 (BR1.1) não alcança o efeito na Divisão (R-01). |
| Conferência manual contra o SQL de U1 (`20261206151733_u1_income_profile.sql`) | Nomes, assinaturas e a ordem de travas batem | `app.person_month_incomes(uuid[], date, date)`, `month_split`, `freeze_split_on_exit` e `delete_my_income_on_account_deletion` existem como descritos. O lock `for no key update` no perfil (`lockMine`) e a ordem de BR1.7 são sólidos: a trava de uma só pessoa não cria ciclo com as travas ascendentes do congelamento. A ordem de F8 (avulsas e ajustes antes de valores e fontes) é compatível com as chaves estrangeiras e com a cascata. |

### Summary
O desenho é coerente com U1 e com os contratos, e a concorrência com o congelamento é sólida, mas dois pontos obrigam o desenvolvedor a adivinhar: o efeito do ajuste a zero na Divisão (R-01) e a leitura de organizadores afetados que não existe no contrato 11 (R-02). Os demais achados são Minor.

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| - | - | - | No findings | No action required | Resolved |
