# Especificação funcional — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U4, e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/user-stories/stories.md` (stories): US1.4, US3.1, US3.2, US3.3, US3.4, US3.5, e a parte de U4 em US7.1 e US7.2;
- `inception/requirements-analysis/requirements.md` (requirements): FR2, FR3, FR4.3, FR7, FR8, FR9, FR17, NFR1, NFR3, NFR6, NFR7 e NFR9;
- `inception/domain-design/components.md` (components) e `decisions.md`: ADR-012, ADR-016 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 1, 2, 3, 4, 5, 10 e 15;
- `inception/refined-mockups/mockups.md`: R1, R2, R3, R6, R7 e R8;
- `inception/delivery-planning/bolt-plan.md`: B4;
- `entities.md` e `rules.md` desta etapa, e as respostas Q1 a Q5 de `functional-design-questions.md`.

Este arquivo é a fonte da verdade dos fluxos e das transições de estado de U4. `entities.md` (dados) e `rules.md` (decisões) são as fontes dos outros dois aspectos; o diagrama e o resumo das regras abaixo são vistas derivadas deles.

## O que U4 entrega

U4 implementa US1.4, US3.1, US3.2, US3.3, US3.4 e US3.5, e a parte de U4 em US7.1 (patrimônio e saldo só da pessoa; exportação sem dados da pessoa) e em US7.2 (exclusão do patrimônio), todas de `stories.md`.

- **PersonalBalance (novo):** patrimônio informado, saldo do mês e acumulado, minha parte por organizador, por categoria e por gasto, e o topo do organizador.
- **Account:** a marca "Fazer depois" e o destino depois de entrar.
- **IncomeSplit:** a porta pública com a cota da pessoa e as esperas, sem renda (contrato 3).
- **MonthlyOverview:** a V2 só com saídas, que substitui a V1 de "entradas menos gastos" (contrato 4).
- **Ledger:** a lista do mês de todos os organizadores da pessoa e a função restrita das somas de `getMyShareInputs`, decidida em U3 para U4 (contrato 2).
- **WebApp e UiKit:** boas-vindas (R2), patrimônio em Perfil > Rendimentos (R3), painel (R1), lista do mês (R6), Pendências (R7) e topo do organizador (R8).

## Fluxos

### F1. Entrar e chegar ao painel (BR2.1, BR2.2, BR5.1)

1. A pessoa entra (email ou Google), ou abre o endereço raiz já com sessão.
2. Se precisa aceitar a versão atual dos textos legais, vai ao aceite (BR2.2). Depois do aceite, segue no passo 3.
3. O sistema confere se ela tem alguma fonte (aberta ou encerrada), se tem patrimônio e se já escolheu "Fazer depois".
4. Sem fonte, sem patrimônio e sem a marca, vai às boas-vindas (F2). Senão, vai ao painel no mês atual (F4).
5. Um convite pendente continua levando à tela de convite antes, como hoje.

### F2. Boas-vindas (BR2.3)

1. A tela mostra o texto de R2 e as ações [Configurar rendimentos] e "Fazer depois". Ela não carrega dados.
2. [Configurar rendimentos] abre Perfil > Rendimentos e patrimônio (R3), sem gravar a marca.
3. "Fazer depois" grava a marca e abre o painel, no estado vazio (BR2.4). Se a gravação falha, a pessoa fica nas boas-vindas com [Tentar de novo].
4. Quem volta depois chega às boas-vindas pelo [Começar] do estado vazio do painel ou pelo item de rendimentos do Perfil, que abre R3.

### F3. Informar ou mudar o patrimônio (BR1.1, BR1.2, BR1.4)

1. Em R3, a seção Patrimônio mostra [Informar] sem valor, ou o valor com [Editar].
2. O formulário tem um campo de valor em reais. Quando já existe patrimônio, ele avisa antes de salvar: "Mudar o patrimônio muda o saldo de todos os meses desde [mês de início]."
3. Ao salvar, o valor é validado (BR1.1). Um valor inválido mostra o erro no campo e mantém o que foi digitado.
4. Na primeira vez, o mês de início é o mês atual (BR1.2). Nas seguintes, só o valor muda.
5. A seção passa a dizer "Seu saldo começa em [mês de início]."
6. O registro da ação leva só o código e o identificador da pessoa (BR8.3).

### F4. Abrir o painel num mês (BR1.3, BR2.4, BR4.1 a BR4.6, BR5.2 a BR5.8, BR6.6)

