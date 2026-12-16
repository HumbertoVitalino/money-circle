# Regras de negócio — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR1, FR4, FR5 e FR17;
- `inception/user-stories/stories.md` (stories): US1.1, US1.2, US1.5, US7.1 e US7.2;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components), com ADR-016 a ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 10, 11 e 16;
- respostas Q1 a Q4 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade das regras de U1.

```yaml
rules:
  # BR1 — Fontes de rendimento (PersonalIncome)
  - id: BR1.1
    statement: O nome de uma fonte tem de 1 a 60 caracteres, sem espaços nas pontas, e não precisa ser único.
    category: validation
    applies_to: IncomeSource.name
    trigger: criar uma fonte (não há renomear nesta frente)
    logic: SE o nome, sem espaços nas pontas, estiver vazio ou passar de 60 caracteres ENTÃO recusa
    violation: VALIDATION no campo nome, com o que foi digitado mantido
    source: FR1.1
  - id: BR1.2
    statement: O valor padrão vai de R$ 0,01 a R$ 9.999.999,99, em centavos inteiros.
    category: validation
    applies_to: IncomeSourceAmount.amountCents
    trigger: criar uma fonte ou mudar o valor padrão
    logic: SE o valor não for inteiro, for menor que 1 ou maior que 999999999 ENTÃO recusa
    violation: 'VALIDATION com o texto "Informe um valor entre R$ 0,01 e R$ 9.999.999,99" e o valor digitado mantido (AC1.1.3)'
    source: FR1.1
  - id: BR1.3
    statement: O mês de início vai de janeiro de 2000 até o mês atual, e o padrão é o mês atual.
    category: validation
    applies_to: IncomeSource.startMonth
    trigger: criar uma fonte
    logic: SE o mês for malformado, anterior a 2000-01 ou posterior ao mês atual de São Paulo ENTÃO recusa
    violation: VALIDATION no campo mês de início
    source: FR1.1; Q1
  - id: BR1.4
    statement: Uma pessoa tem no máximo 20 fontes abertas.
    category: constraint
    applies_to: IncomeSource
    trigger: criar uma fonte
    logic: a criação toma a trava da pessoa (BR2.8) antes de contar; SE a pessoa já tem 20 fontes com endMonth vazio ou maior ou igual ao mês atual ENTÃO recusa a 21ª; duas criações simultâneas contam uma depois da outra
    violation: 'VALIDATION com o texto "Você chegou ao limite de 20 fontes. Encerre ou exclua uma antes."'
    source: FR1.1 (limite de proteção, confirmado no resumo)
  - id: BR1.5
    statement: O valor de uma fonte num mês é o valor padrão em vigor naquele mês, se a fonte estiver vigente.
    category: calculation
    applies_to: IncomeSource, IncomeSourceAmount
    trigger: qualquer leitura da renda de um mês
    logic: SE startMonth <= mês E (endMonth vazio OU mês <= endMonth) ENTÃO o valor é o amountCents da linha com o maior fromMonth <= mês; SENÃO a fonte não conta no mês; uma linha de valor com fromMonth depois do endMonth pode existir (a fonte foi encerrada depois de mudar de valor) e simplesmente não conta
    violation: não se aplica
    source: FR1.2, FR1.4, FR1.5
  - id: BR1.6
    statement: Mudar o valor padrão vale do mês atual em diante; os meses anteriores mantêm o valor que tinham.
    category: policy
    applies_to: IncomeSourceAmount
    trigger: mudar o valor padrão
    logic: grava ou substitui a linha (fonte, mês atual) com o valor novo; as linhas de meses anteriores não mudam; mudar duas vezes no mesmo mês substitui a mesma linha
    violation: NOT_FOUND se a fonte não é da pessoa; VALIDATION pelo BR1.2; VALIDATION se a fonte já está encerrada antes do mês atual
    source: FR1.4
  - id: BR1.7
    statement: Encerrar uma fonte a partir de um mês tira a fonte daquele mês em diante.
    category: policy
    applies_to: IncomeSource.endMonth
    trigger: encerrar uma fonte
    logic: SE o mês "a partir de" for maior que startMonth ENTÃO endMonth passa a ser o mês anterior a ele (pode ser passado ou futuro, e encerrar de novo muda o fim); SENÃO recusa, porque a fonte nunca teria valido (o caminho é excluir)
    violation: VALIDATION no campo mês; NOT_FOUND se a fonte não é da pessoa
    source: FR1.5
  - id: BR1.8
    statement: Excluir uma fonte apaga a fonte e todo o histórico dela.
    category: policy
    applies_to: IncomeSource, IncomeSourceAmount
    trigger: excluir uma fonte
    logic: apaga os valores e a fonte; a Divisão dos meses não congelados passa a não contar a fonte; meses congelados não mudam; o formulário avisa antes de excluir
    violation: NOT_FOUND se a fonte não é da pessoa
    source: Q2; FR5.5
  - id: BR1.9
    statement: A renda de um mês da pessoa, nesta unidade, é a soma dos valores das fontes vigentes no mês.
    category: calculation
    applies_to: PersonalIncomePortV1.getMonthIncome
    trigger: ler as entradas de um mês
    logic: renda do mês = soma de BR1.5 sobre as fontes da pessoa; sem fonte vigente, a renda é zero e a lista de fontes do mês fica vazia
    violation: não se aplica
    source: FR1.2, FR5.1

  # BR2 — Divisão pela renda do perfil (IncomeSplit)
  - id: BR2.1
    statement: Na Divisão, a renda de um membro num mês é a renda do perfil dele naquele mês, sem entradas avulsas.
    category: calculation
    applies_to: app.month_split
    trigger: abrir a Divisão de um mês aberto
    logic: renda do membro = BR1.9 da pessoa do vínculo; entradas avulsas nunca entram; a leitura acontece só dentro da função restrita
    violation: não se aplica
    source: FR5.1
  - id: BR2.2
    statement: Um membro está pronto para a Divisão quando tem renda maior que zero no mês e deu o consentimento naquele organizador.
    category: calculation
    applies_to: app.month_split
    trigger: abrir a Divisão de um mês aberto
    logic: SE a renda do membro (BR2.1) for zero E não houver consentimento ENTÃO falta "renda e consentimento"; SE só a renda for zero ENTÃO falta "renda"; SE só faltar o consentimento ENTÃO falta "consentimento"; SENÃO o membro está pronto
    violation: não se aplica
    source: FR5.3
  - id: BR2.3
    statement: O estado da Divisão de um mês é o primeiro que vale, nesta ordem, e gastos continuam sendo registrados em qualquer estado.
    category: calculation
    applies_to: app.month_split
    trigger: abrir a Divisão
    logic: SE o mês está congelado ENTÃO "congelada"; SENÃO SE algum membro ativo não está pronto (BR2.2) ENTÃO "esperando", com a lista de quem falta e o quê; SENÃO SE o total dividido é zero ENTÃO "sem divisão"; SENÃO "calculada"
    violation: não se aplica; registrar um gasto nunca depende do estado da Divisão
    source: FR5.3
  - id: BR2.4
    statement: As proporções e as cotas usam centavos exatos, e os centavos que sobram vão da maior renda para a menor, desempatando pelo consentimento mais antigo naquele organizador.
    category: calculation
    applies_to: app.month_split, congelamento
    trigger: Divisão calculada ou congelada
    logic: proporção em centésimos de ponto percentual; cota = piso(total dividido × renda ÷ soma das rendas); os centavos que sobram vão um a um, da maior renda para a menor; no empate, primeiro quem tem o consentAcceptedAt mais antigo; se ainda empatar, o menor membershipId; a mesma regra existe em TypeScript e em SQL, com teste de equivalência
    violation: não se aplica
    source: FR5.1; Q3
  - id: BR2.5
    statement: O valor da renda de outro membro só sai do banco quando ele escolheu mostrar o valor, e mesmo assim só o total do mês.
    category: authorization
    applies_to: app.month_split
    trigger: abrir a Divisão
    logic: SE a visibilidade do membro é "amount" ENTÃO devolve a renda total do mês dele; SENÃO não devolve valor nenhum; nunca devolve número de fontes, nome, valor por fonte ou ajuste
    violation: não se aplica
    source: FR5.4; contrato 11
  - id: BR2.6
    statement: Um mês congelado não muda quando a renda do perfil muda.
    category: constraint
    applies_to: SplitSnapshot
    trigger: criar, mudar, encerrar ou excluir uma fonte
    logic: a Divisão de um mês congelado sempre lê as proporções e cotas guardadas; a mudança de renda só afeta meses abertos
    violation: não se aplica
    source: FR5.5, FR5.6
  - id: BR2.7
    statement: Ao sair, ser removido, excluir a conta ou retirar o consentimento, os meses fechados prontos são congelados com a renda do perfil daquele momento.
    category: policy
    applies_to: app.freeze_split_on_exit
    trigger: vínculo encerrado na transação, ou retirada do consentimento
    logic: |
      Três casos, decididos por ended_at do vínculo comparado ao horário da transação (now()) e pelo consentimento restante:
      (1) válido: motivo consent-withdrawn com o vínculo ativo da própria pessoa; ou motivo left, removed ou account-deleted com o vínculo encerrado nesta transação (ended_at = now()) e com a marca dele (BR5.6);
      (2) repetição: vínculo encerrado em outra transação (ended_at < now()) e sem consentimento restante; devolve 0 sem mudar nada; chamar de novo na mesma transação também devolve 0, porque não sobra mês a congelar nem consentimento;
      (3) recusa 42501: vínculo encerrado em outra transação que ainda tem consentimento; vínculo encerrado nesta transação sem marca; vínculo ativo com motivo de saída; consent-withdrawn de vínculo de outra pessoa.
      No caso válido, os meses candidatos vão do mês de criação do organizador até o mês atual. Entre eles, congela só os que ainda não estão congelados, têm total dividido maior que zero e têm todos os membros daquele instante (os ativos e quem está saindo) prontos (BR2.2). Guarda proporções e cotas (BR2.4), nunca renda. Depois apaga o consentimento e a visibilidade do vínculo. Devolve quantos meses congelou.
    violation: 42501 nos casos de recusa; 22023 para motivo inválido; a transação inteira é desfeita
    source: FR5.6; contratos 11 e 16
  - id: BR2.8
    statement: Uma mudança de renda feita ao mesmo tempo que um congelamento entra inteira antes ou inteira depois dele.
    category: constraint
    applies_to: app.freeze_split_on_exit, IncomeSource, IncomeSourceAmount
    trigger: congelamento e mudança de fonte simultâneos
    logic: |
      Há uma trava por pessoa, que dura até o fim da transação. Toda escrita nas fontes e nos valores de uma pessoa (criar, mudar, encerrar, excluir) toma a trava dela antes de escrever.
      O congelamento toma as travas de todos os participantes em ordem crescente de id da pessoa, o que evita impasse entre dois congelamentos.
      Depois lê as rendas de todos os meses candidatos numa única instrução, de modo que a decisão de quais meses estão prontos e as cotas usam o mesmo conjunto de rendas.
      Uma mudança simultânea espera e cai depois do congelamento, ou já estava gravada e entra nele; nunca metade.
    violation: não se aplica; um teste de concorrência cria uma fonte enquanto um congelamento roda e confere que as cotas guardadas batem com um dos dois estados
    source: FR5.6

  # BR3 — Consentimento e visibilidade (IncomeSplit)
  - id: BR3.1
    statement: O consentimento é dado por organizador, com o texto novo sobre a renda do perfil.
    category: policy
    applies_to: IncomeSharingSettings
    trigger: dar o consentimento na aba Divisão
    logic: 'o pedido mostra exatamente "Para dividir os gastos da [organizador] pela renda, a Divisão usa a renda que você informa no seu perfil. Você escolhe se os outros membros veem o valor ou só a proporção."; aceitar cria a linha com visibilidade "proportion" e consentAcceptedAt do servidor'
    violation: NOT_FOUND se a pessoa não é membro ativo; o organizador pessoal não tem Divisão nem consentimento
    source: FR5.2
  - id: BR3.2
    statement: Só o próprio membro dá, muda ou retira o seu consentimento e a sua visibilidade.
    category: authorization
    applies_to: IncomeSharingSettings
    trigger: qualquer escrita no consentimento ou na visibilidade
    logic: SE o vínculo não é da pessoa conectada ou não está ativo ENTÃO recusa; consentAcceptedAt nunca é escrito pela pessoa
    violation: NOT_FOUND
    source: FR5.2, FR17.1
  - id: BR3.3
    statement: Retirar o consentimento congela os meses fechados prontos e apaga o consentimento e a visibilidade.
    category: policy
    applies_to: IncomeSharingSettings
    trigger: retirar o consentimento
    logic: chama o congelamento com o motivo consent-withdrawn (BR2.7); depois disso o membro fica "falta consentimento" nos meses abertos
    violation: NOT_FOUND se não há consentimento
    source: FR5.6

  # BR4 — Organizadores só com gastos e a migração única
  - id: BR4.1
    statement: Os organizadores aceitam só gastos.
    category: constraint
    applies_to: Transaction.kind, RecurringSeries.kind, Category.kind
    trigger: criar ou editar um lançamento, uma série ou uma categoria
    logic: o banco só aceita kind = expense; o servidor recusa entrada antes de chegar ao banco
    violation: VALIDATION no servidor; erro de check no banco se algo passar
    source: FR4.1
  - id: BR4.2
    statement: O registro rápido e a edição oferecem só gasto e só categorias de gasto.
    category: policy
    applies_to: QuickAdd, edição de lançamento
    trigger: abrir o registro rápido ou editar um lançamento
    logic: não há escolha entre entrada e saída; a lista de categorias é só de gasto; um gasto não pode virar entrada
    violation: não se aplica (o controle não existe)
    source: FR4.1
  - id: BR4.3
    statement: A migração única descarta as rendas, as entradas e os consentimentos e mantém os gastos.
    category: policy
    applies_to: migração de U1
    trigger: publicação de U1 (merge em develop e, no fim, em main)
    logic: |
      Apaga, nesta ordem: as ocorrências e séries de entrada, os lançamentos de entrada, as categorias de entrada, e todos os consentimentos e visibilidades (Q4).
      Antes de apagar a tabela de rendas por vínculo, tira tudo o que depende dela: o gatilho monthly_income_frozen_month e a função app.refuse_income_in_frozen_month. Também troca os corpos que ainda a usam:
      - app.delete_organizer_income_split passa a apagar só cotas e meses congelados e consentimentos do organizador;
      - app.freeze_split_on_exit passa a não apagar renda (BR2.7).
      Só então apaga as rendas por vínculo e a tabela.
      Troca os checks de kind para só gasto. Mantém todos os gastos, valores e meses congelados.
      Depois da migração, nenhuma função do banco cita a tabela apagada; um teste de integração confere isso pelo catálogo do banco e exclui um organizador compartilhado.
    violation: qualquer erro desfaz a migração inteira
    source: FR4.2; Q4; team.md (exceção declarada)
  - id: BR4.4
    statement: A mesma migração roda sem erro num banco sem dados e deixa a mesma estrutura.
    category: constraint
    applies_to: migração de U1
    trigger: publicação em produção, que nunca teve dados
    logic: cada passo funciona com zero linhas; a estrutura final é idêntica à de homologação
    violation: o teste de integração que roda a migração do zero falha
    source: FR4.2

  # BR5 — Privacidade e exclusão de conta
  - id: BR5.1
    statement: Só a própria pessoa lê e muda as suas fontes e os valores delas.
    category: authorization
    applies_to: IncomeSource, IncomeSourceAmount
    trigger: qualquer leitura ou escrita
    logic: RLS ligada e forçada com personId igual à pessoa conectada; a porta devolve NOT_FOUND para fonte de outra pessoa
    violation: NOT_FOUND; o banco não devolve nem muda linha de outra pessoa
    source: FR17.1
  - id: BR5.2
    statement: A renda de outra pessoa só é lida dentro da Divisão e do congelamento, e só para membros ativos.
    category: authorization
    applies_to: app.month_split, app.freeze_split_on_exit
    trigger: ler a Divisão ou congelar
    logic: SE quem chama não é membro ativo do organizador ENTÃO recusa; nenhuma outra função, porta ou tela lê fonte de outra pessoa
    violation: 42501, que o adaptador traduz para NOT_FOUND
    source: FR5.4, FR17.1
  - id: BR5.3
    statement: Logs, eventos e métricas de mudanças de renda e consentimento levam só identificadores.
    category: policy
    applies_to: PersonalIncome, IncomeSplit
    trigger: qualquer registro de operação
    logic: nunca nome de fonte, valor, email ou nome de pessoa; só ids e o resultado
    violation: um teste confere os campos registrados
    source: FR17.1; NFR7
  - id: BR5.4
    statement: Excluir a conta apaga as fontes e os valores da pessoa, depois de o Organizers encerrar os vínculos.
    category: policy
    applies_to: reação de PersonalIncome a AccountDeleted
    trigger: AccountDeleted
    logic: o Organizers reage primeiro e, a cada vínculo encerrado, o congelamento usa a renda ainda existente; só depois o PersonalIncome apaga as fontes e os valores
    violation: qualquer falha desfaz a exclusão inteira (BR5.5)
    source: FR17.3; ADR-018
  - id: BR5.5
    statement: A exclusão de conta é tudo ou nada.
    category: constraint
    applies_to: exclusão de conta
    trigger: AccountDeleted
    logic: todas as reações rodam na mesma transação; a falha de qualquer uma desfaz todas
    violation: a conta e todos os dados continuam como estavam
    source: FR17.3
  - id: BR5.6
    statement: O encerramento de um vínculo deixa, só durante a transação, a pessoa do vínculo para o congelamento.
    category: constraint
    applies_to: MembershipEndMark
    trigger: encerrar um vínculo (sair, ser removido, excluir a conta)
    logic: |
      Antes de limpar a pessoa do vínculo, grava uma marca local da transação, com a chave feita do id do vínculo e o valor sendo a pessoa. É o mesmo mecanismo de app.account_deleting. Com vários vínculos encerrados na mesma transação, cada um tem a sua.
      Só o congelamento lê, e só a marca do vínculo que está congelando. A marca some no fim da transação.
      Suposição de segurança: só o código do servidor executa SQL nessa transação. O navegador não tem caminho ao banco: o esquema app não está exposto pela API de dados, e todo acesso passa pela transação da pessoa no servidor (eslint impede outro caminho). Um teste confere que a marca não é lida em outra transação e que a marca de um vínculo não serve para outro.
    violation: a falta da marca segue o BR2.7 (encerrado nesta transação sem marca recusa; repetição devolve 0)
    source: contrato 16
```

