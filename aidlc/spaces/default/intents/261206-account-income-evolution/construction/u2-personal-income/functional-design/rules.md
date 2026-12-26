# Regras de negócio — U2 (renda pessoal: ajuste do mês e entrada avulsa)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR1.3, FR1.6, FR5.1, FR5.5, FR5.6, FR7.6 e FR17;
- `inception/user-stories/stories.md` (stories): US1.3, US7.1 e US7.2;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components), com ADR-016 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 11 e 15;
- `inception/refined-mockups/interaction-spec.md`: `MonthIncomeDialog` (R4) e a entrada avulsa (R5);
- as regras de U1 (`construction/u1-thin-slice/functional-design/rules.md`), que continuam valendo;
- respostas Q1 a Q4 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade das regras de U2. As regras de U1 citadas como "regra x.y de U1" continuam valendo sem mudança, salvo onde está dito.

```yaml
rules:
  # BR1 — Ajuste do mês (PersonalIncome)
  - id: BR1.1
    statement: O valor de um ajuste vai de R$ 0,00 a R$ 9.999.999,99, em centavos inteiros; zero é válido.
    category: validation
    applies_to: IncomeSourceAdjustment.amountCents
    trigger: ajustar um mês
    logic: SE o valor não for inteiro, for menor que 0 ou maior que 999999999 ENTÃO recusa
    violation: 'VALIDATION com o texto "Informe um valor entre R$ 0,00 e R$ 9.999.999,99" e o valor digitado mantido'
    source: FR1.3; AC1.3.3
  - id: BR1.2
    statement: Só pode ser ajustado um mês em que a fonte vale, do mês de início dela até o mês atual.
    category: validation
    applies_to: IncomeSourceAdjustment.month
    trigger: ajustar um mês ou desfazer um ajuste
    logic: SE o mês for malformado, anterior ao startMonth da fonte, posterior ao endMonth da fonte ou posterior ao mês atual de São Paulo ENTÃO recusa
    violation: VALIDATION no campo mês
    source: FR1.3; Q2
  - id: BR1.3
    statement: Ajustar de novo o mesmo mês substitui o ajuste anterior.
    category: policy
    applies_to: IncomeSourceAdjustment
    trigger: ajustar um mês que já tem ajuste
    logic: grava um ajuste por fonte e mês; o segundo valor toma o lugar do primeiro
    violation: nenhuma
    source: FR1.3
  - id: BR1.4
    statement: Desfazer o ajuste apaga a linha do ajuste, e o mês volta ao valor padrão.
    category: policy
    applies_to: IncomeSourceAdjustment
    trigger: "Voltar ao padrão" em R4
    logic: apaga o ajuste da fonte naquele mês; sem ajuste, o mês usa o valor padrão (regra 1.5 de U1); desfazer não aplica a faixa de BR1.2 (qualquer mês com formato válido); desfazer um mês sem ajuste não muda nada e responde sucesso
    violation: NOT_FOUND se a fonte não é da pessoa; VALIDATION só para mês malformado
    source: FR1.3; AC1.3.2
  - id: BR1.5
    statement: O valor de uma fonte num mês é o ajuste daquele mês, quando existe, e o valor padrão quando não existe; uma fonte que não vale no mês não conta, com ou sem ajuste.
    category: calculation
    applies_to: IncomeSource
    trigger: ler a renda do mês, a Divisão ou o congelamento
    logic: SE startMonth <= mês E (endMonth vazio OU mês <= endMonth) ENTÃO valor = coalesce(ajuste do mês, valor padrão em vigor no mês por regra 1.5 de U1) SENÃO a fonte não entra
    violation: nenhuma
    source: FR1.3; AC1.3.1; contrato 1 (effectiveCents)
  - id: BR1.6
    statement: O ajuste de um mês congelado numa Divisão é aceito; ele vale para o saldo da pessoa e a Divisão congelada não muda.
    category: policy
    applies_to: IncomeSourceAdjustment
    trigger: ajustar um mês congelado em algum organizador da pessoa
    logic: o ajuste é gravado como qualquer outro; o mês congelado continua com as proporções e cotas guardadas (BR3.3); R4 mostra o aviso de congelamento antes de salvar (BR5.3)
    violation: nenhuma; o contrato 1 deixa de prever CONFLICT em adjustMonth
    source: FR5.6; AC1.3.7; Q1
  - id: BR1.7
    statement: Ajustar e desfazer tomam a trava da pessoa antes de escrever, como as escritas de fonte de U1.
    category: constraint
    applies_to: IncomeSourceAdjustment
    trigger: ajustar um mês ou desfazer um ajuste
    logic: toma a trava do perfil (regra 2.8 de U1, for no key update, na mesma ordem de U1) antes de gravar; um congelamento simultâneo vê todas as linhas de um salvar ou nenhuma (BR1.8)
    violation: '42501 se a linha do perfil não existe (exclusão de conta em curso), como em U1'
    source: FR5.6; regra 2.8 de U1
  - id: BR1.8
    statement: Salvar R4 grava todas as linhas mudadas de uma vez, numa transação só, ou nenhuma.
    category: constraint
    applies_to: MonthIncomeDialog; IncomeSourceAdjustment
    trigger: "[Salvar] em R4 com uma ou mais linhas mudadas"
    logic: uma única ação do servidor abre uma transação da pessoa, toma a trava uma vez (BR1.7), aplica cada linha (ajustar pela BR1.3 ou voltar ao padrão pela BR1.4) e confirma; qualquer falha desfaz todas as linhas; um congelamento simultâneo vê todas as linhas do salvar ou nenhuma
    violation: a primeira falha (VALIDATION ou NOT_FOUND) é devolvida com a linha a que se refere; nada fica gravado
    source: FR1.3; FR5.6
  - id: BR1.9
    statement: Um valor do mês igual ao valor padrão em vigor naquele mês não é ajuste.
    category: policy
    applies_to: IncomeSourceAdjustment
    trigger: salvar em R4 uma linha com o valor igual ao padrão do mês
    logic: SE o valor digitado for igual ao valor padrão em vigor no mês ENTÃO a linha é salva como "voltar ao padrão" (BR1.4), e o mês passa a seguir o valor padrão
    violation: nenhuma
    source: FR1.3
  - id: BR1.10
    statement: Encerrar uma fonte apaga os ajustes dos meses depois do novo fim.
    category: policy
    applies_to: IncomeSourceAdjustment
    trigger: encerrar uma fonte (regra 1.7 de U1)
    logic: na mesma transação do encerramento, apaga os ajustes da fonte com mês maior que o novo endMonth; não sobra ajuste que não conta
    violation: nenhuma
    source: FR1.3; FR1.5

  # BR2 — Entrada avulsa (PersonalIncome)
  - id: BR2.1
    statement: A data da entrada avulsa vai de 2000-01-01 até hoje.
    category: validation
    applies_to: OneOffIncome.receivedOn
    trigger: lançar uma entrada avulsa
    logic: SE a data for malformada, anterior a 2000-01-01 ou posterior a hoje em São Paulo ENTÃO recusa
    violation: VALIDATION no campo data
    source: FR1.6; Q3
  - id: BR2.2
    statement: O valor da entrada avulsa vai de R$ 0,01 a R$ 9.999.999,99, em centavos inteiros.
    category: validation
    applies_to: OneOffIncome.amountCents
    trigger: lançar uma entrada avulsa
    logic: SE o valor não for inteiro, for menor que 1 ou maior que 999999999 ENTÃO recusa
    violation: 'VALIDATION com o texto "Informe um valor entre R$ 0,01 e R$ 9.999.999,99" e o valor digitado mantido'
    source: FR1.6; contrato 1
  - id: BR2.3
    statement: A descrição da entrada avulsa tem de 1 a 140 caracteres, sem espaços nas pontas.
    category: validation
    applies_to: OneOffIncome.description
    trigger: lançar uma entrada avulsa
    logic: SE a descrição, sem espaços nas pontas, estiver vazia ou passar de 140 caracteres ENTÃO recusa
    violation: VALIDATION no campo descrição
    source: FR1.6; contrato 1
  - id: BR2.4
    statement: O mesmo envio repetido grava uma entrada avulsa só.
    category: constraint
    applies_to: OneOffIncome.idempotencyKey
    trigger: lançar uma entrada avulsa com uma chave já usada pela pessoa
    logic: SE já existe uma entrada da pessoa com a mesma chave ENTÃO devolve essa entrada, sem gravar outra
    violation: nenhuma
    source: contrato 1 (idempotencyKey)
  - id: BR2.5
    statement: A entrada avulsa não é editada; a pessoa exclui e lança de novo.
    category: policy
    applies_to: OneOffIncome
    trigger: corrigir uma entrada avulsa
    logic: só existem lançar e excluir; excluir apaga a linha
    violation: NOT_FOUND ao excluir uma entrada que não é da pessoa
    source: Q3; contrato 1
  - id: BR2.6
    statement: A entrada avulsa soma nas entradas do mês da data dela e no saldo, nunca na renda da Divisão.
    category: calculation
    applies_to: OneOffIncome
    trigger: ler a renda do mês ou os totais por mês
    logic: totalIncomeCents do mês = splitIncomeCents (soma de BR1.5) + soma das entradas avulsas com data no mês; a Divisão e o congelamento leem só splitIncomeCents
    violation: nenhuma
    source: FR1.6; FR5.1; AC1.3.5

  # BR3 — Divisão e congelamento (IncomeSplit)
  - id: BR3.1
    statement: A renda de um membro na Divisão passa a usar o valor da fonte no mês com o ajuste (BR1.5).
    category: calculation
    applies_to: app.person_month_incomes
    trigger: calcular a Divisão do mês ou congelar
    logic: renda do membro = soma de BR1.5 sobre as fontes da pessoa do vínculo; entradas avulsas nunca entram; o resto de U1 (consentimento, visibilidade, cotas, desempate) não muda, salvo a renda zero (BR3.6)
    violation: nenhuma
    source: FR5.1; contrato 11
  - id: BR3.6
    statement: Um membro com fonte vigente no mês e renda zero (todas as fontes ajustadas para zero) está pronto e fica com 0% naquele mês; a Divisão só espera pela renda quando o membro não tem fonte vigente ou quando a renda de todos soma zero.
    category: calculation
    applies_to: app.month_split; app.freeze_split_on_exit; app.person_month_incomes
    trigger: calcular a Divisão ou congelar um mês em que algum membro tem renda zero
    logic: 'membro pronto = tem pelo menos uma fonte vigente no mês E consentiu (FR5.3); SE todos os membros estão prontos E a soma das rendas for maior que zero ENTÃO calcula as proporções, e quem tem renda zero fica com 0% e cota zero; SE todos estão prontos e a soma é zero ENTÃO "esperando", com o motivo no-income para cada membro; o congelamento segue a mesma regra (não congela um mês com soma zero); app.person_month_incomes passa a devolver também se a pessoa tem fonte vigente no mês, sem expor quantas'
    violation: nenhuma
    source: FR5.3; FR1.3; AC1.3.3
  - id: BR3.2
    statement: Ajustar ou desfazer um ajuste muda a Divisão daquele mês em todo organizador onde o mês não está congelado.
    category: calculation
    applies_to: app.month_split
    trigger: ler a Divisão depois de um ajuste
    logic: a Divisão de mês aberto é calculada na leitura, a partir da renda atual; nada é gravado na Divisão quando a renda muda
    violation: nenhuma
    source: FR5.5; AC1.3.6
  - id: BR3.3
    statement: Um mês congelado não muda com ajustes posteriores, e a parte da pessoa nos gastos Divididos daquele mês vem das cotas congeladas.
    category: constraint
    applies_to: SplitSnapshot
    trigger: ajustar um mês congelado; ler a Divisão ou a parte da pessoa num mês congelado
    logic: SE o mês está congelado no organizador ENTÃO a Divisão devolve as proporções e cotas guardadas, sem ler renda (regra 2.6 de U1)
    violation: nenhuma
    source: FR5.6; FR7.6; AC1.3.7; AC1.3.8
  - id: BR3.4
    statement: O congelamento usa a renda do mês com os ajustes daquele momento.
    category: policy
    applies_to: app.freeze_split_on_exit
    trigger: um membro sai, é removido, exclui a conta ou retira o consentimento
    logic: igual à regra 2.7 de U1, com a renda de BR3.1 e a prontidão de BR3.6; guarda proporções e cotas, nunca renda nem ajuste
    violation: as recusas de regra 2.7 de U1 não mudam
    source: FR5.6; contrato 11
  - id: BR3.5
    statement: R4 diz quais Divisões o ajuste muda e quais estão congeladas, sem mostrar renda de ninguém.
    category: authorization
    applies_to: app.my_month_split_targets
    trigger: abrir R4 num mês
    logic: 'função restrita nova, acréscimo de U2 ao contrato 11: app.my_month_split_targets(p_month date) returns table(organizer_id uuid, organizer_name text, frozen boolean); security definer, search_path vazio, execute só para authenticated; 42501 sem auth.uid(); devolve uma linha por organizador compartilhado em que o chamador tem vínculo ativo e consentimento e cujo mês de criação é anterior ou igual a p_month; frozen diz se o mês está congelado nele; nunca devolve renda, proporção, cota, outros membros nem organizador sem consentimento; meses congelados em organizadores de que a pessoa já saiu não aparecem, porque a renda dela não muda nada lá (BR1.6 continua aceitando o ajuste)'
    violation: 42501 sem chamador
    source: FR5.5; FR5.6; R4 (recalc-warning, frozen-note)

  # BR4 — Privacidade e exclusão
  - id: BR4.1
    statement: Ajustes e entradas avulsas são lidos e mudados só pela própria pessoa.
    category: authorization
    applies_to: IncomeSourceAdjustment; OneOffIncome
    trigger: qualquer leitura ou escrita
    logic: RLS ligada e forçada nas duas tabelas; ajuste só quando a fonte é de auth.uid(); entrada avulsa só quando personId = auth.uid(); a porta nunca devolve renda de outra pessoa
    violation: NOT_FOUND na porta; nenhuma linha devolvida no banco
    source: FR17.1; AC7.1.1; AC7.1.2
  - id: BR4.2
    statement: Os registros das ações de U2 levam só o código e o resultado, nunca valor, nome de fonte, descrição ou identificador de pessoa.
    category: policy
    applies_to: registrador
    trigger: ajustar, desfazer, lançar ou excluir entrada avulsa
    logic: códigos income_source.adjust, income_source.clear_adjustment, income_one_off.add e income_one_off.remove, com o mesmo formato de U1; o registrador aceita o prefixo income_one_off
    violation: nenhuma
    source: FR17.1; AC7.1.4
  - id: BR4.3
    statement: Excluir a conta apaga os ajustes e as entradas avulsas da pessoa, junto com as fontes.
    category: policy
    applies_to: app.delete_my_income_on_account_deletion
    trigger: AccountDeleted
    logic: a função do contrato 15 apaga, só de auth.uid() e só com app.account_deleting ligado, primeiro as entradas avulsas e os ajustes, depois os valores e as fontes
    violation: 42501 fora da exclusão de conta
    source: FR17.3; AC7.2.1; contrato 15
  - id: BR4.4
    statement: A exclusão de conta é tudo ou nada.
    category: constraint
    applies_to: AccountDeleted
    trigger: uma falha no meio da exclusão
    logic: igual a regra 5.5 de U1; as tabelas novas entram na mesma transação
    violation: tudo é desfeito
    source: FR17.3; AC7.2.3

  # BR5 — Telas (WebApp)
  - id: BR5.1
    statement: Até U4, as entradas do mês abrem em Perfil > Rendimentos, numa seção com seletor de mês.
    category: policy
    applies_to: Perfil > Rendimentos
    trigger: abrir Perfil > Rendimentos
    logic: a seção "Entradas do mês" mostra o mês atual, com navegação para meses anteriores até 2000-01 e sem mês futuro; [Abrir] abre R4 naquele mês; em U4 o painel abre o mesmo R4
    violation: nenhuma
    source: Q4; R4
  - id: BR5.2
    statement: R4 mostra cada fonte vigente no mês com o valor padrão e o valor do mês, marca "ajustado" e oferece "Voltar ao padrão".
    category: policy
    applies_to: MonthIncomeDialog
    trigger: abrir R4
    logic: uma linha por fonte que vale no mês (BR1.5); sem fontes, o estado vazio leva para as fontes; as entradas avulsas do mês aparecem com [Excluir]; [+ Entrada avulsa] abre R5 com a data no mês
    violation: nenhuma
    source: FR1.3; FR1.6; R4; AC1.3.4
  - id: BR5.3
    statement: Antes de salvar, R4 avisa o efeito do ajuste nas Divisões.
    category: policy
    applies_to: MonthIncomeDialog
    trigger: mudar o valor de um mês em R4
    logic: para cada organizador de BR3.5, o texto "A Divisão de [mês] da [organizador] será recalculada." ou "A Divisão de [mês] da [organizador] está congelada e não muda."; quando o salvar deixa a renda do mês da pessoa em zero, acrescenta "Com renda zero em [mês], você fica com 0% nas Divisões desse mês."; os avisos ficam ligados ao botão Salvar
    violation: nenhuma
    source: FR5.5; FR5.6; R4
```