1. O painel abre no mês atual, ou no mês escolhido no seletor (BR5.6).
2. Os blocos carregam cada um por si. Um bloco que falha mostra o próprio aviso com [Tentar de novo], e os outros continuam.
3. **Bloco de saldo:**
   - sem fonte e sem patrimônio: estado vazio com [Começar] (BR2.4);
   - com fonte, sem patrimônio: "Informe seu patrimônio para ver o saldo do mês" com [Informar] (BR2.4, BR4.6);
   - mês antes do início: "Seu saldo começa em [mês]." (BR1.3);
   - senão: saldo anterior, + entradas, − minha parte nas saídas, − aplicações, = saldo final (BR4.1). A linha de resgates aparece só quando há resgate (sempre zero em U4). O título vira "Saldo do mês (parcial)" com as linhas de motivo quando o mês é parcial (BR4.3). O negativo segue BR4.4.
   - [Entradas do mês] abre o diálogo de U2 no mês do painel (BR5.7).
4. **Bloco de Pendências:** aparece só quando há pendência, com a contagem em texto de cada tipo e [Ver pendências] (BR6.6).
5. **Gastos por organizador:** uma linha por organizador, com "minha parte", e a Soma igual à minha parte nas saídas (BR5.2). Cada linha abre o organizador (R8) no mesmo mês.
6. **Gastos por categoria:** as categorias juntadas por nome, com a minha parte (BR5.3).
7. **Gastos do mês:** os 5 mais recentes, com organizador, categoria, marca e valor (BR5.4), e [Ver todos] para R6.
8. Os blocos de cartões, investimentos e VR/VA não aparecem (BR5.8).

### F5. Calcular o saldo de um mês (BR3.1 a BR3.8, BR4.1 a BR4.3)

1. A tela lê antes o patrimônio (`getStartingWealth`), que traz o mês de início. Sem patrimônio, não pede o saldo e segue BR2.4 e BR4.6. Com o mês antes do início, não pede o saldo e mostra o mês de início que já leu (BR1.3). Se mesmo assim o saldo for pedido, a porta responde como na tabela "Respostas do saldo".
2. Lê, numa leitura por intervalo do startMonth ao mês pedido:
   - as entradas de cada mês (contrato 1, `getMonthlyIncomeTotals`);
   - as somas da minha parte por organizador, mês, categoria e regra (contrato 2, `getMyShareInputs`), incluindo os meses dos organizadores deixados até a saída (BR3.3);
   - a situação da Divisão e a cota da pessoa em cada organizador compartilhado e mês (contrato 3, `getMyShares`), também nos organizadores deixados até a saída.
3. Para cada organizador e mês, soma os gastos inteiros e acrescenta a cota pela situação da Divisão, na ordem de BR3.2 (congelado, menos de 2 membros ativos, espera, completo), ou pela regra de BR3.3 num organizador deixado. A minha parte do mês é a soma dos organizadores (BR3.8).
4. Percorre os meses do início ao pedido: anterior, final, e as marcas de "parcial" de cada mês (split-waiting, left-unsettled) e as que vêm dos meses anteriores (earlier-month-partial) (BR4.2, BR4.3).
5. Devolve o mês pedido. Nada é guardado (BR4.5).

**Respostas do saldo (`getMonthBalance`):**

| Caso | Resposta |
|---|---|
| Sem patrimônio | `NOT_FOUND`, como o contrato 5 já diz |
| Mês antes do início | `VALIDATION` com o código `month.beforeStart`; a tela não chega a pedir, porque já leu o mês de início em `getStartingWealth` |
| Mês malformado ou futuro | `VALIDATION` com o código `month.invalid` |
| Desde o início até o mês atual | O saldo do mês |

### F6. Distribuir a minha parte por categoria e por gasto (BR3.6, BR3.7, BR5.3, BR5.4)

1. Para cada organizador e mês com cota maior que zero, distribui a cota pelas categorias dos gastos Divididos, na proporção do valor Dividido de cada uma, pelo maior resto (nível 1 de BR3.6).
2. Na lista do mês, distribui a parte de cada categoria pelos gastos Divididos dela, pelo mesmo método (nível 2 de BR3.6). A parte de cada gasto é o valor da linha. Os dois níveis usam todos os gastos Divididos do mês, antes de qualquer página ou filtro.
3. Uma cota congelada sem gasto Dividido vira a linha "Divisão congelada" (BR3.7).
4. No domínio do PersonalBalance, junta as linhas de categoria pela chave de nome de BR5.3, com os nomes que a porta do Categories devolve.
5. Confere que as linhas por organizador, por categoria e da lista somam a minha parte nas saídas, e que os gastos de cada categoria somam a linha dela. Se não somarem, é erro de programação: o bloco falha com [Tentar de novo] e o registro guarda o código do erro, sem valores.