## Resumo

| ID | Regra | Tipo | Origem |
|---|---|---|---|
| BR1.1 | Nome de 1 a 60 caracteres | validação | FR1.1 |
| BR1.2 | Valor de R$ 0,01 a R$ 9.999.999,99 | validação | FR1.1 |
| BR1.3 | Início de 2000-01 até o mês atual | validação | FR1.1, Q1 |
| BR1.4 | Até 20 fontes abertas | restrição | FR1.1 |
| BR1.5 | Valor da fonte num mês | cálculo | FR1.2, FR1.4, FR1.5 |
| BR1.6 | Mudar o valor vale do mês atual em diante | política | FR1.4 |
| BR1.7 | Encerrar a partir de um mês | política | FR1.5 |
| BR1.8 | Excluir apaga a fonte e o histórico | política | Q2 |
| BR1.9 | Renda do mês da pessoa | cálculo | FR1.2, FR5.1 |
| BR2.1 | Renda na Divisão vem do perfil, sem avulsas | cálculo | FR5.1 |
| BR2.2 | Membro pronto: renda e consentimento | cálculo | FR5.3 |
| BR2.3 | Estado da Divisão | cálculo | FR5.3 |
| BR2.4 | Cotas exatas, desempate pelo consentimento | cálculo | FR5.1, Q3 |
| BR2.5 | Valor só com visibilidade "valor", só o total | autorização | FR5.4 |
| BR2.6 | Mês congelado não muda | restrição | FR5.5, FR5.6 |
| BR2.7 | Congelamento com a renda do perfil | política | FR5.6 |
| BR2.8 | Mudança simultânea ao congelamento | restrição | FR5.6 |
| BR3.1 | Consentimento por organizador, texto novo | política | FR5.2 |
| BR3.2 | Só o próprio membro mexe no consentimento | autorização | FR5.2, FR17.1 |
| BR3.3 | Retirar o consentimento congela | política | FR5.6 |
| BR4.1 | Organizadores só com gastos | restrição | FR4.1 |
| BR4.2 | Registro rápido só com gasto | política | FR4.1 |
| BR4.3 | Migração única | política | FR4.2, Q4 |
| BR4.4 | Migração sem dados | restrição | FR4.2 |
| BR5.1 | Fontes só da própria pessoa | autorização | FR17.1 |
| BR5.2 | Renda dos outros só na Divisão | autorização | FR5.4, FR17.1 |
| BR5.3 | Logs só com identificadores | política | FR17.1, NFR7 |
| BR5.4 | Exclusão de conta apaga as fontes, na ordem | política | FR17.3 |
| BR5.5 | Exclusão tudo ou nada | restrição | FR17.3 |
| BR5.6 | Marca da transação por vínculo | restrição | contrato 16 |
