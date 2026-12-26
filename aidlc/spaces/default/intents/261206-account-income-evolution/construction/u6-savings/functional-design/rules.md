# Regras de negócio — U6 (caixinhas)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR2.2, FR7.1, FR7.4, FR7.5, FR8.8, FR14.1 a FR14.6, FR17.1 a FR17.3, NFR7 e NFR9;
- `inception/user-stories/stories.md` (stories): US5.1 e a parte de U6 em US7.1 e US7.2;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components): Savings e PersonalBalance, com ADR-012 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 5, 8 e 10;
- `inception/refined-mockups/mockups.md`: R1 e R13;
- respostas Q1 a Q6 de `functional-design-questions.md` (recomendadas, escolhidas por mim com a sua autorização).

O bloco abaixo é a fonte da verdade das regras de U6. As regras de U1 a U5 continuam valendo; U6 acrescenta as aplicações e os resgates ao saldo do mês (FR7.1) e as caixinhas ao patrimônio total (FR14.5).

```yaml
rules:
  # BR1 — Caixinhas (Savings)
  - id: BR1.1
    statement: A pessoa cria uma caixinha com nome de 1 a 40 caracteres, que não repete o nome de outra caixinha não arquivada dela.
    category: validation
    applies_to: SavingsBox.name
    trigger: criar, renomear ou restaurar uma caixinha
    logic: SE o nome, sem espaços nas pontas, tem de 1 a 40 caracteres E nenhuma outra caixinha não arquivada da pessoa tem o mesmo nome (sem diferenciar maiúsculas) ENTÃO grava; SENÃO recusa
    violation: VALIDATION no campo ("Use de 1 a 40 caracteres.") ou CONFLICT ("Você já tem uma caixinha com esse nome."), mantendo o que foi digitado
    source: FR14.1; AC5.1.1; Q6
  - id: BR1.2
    statement: Ao criar, a pessoa pode informar quanto a caixinha já tem; esse valor entra na caixinha sem mudar o saldo de nenhum mês.
    category: calculation
    applies_to: SavingsBox.currentValueCents
    trigger: criar uma caixinha
    logic: SE o valor inicial é um inteiro de 0 a 9.999.999.999 centavos ENTÃO a caixinha nasce com ele, sem movimento e sem invalidar o saldo; SENÃO recusa
    violation: VALIDATION no campo do valor
    source: FR14.1; FR14.4; Q1
  - id: BR1.3
    statement: O patrimônio informado no perfil é só o dinheiro fora das caixinhas; as boas-vindas e o perfil dizem isso em uma frase.
    category: policy
    applies_to: StartingWealth (U4), SavingsBox
    trigger: abrir as boas-vindas ou o perfil depois da entrega da fatia 3
    logic: SE a fatia 3 foi entregue ENTÃO o campo do patrimônio mostra a frase "Não conte o que está nas caixinhas: elas entram no patrimônio total."
    violation: nenhuma; é o texto da tela
    source: FR2.2; FR14.5; Q1
  - id: BR1.4
    statement: Aplicar soma o valor à caixinha e tira do saldo do mês da aplicação, mesmo que o saldo fique negativo.
    category: calculation
    applies_to: SavingsMovement(kind invest), SavingsBox.currentValueCents
    trigger: aplicar
    logic: SE a caixinha não está arquivada E o valor é inteiro de 1 a 9.999.999.999 centavos E a caixinha não passa do teto ENTÃO grava a aplicação, soma à caixinha e invalida o saldo a partir do mês, tudo no mesmo comando
    violation: VALIDATION (valor ou teto) ou CONFLICT (arquivada); nada muda
    source: FR14.2; FR7.1; FR7.4; AC5.1.1
  - id: BR1.5
    statement: Antes de salvar uma aplicação que deixa o saldo do mês negativo, o formulário avisa quanto fica negativo, sem bloquear.
    category: policy
    applies_to: SavingsMovement(kind invest)
    trigger: digitar o valor e a data de uma aplicação
    logic: SE o saldo final do mês da data menos o valor fica abaixo de zero ENTÃO mostra "Seu saldo de <mês> vai ficar negativo em <valor>." e deixa salvar
    violation: nenhuma; é um aviso
    source: FR7.4; R13
  - id: BR1.6
    statement: Resgatar tira o valor da caixinha e devolve ao saldo do mês do resgate; o resgate nunca passa do valor atual da caixinha.
    category: constraint
    applies_to: SavingsMovement(kind redeem), SavingsBox.currentValueCents
    trigger: resgatar
    logic: SE a caixinha não está arquivada E o valor é inteiro maior que zero E o valor não passa do valor atual da caixinha, lido com a caixinha travada ENTÃO grava o resgate, tira da caixinha e invalida o saldo a partir do mês; SENÃO recusa
    violation: VALIDATION com a mensagem "A caixinha tem <valor atual>."; nada muda
    source: FR14.3; AC5.1.2; AC5.1.3
  - id: BR1.7
    statement: Atualizar o valor da caixinha (rendimento ou perda) muda só a caixinha e o patrimônio total, nunca o saldo.
    category: calculation
    applies_to: SavingsBox.currentValueCents
    trigger: atualizar o valor
    logic: SE a caixinha não está arquivada E o novo valor é inteiro de 0 a 9.999.999.999 centavos ENTÃO troca o valor; nenhum mês é invalidado
    violation: VALIDATION no campo ou CONFLICT (arquivada)
    source: FR14.4; AC5.1.4
  - id: BR1.8
    statement: Só arquiva uma caixinha com valor zero; arquivada, ela sai da lista principal e pode ser restaurada.
    category: constraint
    applies_to: SavingsBox.archivedAt
    trigger: arquivar ou restaurar
    logic: SE o valor é zero ENTÃO arquiva; SENÃO recusa. Restaurar limpa o arquivamento SE o nome não repete outra caixinha não arquivada (BR1.1)
    violation: CONFLICT ("Resgate tudo para arquivar." ou "Você já tem uma caixinha com esse nome.")
    source: FR14.6; AC5.1.5; Q5
  - id: BR1.9
    statement: A data de uma aplicação ou de um resgate vai do primeiro dia do mês de início do saldo até hoje.
    category: validation
    applies_to: SavingsMovement.occurredOn
    trigger: aplicar ou resgatar
    logic: SE a data não é anterior ao primeiro dia do mês de início (FR2.2) E não é posterior a hoje em São Paulo ENTÃO aceita e deriva o mês; SENÃO recusa. Sem patrimônio informado não há mês de início e a operação é recusada
    violation: VALIDATION ("Use uma data entre <início> e hoje.") ou NOT_FOUND sem patrimônio
    source: FR2.2; FR7.5; Q2
  - id: BR1.10
    statement: Cada caixinha mostra o histórico de aplicações e resgates, e cada um pode ser apagado; para corrigir, apaga e lança de novo.
    category: policy
    applies_to: SavingsMovement
    trigger: abrir a caixinha ou apagar um movimento
    logic: SE o movimento é apagado ENTÃO a caixinha desfaz o efeito dele (aplicação sai, resgate volta) e o saldo é invalidado a partir do mês do movimento, no mesmo comando; SE desfazer uma aplicação deixaria a caixinha negativa ENTÃO recusa
    violation: CONFLICT ("A caixinha tem <valor atual>; resgate menos ou atualize o valor antes."), nada muda; CONFLICT se a caixinha está arquivada
    source: FR7.5; Q3
  - id: BR1.11
    statement: Um toque repetido não grava duas vezes.
    category: constraint
    applies_to: SavingsMovement.idempotencyKey
    trigger: aplicar ou resgatar
    logic: SE já existe um movimento da pessoa com a mesma chave ENTÃO devolve o resultado da primeira vez e não grava nem muda a caixinha
    violation: nenhuma; é a resposta da primeira vez
    source: FR14.2; FR14.3

  # BR2 — Saldo e patrimônio (PersonalBalance)
  - id: BR2.1
    statement: As aplicações do mês saem do saldo e os resgates do mês entram nele.
    category: calculation
    applies_to: MonthBalance.investedCents, MonthBalance.redeemedCents
    trigger: calcular o saldo de um mês
    logic: saldo final = saldo anterior + entradas − minha parte nas saídas − aplicações do mês + resgates do mês, com aplicações e resgates somados pelo mês derivado da data, de todas as caixinhas da pessoa, arquivadas ou não
    violation: soma fora do inteiro seguro vira erro inesperado (balance.overflow), nunca número arredondado
    source: FR7.1; AC5.1.1; AC5.1.2
  - id: BR2.2
    statement: Toda mudança num movimento invalida o saldo guardado da pessoa a partir do mês do movimento, no mesmo comando, e a próxima abertura do painel já mostra o saldo novo.
    category: policy
    applies_to: SavingsMovement, resumo guardado (ADR-012)
    trigger: aplicar, resgatar ou apagar um movimento
    logic: SE um movimento é gravado ou apagado ENTÃO acrescenta a marca de invalidação da pessoa a partir daquele mês, na mesma transação; atualizar o valor ou criar a caixinha não invalida nada
    violation: falha em qualquer parte desfaz tudo
    source: FR7.5; NFR9
  - id: BR2.3
    statement: O patrimônio total é o saldo final do mês atual mais o valor de todas as caixinhas, e aparece só no mês atual.
    category: calculation
    applies_to: getTotalWealth
    trigger: abrir o painel ou R13 no mês atual
    logic: SE o mês pedido é o mês atual ENTÃO total = saldo final do mês atual + soma do valor atual das caixinhas; SENÃO recusa e o painel não mostra a linha
    violation: VALIDATION (month.notCurrent) para outro mês
    source: FR14.5; AC5.1.1; AC5.1.4; Q4
  - id: BR2.4
    statement: O painel ganha o bloco "Investimentos", com a quantidade de caixinhas não arquivadas e o total, e a linha "Patrimônio total (saldo + caixinhas)" no mês atual.
    category: policy
    applies_to: painel (R1)
    trigger: abrir o painel depois da entrega da fatia 3
    logic: SE há caixinhas não arquivadas ENTÃO mostra "<n> caixinhas" e o total, levando a R13; SENÃO mostra o convite "Crie uma caixinha para separar o que você guarda."; SE o mês é o atual ENTÃO mostra o patrimônio total
    violation: falha na leitura mostra o aviso do bloco com [Tentar de novo], e os outros blocos continuam
    source: FR8.8; AC5.1.6; Q4

  # BR3 — Privacidade e exclusão
  - id: BR3.1
    statement: Só a própria pessoa lê e muda as caixinhas e os movimentos dela; para qualquer outra pessoa, membro dos mesmos organizadores ou não, eles não existem.
    category: authorization
    applies_to: SavingsBox, SavingsMovement
    trigger: qualquer leitura ou mudança
    logic: SE quem pede não é o dono da linha ENTÃO o banco não devolve a linha e a mudança não acontece
    violation: NOT_FOUND, sem dizer se a caixinha existe
    source: FR17.1; AC7.1.1; AC7.1.2
  - id: BR3.2
    statement: Logs, eventos e métricas das caixinhas levam só identificadores, nunca nome da caixinha nem valores.
    category: policy
    applies_to: registros de Savings
    trigger: qualquer operação de Savings
    logic: SE uma operação é registrada ENTÃO o registro tem rota, resultado, duração e identificadores; nunca nome, email ou centavos
    violation: o teste de registros falha
    source: NFR7; AC7.1.4
  - id: BR3.3
    statement: Excluir a conta apaga os movimentos e as caixinhas da pessoa, no lugar fixo de Savings na ordem de AccountDeleted, tudo ou nada.
    category: policy
    applies_to: SavingsBox, SavingsMovement
    trigger: AccountDeleted
    logic: na transação da exclusão, depois dos cartões e antes dos benefícios (ADR-018), apaga os movimentos e depois as caixinhas da pessoa; SE qualquer passo falha ENTÃO nada foi apagado
    violation: a exclusão inteira falha e a conta continua como estava
    source: FR17.3; AC7.2.1; AC7.2.3
```

## Resumo

| Grupo | Regras | Do que trata |
|---|---|---|
| Caixinhas | BR1.1 a BR1.11 | nome, valor inicial, aplicar, resgatar, atualizar, arquivar, datas, histórico e toque repetido |
| Saldo e patrimônio | BR2.1 a BR2.4 | aplicações e resgates no saldo, invalidação, patrimônio total e bloco do painel |
| Privacidade e exclusão | BR3.1 a BR3.3 | isolamento, registros sem valores e exclusão de conta |