### F7. Lista completa do mês (R6) (BR5.4, BR5.5)

1. Abre no mês do painel, sem filtros, com o rodapé "Minha parte nas saídas".
2. Os filtros de organizador e de categoria mudam a lista e o rodapé ("Minha parte em Casa: R$ 1.720,00").
3. As linhas se agrupam por dia, da data mais recente para a mais antiga.
4. Um gasto que a pessoa pode abrir (organizador ativo) leva à edição dele, como na lista do organizador.
5. Estados: vazio ("Nenhum gasto em dezembro"), vazio com filtro (com [Limpar filtros]), carregando e erro com [Tentar de novo].

### F8. Pendências (R7) (BR6.1 a BR6.4, BR6.6)

1. A tela tem até três seções, só as que têm itens: Para confirmar, Recusados e Divisão esperando. Convites de cartão chegam em U5.
2. **Para confirmar:** os gastos que nomeiam a pessoa e esperam (BR6.1). [Recusar] pede "Recusar este gasto? [Nome] vai escolher o que fazer com ele."
3. **Recusados:** os gastos que ela lançou e foram recusados, com [Fica só minha], [Dividir] e [Apagar] (BR6.2).
4. **Divisão esperando:** um item por organizador em que falta algo dela, com os meses (BR6.3).
5. Cada ação anuncia o resultado e recarrega a tela. Um CONFLICT recarrega e diz que o gasto mudou. Uma falha mantém o item com [Tentar de novo].
6. Sem itens: "Nada esperando por você." com [Voltar ao painel].

### F9. Topo do organizador (R8) (BR7.1 a BR7.4)

1. Ao abrir um organizador num mês, o topo mostra "Saídas do mês" (MonthlyOverview V2).
2. Num compartilhado, mostra também "Minha parte" (PersonalBalance), ou "Minha parte (parcial)" com o motivo (BR7.1).
3. Quando há aguardando ou recusados, uma linha diz quanto ficou fora do total (BR7.4).
4. O seletor de organizadores mostra as saídas do mês de cada um (BR7.3). O resumo do organizador mostra só saídas.

### F10. Excluir a conta (BR8.4)

1. A exclusão segue a ordem do ADR-018. Depois do Organizers e do PersonalIncome, o PersonalBalance apaga o patrimônio da pessoa pela função do contrato 15.
2. A marca "Fazer depois" sai com o perfil.
3. Qualquer falha desfaz a exclusão inteira (AC7.2.3).
4. O teste de ordem (`subscribersOf("AccountDeleted")`) passa a ter o PersonalBalance na posição do contrato 10.

## Estados

### Bloco de saldo de um mês

```mermaid
stateDiagram-v2
  [*] --> Vazio: sem fonte e sem patrimônio
  [*] --> SemPatrimonio: com fonte, sem patrimônio
  [*] --> AntesDoInicio: mês antes do início
  [*] --> Completo: mês desde o início, sem espera
  [*] --> Parcial: espera no mês ou num mês anterior
  Vazio --> SemPatrimonio: informa uma fonte
  Vazio --> Completo: informa o patrimônio
  SemPatrimonio --> Completo: informa o patrimônio
  Completo --> Parcial: uma Divisão passa a esperar
  Parcial --> Completo: a Divisão fica completa ou congelada
```

Texto alternativo: sem fonte nem patrimônio, o bloco está vazio; com fonte e sem patrimônio, pede o patrimônio; um mês antes do início mostra o mês de início; os demais meses estão completos ou parciais. Informar o patrimônio leva ao saldo; uma Divisão que passa a esperar deixa o mês (e os seguintes) parciais, e volta a completo quando a Divisão sai da espera. Negativo não é um estado: é o mesmo bloco com o sinal e a palavra (BR4.4).

### Boas-vindas

```mermaid
stateDiagram-v2
  [*] --> Mostrar: sem fonte, sem patrimônio, sem a marca
  [*] --> NaoMostrar: tem fonte ou patrimônio ou a marca
  Mostrar --> NaoMostrar: Fazer depois (grava a marca)
  Mostrar --> NaoMostrar: informa uma fonte ou o patrimônio
```

