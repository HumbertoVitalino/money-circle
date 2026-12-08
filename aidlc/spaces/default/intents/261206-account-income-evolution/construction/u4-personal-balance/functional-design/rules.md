# Regras de negócio — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR2, FR3, FR4.3, FR6.4 a FR6.6, FR7, FR8, FR9, FR17, NFR1, NFR3, NFR6, NFR7 e NFR9, com as premissas da Divisão em espera, do organizador com um só membro e do patrimônio não negativo;
- `inception/user-stories/stories.md` (stories): US1.4, US3.1 a US3.5 e a parte de U4 em US7.1 e US7.2;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components) e `decisions.md`: ADR-012 e ADR-016;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 3, 4, 5, 10 e 15;
- `inception/refined-mockups/mockups.md`: R1, R2, R3, R6, R7 e R8;
- respostas Q1 a Q5 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade das regras de U4. As regras de U1 a U3 (fontes, ajustes, Divisão, "de quem é" e confirmação) continuam valendo; U4 só as lê.

```yaml
rules:
  # BR1 — Patrimônio informado (PersonalBalance)
  - id: BR1.1
    statement: O patrimônio é um valor em centavos inteiros, de zero a R$ 99.999.999,99, nunca negativo.
    category: validation
    applies_to: StartingWealth.amountCents
    trigger: informar ou mudar o patrimônio
    logic: SE o valor não é inteiro, é negativo ou passa de 9.999.999.999 centavos ENTÃO recusa; zero é aceito
    violation: VALIDATION no campo; negativo mostra "O patrimônio não pode ser negativo. Lance dívidas como gastos." e mantém o que foi digitado
    source: FR2.1; premissa do patrimônio; AC1.4.5; AC1.4.7
  - id: BR1.2
    statement: O saldo começa no mês em que o patrimônio é informado pela primeira vez, e esse mês nunca muda.
    category: constraint
    applies_to: StartingWealth.startMonth
    trigger: primeira gravação do patrimônio
    logic: SE a pessoa ainda não tem patrimônio ENTÃO startMonth é o mês atual (America/Sao_Paulo); SE já tem ENTÃO a gravação muda só o valor
    violation: não se aplica; a tela não oferece campo de mês (R3)
    source: FR2.2; R3
  - id: BR1.3
    statement: Um mês antes do início não tem saldo e mostra o mês de início, nunca R$ 0,00.
    category: policy
    applies_to: MonthBalance
    trigger: abrir no painel um mês anterior a startMonth
    logic: SE month < startMonth ENTÃO o bloco de saldo mostra "Seu saldo começa em [mês de início]." no lugar dos valores; os outros blocos do painel continuam mostrando os gastos daquele mês
    violation: não se aplica
    source: FR2.2; AC1.4.4; R1
  - id: BR1.4
    statement: Mudar o valor do patrimônio muda o saldo de todos os meses desde o início, pela mesma diferença.
    category: calculation
    applies_to: MonthBalance.openingCents, MonthBalance.closingCents
    trigger: mudar o patrimônio
    logic: o saldo anterior do startMonth é sempre o valor atual do patrimônio; como cada mês parte do final do anterior (BR4.2), todo saldo desde o início muda pela diferença; o formulário avisa isso antes de salvar
    violation: não se aplica
    source: FR2.3; AC1.4.6; R3

  # BR2 — Aceite, boas-vindas e "Fazer depois" (Account, WebApp)
  - id: BR2.1
    statement: Depois de entrar, quem não tem fonte nem patrimônio e nunca escolheu "Fazer depois" vê as boas-vindas.
    category: policy
    applies_to: UserProfile.welcomeDeferredAt
    trigger: entrar no produto, numa conta nova ou já existente
    logic: SE a pessoa não tem nenhuma fonte (aberta ou encerrada) E não tem patrimônio E welcomeDeferredAt é vazio ENTÃO o destino depois de entrar é a tela de boas-vindas; SENÃO é o painel
    violation: não se aplica
    source: FR3.1; AC1.4.1; R2
  - id: BR2.2
    statement: O aceite de textos legais novos vem antes das boas-vindas e de qualquer outra tela.
    category: policy
    applies_to: PolicyAcceptance
    trigger: entrar com uma versão de textos legais ainda não aceita
    logic: SE a pessoa precisa aceitar a versão atual ENTÃO ela vai primeiro ao aceite; só depois dele valem BR2.1 e BR5.1
    violation: não se aplica
    source: FR3.3; AC1.4.3; R2
  - id: BR2.3
    statement: Nas boas-vindas, "Configurar rendimentos" leva a Perfil > Rendimentos e patrimônio, e "Fazer depois" grava a marca e leva ao painel.
    category: policy
    applies_to: UserProfile.welcomeDeferredAt
    trigger: tocar uma das duas ações das boas-vindas
    logic: SE "Fazer depois" ENTÃO grava welcomeDeferredAt (uma vez; tocar de novo não muda a data) e abre o painel; SE "Configurar rendimentos" ENTÃO abre R3 sem gravar a marca
    violation: falha ao gravar a marca mostra [Tentar de novo] e mantém a pessoa nas boas-vindas
    source: FR3.2; R2
  - id: BR2.4
    statement: Sem fonte e sem patrimônio, o painel mostra um estado vazio que leva às boas-vindas, e o item de rendimentos do Perfil leva a R3.
    category: policy
    applies_to: MonthBalance
    trigger: abrir o painel sem fonte e sem patrimônio
    logic: SE a pessoa não tem fonte nem patrimônio ENTÃO o bloco de saldo diz "Informe seus rendimentos e seu patrimônio para ver o saldo do mês" com [Começar], que abre as boas-vindas; SE tem fonte mas não tem patrimônio ENTÃO o bloco diz "Informe seu patrimônio para ver o saldo do mês" com [Informar], que abre R3
    violation: não se aplica
    source: FR8.9; FR3.2; AC1.4.2; R1

  # BR3 — Minha parte nas saídas (PersonalBalance; regra por gasto do Ledger)
  - id: BR3.1
    statement: Cada gasto conta para a pessoa inteiro, pela cota da Divisão ou zero, pela regra do Ledger.
    category: calculation
    applies_to: MyShareLine
    trigger: calcular a minha parte de um mês
    logic: >
      inteiro: gasto do Pessoal da pessoa, Só minha que ela lançou, Só de [nome] que a nomeia e que
      ela confirmou. Pela cota: Dividida (BR3.2). Zero: aguardando, recusado, Só minha de outra
      pessoa, Só de [nome] de outra pessoa. A regra é a mesma no Ledger (TypeScript e banco), com
      teste de equivalência (contrato 2, ShareInputV2.rule)
    violation: não se aplica
    source: FR7.3; FR6.2 a FR6.5; AC3.1.3; ADR-012
  - id: BR3.2
    statement: A cota da pessoa nos gastos Divididos de um organizador num mês vem da Divisão daquele mês.
    category: calculation
    applies_to: MyShareLine
    trigger: calcular a minha parte de um organizador compartilhado num mês
    logic: >
      A situação é a primeira que vale, nesta ordem. (1) Congelado: a cota é a guardada no
      congelamento (FR7.6). (2) Menos de 2 membros ativos hoje: a cota é 100% do total Dividido do
      mês, sem espera e sem parcial, mesmo que a única pessoa ainda não tenha renda ou consentimento
      (premissa). (3) Espera: a cota não entra (zero) e o mês fica parcial (BR4.3). (4) Completo: a
      cota é a da Divisão calculada. Um total Dividido zero dá cota zero. A porta do IncomeSplit
      (contrato 3) já devolve a situação nessa ordem: ela converte a espera de um organizador com um
      só membro ativo em `no-split`, que quer dizer "menos de 2 membros ativos"
    violation: não se aplica
    source: FR6.2; FR7.6; premissa da Divisão em espera; premissa do organizador com um só membro; AC3.1.6
  - id: BR3.3
    statement: Num organizador de que a pessoa saiu, contam só os meses até o mês da saída.
    category: calculation
    applies_to: MyShareLine
    trigger: calcular a minha parte de um mês num organizador em que a participação da pessoa terminou
    logic: >
      SE o mês é posterior ao mês da saída ENTÃO nada conta. SE é o mês da saída ou anterior ENTÃO
      os gastos inteiros dela (BR3.1) contam 100%; a cota dos Divididos conta só num mês congelado,
      pela cota guardada. Num mês não congelado que tem gasto Dividido (a Divisão esperava na saída,
      ou é o mês da saída, que não está fechado), a cota é zero e o mês fica parcial com o motivo
      left-unsettled: "A Divisão da Casa de março não fechou antes da sua saída. Sua cota nos gastos
      divididos desse mês não entrou." Esse motivo não some, porque aquela Divisão não terá mais a
      cota dela, e se propaga aos meses seguintes como os outros (BR4.3)
    violation: não se aplica
    source: FR7.3; FR7.6; premissa da Divisão em espera; Q5
  - id: BR3.4
    statement: Um organizador apagado sai do saldo inteiro.
    category: policy
    applies_to: MyShareLine
    trigger: um organizador da pessoa é apagado
    logic: os gastos dele deixam de existir, então nenhum mês conta nada dele; o saldo dos meses afetados muda na próxima abertura (BR4.5)
    violation: não se aplica
    source: Q5; NFR9
  - id: BR3.5
    statement: Um gasto conta no mês que o Ledger informa para ele.
    category: calculation
    applies_to: MyShareLine.month
    trigger: somar a minha parte por mês
    logic: o mês de cada gasto é o mês que o Ledger devolve (ShareInputV2.month); até U5 é o mês da data do gasto, e U5 passa a devolver o mês da fatura nas compras no cartão, sem mudar esta regra
    violation: não se aplica
    source: FR7.3; contrato 2; contrato 5
  - id: BR3.6
    statement: A cota de um organizador num mês é distribuída em dois níveis, primeiro pelas categorias e depois, dentro de cada categoria, pelos gastos Divididos dela, sempre pelo maior resto; por organizador, por categoria e por gasto fecham juntos ao centavo.
    category: calculation
    applies_to: MyShareLine.myShareCents, MonthExpenseLine.myValueCents
    trigger: montar a minha parte por categoria ou por gasto
    logic: >
      Nível 1: cada categoria recebe o piso de cota × valor Dividido dela ÷ total Dividido; os
      centavos que faltam vão, um a um, para os maiores restos; empate vai para a categoria de menor
      identificador. Nível 2: a parte de cada categoria é distribuída do mesmo jeito pelos gastos
      Divididos dela; empate vai para o gasto mais antigo e, empatado, de menor identificador. A
      distribuição usa todos os gastos Divididos do organizador no mês, antes de qualquer página ou
      filtro. Assim a soma dos gastos de uma categoria é a parte da categoria, e a soma das
      categorias é a cota (NFR3). Teste: com cota 100 e três gastos Divididos de 100 (dois de
      Mercado, um de Saúde), Mercado recebe 67 e os dois gastos de Mercado somam 67
    violation: não se aplica
    source: FR8.3; FR8.4; FR8.5; NFR3
  - id: BR3.7
    statement: Uma cota congelada sem gasto Dividido que a receba fica numa linha própria, sem categoria.
    category: calculation
    applies_to: MyShareLine.categoryId
    trigger: um mês congelado cuja cota guardada é maior que zero, mas cujos gastos Divididos foram apagados depois do congelamento
    logic: SE a cota é maior que zero E o total Dividido atual é zero ENTÃO a cota vai para uma linha "Divisão congelada" sem categoria, para que o organizador e o topo continuem fechando
    violation: não se aplica
    source: FR7.6; FR8.3; NFR3
  - id: BR3.8
    statement: A minha parte nas saídas de um mês é a soma da minha parte em todos os organizadores.
    category: calculation
    applies_to: MonthBalance.myExpensesCents
    trigger: calcular o saldo de um mês
    logic: minha parte de um organizador = soma dos gastos inteiros + cota (BR3.2, BR3.3); minha parte nas saídas = soma de todos os organizadores da pessoa, os atuais e os deixados (BR3.3)
    violation: não se aplica
    source: FR7.3; FR8.3; AC3.1.3; AC3.3.2

  # BR4 — Saldo do mês e saldo acumulado (PersonalBalance)
  - id: BR4.1
    statement: Saldo final = saldo anterior + entradas − minha parte nas saídas − aplicações + resgates.
    category: calculation
    applies_to: MonthBalance.closingCents
    trigger: calcular o saldo de um mês desde o início
    logic: >
      entradas = total do mês do PersonalIncome (fontes com ajustes mais entradas avulsas, FR7.2);
      aplicações e resgates valem zero até U6. Toda soma é em inteiros; uma soma fora do inteiro
      seguro é recusada como erro, nunca arredondada
    violation: erro de cálculo vira falha do bloco de saldo, com [Tentar de novo]
    source: FR7.1; FR7.2; NFR3; AC3.1.1; AC1.4.5
  - id: BR4.2
    statement: O saldo anterior do mês de início é o patrimônio; o de cada mês seguinte é o saldo final do mês anterior.
    category: calculation
    applies_to: MonthBalance.openingCents
    trigger: calcular o saldo de um mês depois do início
    logic: o cálculo percorre os meses do startMonth até o mês pedido, levando o final de um para o anterior do seguinte
    violation: não se aplica
    source: FR7.1; FR2.2; AC3.1.2
  - id: BR4.3
    statement: Um mês é "parcial" quando a Divisão de um organizador espera naquele mês ou quando um mês anterior desde o início é parcial.
    category: calculation
    applies_to: MonthBalance.partial
    trigger: calcular o saldo de um mês
    logic: >
      SE num organizador em que a pessoa é membro ativo a Divisão do mês espera (BR3.2, situação 3)
      E o mês tem gasto Dividido ENTÃO o mês recebe (organizador, mês, split-waiting). SE num
      organizador deixado o mês não congelado tem gasto Dividido ENTÃO o mês recebe (organizador,
      mês, left-unsettled) (BR3.3). SE algum mês do startMonth ao mês anterior é parcial ENTÃO o mês
      recebe (organizador, mês de origem, earlier-month-partial) para cada origem (Q1). O título vira
      "Saldo do mês (parcial)" e cada item vira uma linha: "A Divisão da Casa espera a renda de Ana.
      Sua cota nos gastos divididos da Casa ainda não entrou.", o texto de BR3.3, ou "O saldo
      anterior ainda não conta a sua cota de dezembro na Casa." Até 3 linhas e "e mais N"
    violation: não se aplica
    source: FR7.3; premissa da Divisão em espera; AC3.1.6; NFR9; Q1
  - id: BR4.4
    statement: Um saldo negativo aparece com o sinal de menos e a palavra "negativo", e não bloqueia nada.
    category: policy
    applies_to: MonthBalance.closingCents
    trigger: mostrar um saldo anterior ou final abaixo de zero
    logic: SE o valor é negativo ENTÃO mostra "−R$ 350,00 (negativo)" com o token de destaque; registrar e editar gastos continuam liberados
    violation: não se aplica
    source: FR7.4; NFR6; AC3.1.5
  - id: BR4.5
    statement: O saldo é calculado a cada leitura, então mudar qualquer dado de um mês passado aparece naquele mês e nos seguintes na próxima abertura.
    category: policy
    applies_to: MonthBalance
    trigger: mudar um gasto, uma entrada, uma fonte, um ajuste, o patrimônio ou "de quem é" de um mês passado
    logic: nenhum saldo é guardado em U4; cada abertura recalcula do startMonth ao mês pedido, então a mudança feita por qualquer pessoa já aparece para todas as afetadas. Se o teste de desempenho do ADR-012 passar do critério, um resumo guardado por mês, invalidado a partir do mês mudado, entra sem mudar esta regra
    violation: não se aplica
    source: FR7.5; FR2.3; NFR9; AC3.2.1; AC3.2.2; AC3.2.3; ADR-012
  - id: BR4.6
    statement: Sem patrimônio não há saldo; o painel continua mostrando os gastos.
    category: policy
    applies_to: MonthBalance
    trigger: abrir o painel sem patrimônio informado
    logic: SE não há patrimônio ENTÃO a leitura do saldo responde NOT_FOUND (contrato 5) e o bloco segue BR2.4; os blocos de organizador, categoria e lista não dependem do patrimônio
    violation: não se aplica
    source: FR2.2; FR8.9

  # BR5 — Painel geral e lista do mês (PersonalBalance, WebApp)
  - id: BR5.1
    statement: Depois do aceite e das boas-vindas, a primeira tela é o painel geral.
    category: policy
    applies_to: WebApp
    trigger: entrar no produto, ou abrir o endereço raiz
    logic: o destino depois de entrar passa a ser o painel, no mês atual (respeitando BR2.2 e BR2.1); o organizador continua aberto por "Gastos por organizador"
    violation: não se aplica
    source: FR8.1; AC3.3.1
  - id: BR5.2
    statement: "Gastos por organizador" tem uma linha por organizador da pessoa no mês, com a minha parte, e a linha Soma repete a minha parte nas saídas do topo.
    category: calculation
    applies_to: MyShareLine
    trigger: abrir o painel num mês
    logic: >
      uma linha por organizador em que a pessoa é membro ativo, mais os deixados com minha parte
      maior que zero no mês (BR3.3); rótulo "minha parte"; ordem pela minha parte, da maior para a
      menor, e pelo nome; os 5 primeiros e [Ver todos]; a Soma é exatamente myExpensesCents
    violation: não se aplica
    source: FR8.3; AC3.3.2; R1
  - id: BR5.3
    statement: "Gastos por categoria" junta as categorias de mesmo nome de todos os organizadores, sem diferenciar maiúsculas, minúsculas e acentos.
    category: calculation
    applies_to: MyShareLine
    trigger: abrir o painel num mês
    logic: >
      a junção roda no domínio do PersonalBalance, com os nomes que a porta do Categories devolve
      para os identificadores das linhas. A chave de cada nome é: tirar espaços das pontas, juntar
      espaços repetidos, decompor os acentos e tirá-los, e passar para minúsculas ("  Mercádo " e
      "mercado" dão "mercado"). As linhas de mesma chave somam a minha parte; o nome mostrado é o
      da categoria com maior parte (empate: o primeiro em ordem alfabética); a linha "Divisão
      congelada" (BR3.7) fica no fim; os 5 maiores e [Ver todas]. A minha parte de um organizador
      deixado (BR3.3) não é separada por categoria: ela entra como uma linha própria "[Organizador]
      (você saiu)", sem categoria, porque a pessoa não lê mais as categorias dele; é a mesma linha de
      resumo da lista do mês (BR5.4), e por isso fica fora do filtro de categoria de R6 (BR5.5)
    violation: não se aplica
    source: FR8.4; AC3.3.3; Q2
  - id: BR5.4
    statement: A lista do mês mostra todos os gastos dos organizadores da pessoa, cada um com organizador, categoria, de quem é e o valor que conta para ela.
    category: calculation
    applies_to: MonthExpenseLine
    trigger: abrir "Gastos do mês" no painel ou R6
    logic: >
      uma linha por gasto do mês de cada organizador em que a pessoa é membro ativo (Q3), da data
      mais recente para a mais antiga. O valor: inteiro nos gastos que são dela; a parte distribuída
      (BR3.6) nos Divididos, com "Dividida, minha parte"; zero e sem sinal de menos nos que não
      contam, com a marca em texto ("Só da Ana", "aguardando sua confirmação", "aguardando
      confirmação de Ana", "recusado por Ana", "Dividida, a Divisão ainda espera"). Um organizador
      deixado com minha parte no mês vira uma linha de resumo "Casa (você saiu em março): minha
      parte", sem os gastos. As linhas somam a minha parte nas saídas do topo. O valor de cada linha
      vem da distribuição de BR3.6 sobre o mês inteiro; a tela pode mostrar a lista em páginas de 50,
      e a página nunca muda o valor de uma linha. O painel mostra as 5 mais recentes e [Ver todos]
    violation: não se aplica
    source: FR8.5; FR6.4; AC3.3.4; Q3; Q5; R1; R6
  - id: BR5.5
    statement: R6 filtra por organizador e por categoria, e o rodapé dá a minha parte do filtro.
    category: calculation
    applies_to: MonthExpenseLine
    trigger: escolher um filtro em R6
    logic: o filtro de categoria usa a mesma chave de nome de BR5.3; o rodapé diz "Minha parte nas saídas" sem filtro ou "Minha parte em [filtro]" com filtro, somando myValueCents das linhas filtradas, e por BR3.6 o rodapé filtrado por uma categoria é igual à linha dela em "Gastos por categoria" (teste, também com um organizador deixado no mês); a linha de resumo de um organizador deixado só aparece sem filtro ou com o filtro dele; um filtro sem linhas mostra "Nenhum gasto de [filtro] em [mês]" com [Limpar filtros]
    violation: não se aplica
    source: FR8.5; R6
  - id: BR5.6
    statement: O painel navega entre meses, do mês atual para trás, e todos os blocos acompanham o mês escolhido.
    category: policy
    applies_to: WebApp
    trigger: tocar o mês anterior ou o próximo
    logic: o mesmo limite do seletor de mês de hoje (sem meses futuros); o topo, os blocos, a lista e o atalho de entradas passam ao mês escolhido
    violation: não se aplica
    source: FR8.7; AC3.3.5
  - id: BR5.7
    statement: O botão "Entradas do mês" abre o diálogo de entradas do mês escolhido.
    category: policy
    applies_to: WebApp
    trigger: tocar "Entradas do mês" no bloco de saldo
    logic: abre o diálogo de U2 (R4) no mês do painel, com a entrada avulsa (R5); salvar recalcula o bloco de saldo
    violation: as do diálogo de U2
    source: FR8.7; R1; R4; R5
  - id: BR5.8
    statement: Os blocos de cartões, investimentos e VR/VA não aparecem até as fatias deles serem entregues.
    category: policy
    applies_to: WebApp
    trigger: abrir o painel com só a fatia 1 entregue
    logic: o painel termina em "Gastos do mês"; cada bloco futuro entra pela sua unidade, sem mudar os blocos de U4
    violation: não se aplica
    source: FR8.8; AC3.3.6

  # BR6 — Pendências (WebApp, a partir de Ledger e IncomeSplit)
  - id: BR6.1
    statement: Os gastos esperando a confirmação da pessoa aparecem nas Pendências com organizador, valor, quem lançou e a data, e ela confirma ou recusa dali.
    category: policy
    applies_to: PendingItem
    trigger: abrir as Pendências com gasto esperando a pessoa
    logic: a lista vem do Ledger (gastos que a nomeiam e esperam); [Confirmar] e [Recusar] usam as mesmas ações de U3, com a confirmação curta antes de recusar; uma compra parcelada mostra "3 parcelas de R$ 200,00"; o resultado é anunciado ("Gasto confirmado.")
    violation: as de U3 (CONFLICT quando o gasto mudou: a lista recarrega e diz o que mudou)
    source: FR8.6; FR6.5; AC3.4.1; R7
  - id: BR6.2
    statement: Os gastos que a pessoa lançou e foram recusados aparecem nas Pendências até ela decidir.
    category: policy
    applies_to: PendingItem
    trigger: abrir as Pendências com gasto recusado lançado pela pessoa
    logic: a lista vem do Ledger; [Fica só minha], [Dividir] e [Apagar] usam as ações de U3; apagar pede confirmação
    violation: as de U3
    source: FR8.6; FR6.5; FR6.6; R7
  - id: BR6.3
    statement: As Divisões que esperam algo da própria pessoa aparecem nas Pendências e levam ao que resolver.
    category: policy
    applies_to: PendingItem
    trigger: abrir as Pendências
    logic: >
      um item por organizador em que a Divisão espera a renda ou o consentimento da pessoa: no mês
      atual sempre; nos meses passados, do início do saldo (ou do mês atual, sem patrimônio) em
      diante, só nos que têm gasto Dividido (Q4). O texto diz o que falta e em que meses ("Casa:
      falta a sua renda em novembro e dezembro"). Falta de renda leva a Perfil > Rendimentos;
      falta de consentimento abre a Divisão do organizador. Esperas por outro membro não entram
      (elas aparecem só como "parcial", BR4.3)
    violation: não se aplica
    source: FR8.6; AC3.4.3; Q4; R7
  - id: BR6.4
    statement: Toda pendência é identificada por texto, nunca só pela cor.
    category: policy
    applies_to: PendingItem
    trigger: mostrar uma pendência no painel ou nas Pendências
    logic: cada seção tem título em texto e cada item diz o que espera; o bloco do painel conta em texto ("1 gasto para você confirmar")
    violation: não se aplica
    source: NFR6; AC3.4.4
  - id: BR6.5
    statement: Na lista do organizador, o gasto esperando continua com a marca de quem precisa responder.
    category: policy
    applies_to: WebApp
    trigger: quem lançou abre o organizador com um gasto Só de [nome] esperando
    logic: a marca de U3 ("aguardando confirmação de Ana") continua na lista do organizador, que U4 não muda
    violation: não se aplica
    source: FR6.6; AC3.4.2
  - id: BR6.6
    statement: O bloco de Pendências do painel só aparece quando há alguma pendência.
    category: policy
    applies_to: WebApp
    trigger: abrir o painel
    logic: SE há pelo menos um item de BR6.1 a BR6.3 ENTÃO o bloco mostra a contagem de cada tipo em texto e [Ver pendências]; SENÃO o bloco não aparece; a tela de Pendências vazia diz "Nada esperando por você." com [Voltar ao painel]. As listas de para confirmar e de recusados vêm do Ledger com no máximo 100 itens cada (NFR1.22 de U3); quando uma chega a 100, a contagem diz "100 ou mais" e a tela diz "Mostrando os 100 mais recentes"
    violation: não se aplica
    source: FR8.6; R1; R7

  # BR7 — Topo do organizador e MonthlyOverview
  - id: BR7.1
    statement: O topo de um organizador compartilhado mostra o total de saídas do mês e a minha parte.
    category: calculation
    applies_to: MonthlyOverview, MyShareLine
    trigger: abrir um organizador compartilhado num mês
    logic: total de saídas = soma dos gastos do mês sem os aguardando e os recusados (MonthlyOverview); minha parte = a minha parte daquele organizador e mês (BR3.8), vinda do PersonalBalance; SE a Divisão espera ENTÃO o rótulo vira "Minha parte (parcial)" com "Sua cota nos gastos divididos ainda não entrou."
    violation: não se aplica
    source: FR4.3; FR9.1; AC3.5.1; R8
  - id: BR7.2
    statement: O topo do Pessoal mostra só o total de saídas do mês.
    category: policy
    applies_to: MonthlyOverview
    trigger: abrir o Pessoal
    logic: o topo mostra "Saídas do mês" e nada de minha parte, porque é tudo da pessoa
    violation: não se aplica
    source: FR9.2; AC3.5.2
  - id: BR7.3
    statement: Nenhum organizador mostra mais "entradas menos gastos", nem no topo, nem no seletor de organizadores, nem no resumo.
    category: policy
    applies_to: MonthlyOverview
    trigger: abrir um organizador, o seletor ou o resumo
    logic: o saldo do organizador sai; o seletor de organizadores mostra as saídas do mês de cada um; o resumo mostra só saídas
    violation: não se aplica
    source: FR4.3; AC3.5.3
  - id: BR7.4
    statement: Quando há gastos aguardando ou recusados no mês, uma linha abaixo do topo diz quanto ficou fora do total.
    category: calculation
    applies_to: MonthlyOverview
    trigger: abrir um organizador compartilhado com gasto aguardando ou recusado no mês
    logic: SE a soma dos aguardando e recusados do mês é maior que zero ENTÃO mostra "R$ 300,00 aguardando confirmação ou recusados, fora do total"
    violation: não se aplica
    source: FR6.4; R8
  - id: BR7.5
    statement: A exportação CSV de um organizador não leva renda, patrimônio, saldo, caixinhas nem benefícios.
    category: constraint
    applies_to: MonthlyOverview
    trigger: exportar o CSV de um organizador
    logic: as colunas continuam as dos gastos; nada do PersonalBalance, do PersonalIncome nem da Divisão entra no arquivo
    violation: não se aplica
    source: FR17.2; AC7.1.3

  # BR8 — Privacidade e exclusão de conta
  - id: BR8.1
    statement: Só a própria pessoa lê e muda o patrimônio dela e lê o saldo dela.
    category: authorization
    applies_to: StartingWealth, MonthBalance
    trigger: qualquer leitura ou gravação do patrimônio ou do saldo
    logic: o patrimônio é isolado por dono no banco (RLS ligada e forçada); o saldo é sempre o de quem chama, sem parâmetro de pessoa; tentar ler ou mudar o de outra pessoa, membro do mesmo organizador ou não, falha como não encontrado
    violation: NOT_FOUND
    source: FR17.1; NFR2; AC7.1.1; ADR-011
  - id: BR8.2
    statement: O saldo e o painel nunca recebem a renda de outro membro.
    category: authorization
    applies_to: MonthBalance, MyShareLine
    trigger: calcular a minha parte de um organizador compartilhado
    logic: o PersonalBalance lê da Divisão só a situação, a proporção e a cota da própria pessoa, e quem falta em texto; nenhum valor de renda de outra pessoa passa pela porta
    violation: não se aplica
    source: FR17.1; FR5.4; ADR-016; contrato 3
  - id: BR8.3
    statement: Logs, eventos e métricas do patrimônio, do saldo e do painel levam só identificadores, nunca valores nem nomes.
    category: constraint
    applies_to: StartingWealth, MonthBalance
    trigger: registrar uma mudança do patrimônio, a marca "Fazer depois" ou uma leitura do painel
    logic: o registro leva o código da ação e os identificadores; nenhum valor em centavos, nome ou email
    violation: não se aplica
    source: NFR7; AC7.1.4
  - id: BR8.4
    statement: Excluir a conta apaga o patrimônio da pessoa na mesma operação de tudo ou nada, na ordem fixa.
    category: policy
    applies_to: StartingWealth
    trigger: AccountDeleted
    logic: o PersonalBalance reage a AccountDeleted depois do Organizers e do PersonalIncome, pela função de exclusão do contrato 15; a marca "Fazer depois" sai com o perfil; uma falha em qualquer passo desfaz tudo
    violation: a exclusão inteira falha e a conta continua como estava
    source: FR17.3; AC7.2.1; AC7.2.3; ADR-018; contrato 15
```

