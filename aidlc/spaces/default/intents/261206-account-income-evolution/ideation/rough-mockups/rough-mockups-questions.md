# Esboços de Tela — Perguntas

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`.

## Já decidido na primeira entrega (não perguntado de novo)

- Celular primeiro; no computador as mesmas telas ficam centralizadas, com no máximo cerca de 480 px de largura útil (primeira entrega, `rough-mockups-questions.md` Q4; `AppShell`).
- Acessibilidade WCAG 2.1 AA (primeira entrega, Q5).
- Design system Orçabeto já existente (`ui-kit`: `BalanceCard`, `QuickAdd`, `SplitMode`, `OrganizerTabs`, `MonthNav`, `CategoryBars`, `CardDialog` e outros), interface em português do Brasil e valores em BRL (`team.md`, Code Style).
- Hoje, depois de entrar, a pessoa cai em `/inicio`, a tela do organizador, com o seletor de organizadores, as abas do mês e um link para o Perfil no topo. Não há barra de navegação embaixo.

## Q1. [Design] Onde fica o painel geral?

O painel geral junta todos os organizadores da pessoa (intent-statement). Hoje a primeira tela depois de entrar é a do organizador.

A. O painel geral vira a primeira tela depois de entrar; dele a pessoa abre cada organizador
B. A primeira tela continua sendo o organizador; o painel geral abre por um botão no topo
C. Uma barra embaixo com três destinos: Painel, Organizadores e Perfil
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Design] Onde a pessoa configura os rendimentos e o patrimônio?

Os rendimentos saem dos organizadores e passam para o perfil; enquanto alguém não configurar, a Divisão do mês espera e avisa quem falta (scope-document).

A. Num item novo do Perfil ("Rendimentos e patrimônio"); na primeira vez, um passo de boas-vindas logo depois de entrar leva até ele
B. Só no item do Perfil, com um aviso no painel geral até a pessoa configurar
C. Num passo de boas-vindas obrigatório antes de usar o produto
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Design] Onde a pessoa ajusta o rendimento de um mês específico?

Cada fonte tem um valor padrão que se repete; num mês, ele pode ser ajustado (13º, hora extra, freela), e a Divisão daquele mês usa o ajustado (scope-definition Q1).

A. No painel geral, no mês aberto, tocando nas entradas do mês
B. Em Perfil > Rendimentos, escolhendo o mês
C. Nos dois lugares
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Design] Como a pessoa escolhe de quem é o gasto ao lançar num organizador compartilhado?

Um gasto pode ser dividido, só de quem lançou ou só da outra pessoa (intent-backlog IB-04). Hoje o lançamento tem a escolha entre dividida e individual.

A. Três opções lado a lado, logo abaixo do valor: Dividida / Só minha / Só de [nome]; começa em Dividida (com mais de dois membros, a última abre a lista de membros)
B. As mesmas três opções, começando na última usada naquele organizador
C. Escondido em "Mais opções", sempre começando em Dividida
D. Ainda não definido
X. Other (please specify)

[Answer]: X. para o ponto de quem é o gasto organizado, uma coisa que quero adicionar é quando voce lancar um gasto para outra pessoa ela precisa confirmar, mas acho valido a opçao dos 3 opcoes (as três opções lado a lado; a opção inicial e a confirmação seguem em Q9 e Q10)

## Q5. [Design] O que aparece primeiro no painel geral?

Define a ordem dos blocos na tela, de cima para baixo.

A. O saldo do mês no topo (saldo anterior + entradas − minha parte nas saídas − aplicações = saldo que passa para o mês seguinte); depois os gastos por organizador e por categoria; depois cartões, investimentos e VR/VA
B. O patrimônio total (saldo + caixinhas) no topo; depois o saldo do mês e o resto na mesma ordem
C. Os gastos por categoria no topo (com o que mais gasto); o saldo em segundo
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q6. [Design] Onde ficam o cartão compartilhado e a fatura?

Hoje os cartões ficam em Perfil > Cartões e servem só para encaixar parcelas. A fatura ganha situação (paga, paga em parte, em aberto), pagamento e repasse (intent-backlog IB-07, IB-08).

A. Em Perfil > Cartões: cada cartão abre a fatura do mês, com pagamento e repasse; o painel geral mostra as faturas em aberto com atalho para elas
B. Numa seção "Cartões" própria do painel geral, com as faturas e os convites
C. Dentro do organizador compartilhado, numa aba nova
D. Ainda não definido
X. Other (please specify)

[Answer]: B

## Q7. [Design] Onde ficam os investimentos e o VR/VA?

Investimentos são caixinhas à mão (IB-09); o VR/VA tem saldos separados do dinheiro (IB-10).

A. Cada um como um bloco do painel geral, que abre a sua própria tela
B. Como itens do Perfil
C. Como destinos de uma barra embaixo
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q8. [Produto] O que o organizador mostra no topo, agora que ele guarda só saídas?

Hoje o topo do organizador mostra um resumo com a renda do mês. Com as entradas no perfil, o organizador passa a ter só saídas e a Divisão (scope-document).

A. O total de saídas do mês e a minha parte nelas
B. Só o total de saídas do mês
C. O total de saídas e a parte de cada membro
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q9. [Design] Em qual das três opções o lançamento começa?

Na Q4 você escolheu as três opções lado a lado (Dividida / Só minha / Só de [nome]). Falta só a opção que já vem marcada.

A. Sempre em Dividida
B. Na última usada naquele organizador
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q10. [Produto] O que acontece com um gasto lançado "Só de [nome]" até a outra pessoa confirmar?

Na Q4 você pediu que um gasto lançado para a outra pessoa precise da confirmação dela. Isso muda o saldo de quem e quando (scope-document, "De quem é cada gasto").

A. Fica "aguardando confirmação" e ainda não desconta de ninguém; se ela recusar, quem lançou decide: passar para Só minha, Dividida ou apagar
B. Já desconta da outra pessoa ao ser lançado; se ela recusar, volta para quem lançou
C. Desconta de quem lançou enquanto não é confirmado; ao confirmar, passa para a outra pessoa
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- O painel geral vira a primeira tela depois de entrar; dele a pessoa abre cada organizador (Q1).
- Rendimentos e patrimônio ficam num item novo do Perfil; na primeira vez, um passo de boas-vindas leva até ele (Q2).
- O ajuste do rendimento de um mês é feito no painel geral, tocando nas entradas do mês aberto (Q3).
- Ao lançar num organizador compartilhado, três opções lado a lado (Dividida / Só minha / Só de [nome]), sempre começando em Dividida (Q4, Q9).
- Um gasto "Só de [nome]" precisa da confirmação da outra pessoa; até lá fica "aguardando confirmação" e não desconta de ninguém; se ela recusar, quem lançou decide entre Só minha, Dividida ou apagar (Q4, Q10).
- O painel geral começa pelo saldo do mês (anterior + entradas − minha parte nas saídas − aplicações); depois gastos por organizador e por categoria; depois cartões, investimentos e VR/VA (Q5).
- Cartões, faturas, pagamento, repasse e convites ficam numa seção "Cartões" do próprio painel geral; o cadastro de cartões sai de Perfil > Cartões e vai para ela (Q6).
- Investimentos e VR/VA são blocos do painel geral, cada um abrindo a sua tela (Q7).
- O topo do organizador mostra o total de saídas do mês e a minha parte nelas (Q8).
- Continua valendo da primeira entrega: celular primeiro com coluna de até 480 px no computador, WCAG 2.1 AA e o design system Orçabeto.

- Looks correct
- Request changes

[Answer]: Looks correct