Texto alternativo: as boas-vindas aparecem enquanto a pessoa não tem fonte nem patrimônio e não escolheu "Fazer depois"; escolher adiar, ou informar uma fonte ou o patrimônio, as encerra de vez. A marca nunca volta a vazio.

## Mudanças nos contratos (todas acrescentam; nenhuma quebra)

A atualização de `contract-summary.md` entra na Geração de Código, junto com o código, como em U3.

| Contrato | Mudança | Regra |
|---|---|---|
| 2. `LedgerPortV2` | `listMyMonthExpenses(month)`: os gastos do mês de todos os organizadores em que a pessoa é membro ativo, com `ExpenseViewV2` | BR5.4 |
| 2. `LedgerPortV2` | `getMyShareInputs` passa a incluir os meses dos organizadores deixados, até o mês da saída, e marca o organizador como deixado; as somas saem de uma função restrita (decisão de U3 sobre NFR1.23); `ensureMonth` não roda para organizadores deixados | BR3.3, F5 |
| 3. `IncomeSplitPortV1` | `getMyShares` devolve a situação na ordem de BR3.2: `frozen`, depois `no-split` (menos de 2 membros ativos, o que inclui converter a espera de um organizador de um só membro), depois `waiting`, depois `complete`; e inclui os meses dos organizadores deixados até a saída, com a cota só nos congelados | BR3.2, BR3.3 |
| 11. `app.month_split` e congelamento | Nova leitura, só acrescenta: a cota congelada e a situação de um mês de organizador deixado | BR3.3 |
| 3. `IncomeSplitPortV1` | `listWaitingSplits(from, to)` por intervalo, e cada `missingMembers[]` ganha `isCaller` | BR6.3, BR4.3 |
| 4. `MonthlyOverviewPortV2` | `getMonthExpenseTotals` devolve também `outsideTotalCents` (aguardando e recusados) | BR7.4 |
| 5. `PersonalBalancePortV1` | `MonthBalanceV1.partial[]` ganha `month` e o motivo `earlier-month-partial`; `getMonthBalance` antes do início responde VALIDATION `month.beforeStart`; `byCategory` pode ter uma linha sem categoria; nova `getMyMonthExpenses(month)` com as linhas de BR5.4 | BR4.3, BR1.3, BR3.7, BR5.4 |
| Account | Ler a situação das boas-vindas e gravar "Fazer depois" | BR2.1, BR2.3 |
| 15. Exclusão | `app.delete_my_starting_wealth_on_account_deletion()` | BR8.4 |

**Limite da leitura dos organizadores deixados (BR3.3, BR8.1, BR8.2).** É a única leitura nova que passa da regra "só membro ativo" dos contratos 3 e 11, e vale só assim:
- quem lê é a própria pessoa, identificada pela participação encerrada que é dela (a pessoa do vínculo encerrado), nunca por um parâmetro de pessoa;
- volta só os valores dela: as somas dos gastos que contam para ela, a cota congelada dela e a situação de cada mês;
- nunca volta outros membros, renda, proporção de outra pessoa, descrições ou gastos um a um (por isso a lista do mês mostra só a linha de resumo, BR5.4);
- só os meses até o mês da saída.

O desenho não funcional define a função restrita e os testes de privacidade dessa leitura.

## Modelo (vista derivada de `entities.md`)

```mermaid
erDiagram
  PERSON ||--o| STARTING_WEALTH : "informa"
  PERSON ||--|| USER_PROFILE : "tem"
  STARTING_WEALTH ||--o{ MONTH_BALANCE : "é o início de"
  MONTH_BALANCE ||--o{ MY_SHARE_LINE : "soma"
  ORGANIZER ||--o{ MY_SHARE_LINE : "por organizador"
  CATEGORY |o--o{ MY_SHARE_LINE : "por categoria"
  TRANSACTION ||--o| MONTH_EXPENSE_LINE : "vira linha"
  STARTING_WEALTH {
    identifier personId
    integer amountCents
    month startMonth
  }
  USER_PROFILE {
    timestamp welcomeDeferredAt
  }
  MONTH_BALANCE {
    month month
    integer openingCents
    integer incomeCents
    integer myExpensesCents
    integer closingCents
  }
```

Texto alternativo: cada pessoa tem no máximo um patrimônio informado e um perfil, que ganha a marca de "Fazer depois". O patrimônio é o início de todos os saldos de mês, que são calculados e somam as linhas da minha parte, cada uma de um organizador e, salvo a linha da cota congelada, de uma categoria. Cada gasto vira no máximo uma linha da lista do mês. Só o patrimônio e a marca são guardados.