## Resumo

| ID | Regra | Tipo | Origem |
|---|---|---|---|
| BR1.1 | Ajuste de R$ 0,00 a R$ 9.999.999,99 | validação | FR1.3 |
| BR1.2 | Só meses em que a fonte vale, até o atual | validação | FR1.3, Q2 |
| BR1.3 | Ajustar de novo substitui | política | FR1.3 |
| BR1.4 | Desfazer volta ao padrão | política | FR1.3 |
| BR1.5 | Valor do mês: ajuste ou padrão | cálculo | FR1.3 |
| BR1.6 | Ajuste em mês congelado é aceito | política | FR5.6, Q1 |
| BR1.7 | Ajuste toma a trava da pessoa | restrição | FR5.6 |
| BR1.8 | Salvar R4 é tudo ou nada | restrição | FR1.3, FR5.6 |
| BR1.9 | Valor igual ao padrão não é ajuste | política | FR1.3 |
| BR1.10 | Encerrar apaga ajustes depois do fim | política | FR1.3, FR1.5 |
| BR2.1 | Data da avulsa de 2000-01-01 até hoje | validação | FR1.6, Q3 |
| BR2.2 | Valor da avulsa de R$ 0,01 a R$ 9.999.999,99 | validação | FR1.6 |
| BR2.3 | Descrição de 1 a 140 caracteres | validação | FR1.6 |
| BR2.4 | Envio repetido grava uma vez | restrição | contrato 1 |
| BR2.5 | Sem edição; excluir e lançar de novo | política | Q3 |
| BR2.6 | Avulsa soma no saldo, nunca na Divisão | cálculo | FR1.6, FR5.1 |
| BR3.1 | Divisão usa o valor com ajuste | cálculo | FR5.1 |
| BR3.2 | Ajuste muda a Divisão de mês aberto | cálculo | FR5.5 |
| BR3.3 | Mês congelado não muda; cotas congeladas | restrição | FR5.6, FR7.6 |
| BR3.4 | Congelamento lê os ajustes | política | FR5.6 |
| BR3.5 | Divisões afetadas sem renda de ninguém (função nova) | autorização | FR5.5, FR5.6 |
| BR3.6 | Renda zero: pronto com 0%; espera só sem fonte ou com soma zero | cálculo | FR5.3, FR1.3 |
| BR4.1 | Ajustes e avulsas só da própria pessoa | autorização | FR17.1 |
| BR4.2 | Logs só com códigos | política | FR17.1 |
| BR4.3 | Exclusão de conta apaga ajustes e avulsas | política | FR17.3 |
| BR4.4 | Exclusão tudo ou nada | restrição | FR17.3 |
| BR5.1 | Entradas do mês no Perfil até U4 | política | Q4 |
| BR5.2 | Conteúdo de R4 | política | FR1.3, FR1.6 |
| BR5.3 | Avisos de recálculo e congelamento | política | FR5.5, FR5.6 |

**Mudanças de contrato que U2 faz no mesmo trabalho** (tarefas obrigatórias do plano de código de U2):
- **Contrato 1 (Q1):** em `contract-summary.md`, o comentário de `adjustMonth` perde "CONFLICT when the month is frozen in a split the caller takes part in", e a lista de falhas perde "CONFLICT para o ajuste de um mês congelado". O cabeçalho de `src/personal-income/contracts/personal-income-port.v1.ts` muda igual. O ajuste é aceito e a Divisão congelada não muda (BR1.6). Entra também `saveMonthIncome(month, lines)`, que aplica as linhas de R4 numa transação (BR1.8).
- **Contrato 11:** acrescenta `app.my_month_split_targets` (BR3.5), muda a prontidão para a de BR3.6 e diz que `app.person_month_incomes` usa os ajustes e informa se a pessoa tem fonte vigente.
- **Contrato 15:** `app.delete_my_income_on_account_deletion` apaga também ajustes e entradas avulsas (BR4.3).