## Resumo das regras

| Grupo | Regras | O que garantem |
|---|---|---|
| BR1 Patrimônio | BR1.1 a BR1.4 | Zero ou mais, nunca negativo; o saldo começa no mês da primeira vez; antes dele, "sem saldo"; mudar o valor muda todos os meses |
| BR2 Boas-vindas | BR2.1 a BR2.4 | Aceite antes; boas-vindas para quem não tem fonte nem patrimônio e não adiou; estado vazio que leva a elas |
| BR3 Minha parte | BR3.1 a BR3.8 | Inteiro, cota ou zero; cota da Divisão (congelada, completa, um só membro, em espera); organizador deixado até a saída; distribuição pelo maior resto |
| BR4 Saldo | BR4.1 a BR4.6 | A fórmula; o anterior é o final do mês anterior; "parcial" que se propaga; negativo com texto; recálculo a cada leitura |
| BR5 Painel | BR5.1 a BR5.8 | Painel como entrada; por organizador somando o topo; categorias juntadas por nome; lista com o valor que conta; filtros; meses; blocos futuros ausentes |
| BR6 Pendências | BR6.1 a BR6.6 | Para confirmar, recusados e esperas que dependem da pessoa; tudo em texto |
| BR7 Topo do organizador | BR7.1 a BR7.5 | Saídas e minha parte; Pessoal só saídas; nunca entradas menos gastos; o que ficou fora do total; CSV sem dados da pessoa |
| BR8 Privacidade | BR8.1 a BR8.4 | Só a pessoa vê o próprio patrimônio e saldo; nenhuma renda alheia; registros sem valores; exclusão junto com a conta |