## Regras (vista derivada de `rules.md`)

| Grupo | Regras | Resumo |
|---|---|---|
| Patrimônio | BR1.1 a BR1.4 | Zero ou mais; início no mês da primeira vez; antes dele, sem saldo; mudar o valor muda todos os meses |
| Boas-vindas | BR2.1 a BR2.4 | Aceite antes; boas-vindas sem fonte, sem patrimônio e sem a marca; estado vazio |
| Minha parte | BR3.1 a BR3.8 | Inteiro, cota ou zero; cota pela situação da Divisão; organizador deixado até a saída; maior resto |
| Saldo | BR4.1 a BR4.6 | Fórmula; anterior igual ao final do mês anterior; parcial que se propaga; negativo com texto; recálculo |
| Painel | BR5.1 a BR5.8 | Entrada; por organizador; por categoria; lista; filtros; meses; entradas do mês; blocos futuros |
| Pendências | BR6.1 a BR6.6 | Para confirmar; recusados; esperas da pessoa; texto; marca no organizador; bloco do painel |
| Organizador | BR7.1 a BR7.5 | Saídas e minha parte; Pessoal; sem entradas menos gastos; fora do total; CSV |
| Privacidade | BR8.1 a BR8.4 | Só a pessoa; sem renda alheia; registros sem valores; exclusão |

## Casos de borda

| Caso | O que acontece | Regra |
|---|---|---|
| Patrimônio R$ 0,00 | Aceito; o saldo anterior do mês de início é R$ 0,00 | BR1.1 |
| Patrimônio negativo | Erro no campo, valor mantido | BR1.1 |
| Mês antes do início | "Seu saldo começa em [mês]."; os gastos do mês continuam nos outros blocos | BR1.3 |
| Divisão espera num mês sem gasto Dividido | O mês não fica parcial | BR4.3 |
| Divisão espera em dezembro, janeiro completo | Janeiro e os seguintes ficam parciais, com o motivo de dezembro | BR4.3, Q1 |
| Organizador com um só membro ativo, mesmo sem renda ou consentimento | Dividida conta 100%, sem espera e sem "parcial" | BR3.2 |
| Mês congelado com gastos Divididos apagados depois | A cota guardada vai para a linha "Divisão congelada" | BR3.7 |
| A pessoa saiu da "Casa" em março | Dezembro a março contam (cota só nos meses congelados); abril em diante, nada; a lista mostra uma linha de resumo da "Casa" | BR3.3, BR5.4 |
| Mês da Divisão esperando quando a pessoa saiu, ou o próprio mês da saída, com gasto Dividido | Conta zero de cota e fica "parcial" com o motivo left-unsettled, que não some e se propaga | BR3.3, BR4.3 |
| Organizador deixado com minha parte no mês | Uma linha "Casa (você saiu)" em "Gastos por categoria" e na lista, sem categoria e fora do filtro de categoria de R6; os nomes das categorias dele não são lidos | BR5.3, BR5.4, BR5.5 |
| Cota 100 com dois gastos Divididos de 100 em Mercado e um em Saúde | Mercado 67, Saúde 33; os dois gastos de Mercado somam 67; o rodapé de R6 filtrado por Mercado dá 67 | BR3.6, BR5.5 |
| Mais de 100 gastos para confirmar | O bloco diz "100 ou mais" e a tela mostra os 100 mais recentes | BR6.6 |
| Organizador apagado | Sai do saldo inteiro | BR3.4 |
| Outro membro muda um gasto Dividido de dezembro | O saldo de dezembro e dos seguintes da pessoa muda na próxima abertura | BR4.5 |
| Saldo negativo | "−R$ 350,00 (negativo)", nada bloqueado | BR4.4 |
| "Mercado" e "mercado" em organizadores diferentes | Uma linha só em "Gastos por categoria" | BR5.3 |
| Soma das linhas diferente do topo | Erro de programação: o bloco falha e o registro guarda o código | F6 |

## Desempenho

O saldo calculado na leitura percorre do mês de início ao mês pedido com três leituras por intervalo (entradas, minha parte e Divisão), nunca uma por mês e organizador. O teste do ADR-012 (36 meses, 3 organizadores, até 3 s no 4G e 1 s de servidor) vem logo depois da porta do PersonalBalance, antes das telas (B4). As metas e a função restrita das somas são fixadas no desenho não funcional.
