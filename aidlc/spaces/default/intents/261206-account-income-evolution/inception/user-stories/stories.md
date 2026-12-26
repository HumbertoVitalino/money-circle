# Histórias de Usuário — Dinheiro no nível da pessoa

**Entradas:**
- `inception/requirements-analysis/requirements.md` (FR1 a FR17, NFR1 a NFR10, Premissas e Fora do escopo);
- `personas.md`;
- `inception/practices-discovery/team-practices.md` (team-practices: fatia fina e entrega por fatia);
- `codekb/money-circle/business-overview.md` (business-overview) e `codekb/money-circle/component-inventory.md` (component-inventory: Web App, UiKit, IncomeSplit, Ledger, MonthlyOverview);
- as respostas de `user-stories-questions.md`: duas personas (Q1), grupos por fatia e fluxo (Q2) e histórias de tamanho médio, perto de uma por requisito (Q3).

**Personas:** P1 — Carla, que organiza sozinha; P2 — Rafa e Ana, o casal. Caio aparece só como terceiro membro de um organizador, quando a regra precisa dele.

**Números dos exemplos:** salvo quando a história diz outra coisa, Rafa tem R$ 6.000,00 e Ana R$ 4.000,00 de renda no mês, e a Divisão da "Casa" fica em 60% para Rafa e 40% para Ana. Todo valor é em centavos exatos (NFR3).

**Prioridade:** MoSCoW. Tudo o que está nos requisitos é Must Have, porque a produção recebe as quatro fatias juntas (`requirements.md`, Restrições). A fronteira de cada entrega é decidida no Planejamento de Entregas.

**Fatia fina (team-practices):** US1.1 (criar uma fonte, AC1.1.1) e US1.2 (a Divisão com a renda do perfil), com a migração de US1.5 (AC1.5.3 e AC1.5.4), porque a troca de estrutura acontece numa entrega só. Ela entra em `develop` num pull request próprio e é conferida em homologação antes do resto da fatia 1.

**INVEST:** cada história entrega algo que a pessoa usa e confere sozinha, e tem critérios Dado/Quando/Então de passa/falha. As dependências são técnicas: a história precisa que algo exista, não que seja feita logo depois.

**Critérios novos sem regra nova:** os grupos de requisitos que não tinham critério de aceite (FR4, FR8 a FR11 e FR15 a FR17) ganham critérios aqui. Eles só tornam testável o que os requisitos já dizem. Quando um critério depende de uma premissa de `requirements.md`, ele diz isso.

---

## Grupo 1 — Fatia 1: a renda no perfil

### US1.1 — Informar as fontes de rendimento uma vez
- **História:** Como Ana (P2), quero cadastrar minhas fontes de rendimento no Perfil, para não digitar o salário de novo em cada organizador.
- **Prioridade:** Must · **Requisitos:** FR1.1, FR1.2, FR1.4, FR1.5, NFR3 · **Depende de:** —
- **AC1.1.1:** Dado que criei a fonte "Salário" de R$ 5.000,00 a partir de dezembro, quando abro fevereiro, então as entradas de fevereiro mostram R$ 5.000,00 dessa fonte, sem nenhum lançamento novo.
- **AC1.1.2:** Dado as fontes "Salário 1ª parte" de R$ 3.000,00 e "Salário 2ª parte" de R$ 2.000,00, quando abro o mês, então as entradas das fontes somam R$ 5.000,00.
- **AC1.1.3:** Dado o valor padrão R$ 0,00 ou R$ 10.000.000,00, quando salvo, então o campo mostra o erro e o que digitei continua lá.
- **AC1.1.4:** Dado a fonte de R$ 5.000,00 desde dezembro, quando em março mudo o valor padrão para R$ 5.500,00, então dezembro, janeiro e fevereiro continuam com R$ 5.000,00, e março em diante mostra R$ 5.500,00.
- **AC1.1.5:** Dado que encerro a fonte a partir de abril, quando abro março e abril, então março mostra o valor dela e abril não mostra.

### US1.2 — Ver a Divisão da casa usar a renda do perfil (fatia fina)
- **História:** Como Rafa (P2), quero que a Divisão da "Casa" use a renda que informei no Perfil, para dividir os gastos pela proporção da renda sem lançar a renda ali.
- **Prioridade:** Must · **Requisitos:** FR5.1, FR5.2, FR5.3, FR5.4, NFR2 · **Depende de:** US1.1
- **AC1.2.1:** Dado Rafa com fontes de R$ 6.000,00 e Ana com R$ 4.000,00 em dezembro, os dois com consentimento na "Casa", e um gasto Dividido de R$ 1.000,00, quando a Divisão de dezembro é aberta, então Rafa fica com R$ 600,00 e Ana com R$ 400,00.
- **AC1.2.2:** Dado que Ana não tem nenhuma fonte vigente em dezembro, quando a Divisão é aberta, então ela diz que falta a renda de Ana e não calcula cotas, e um gasto novo ainda pode ser registrado na "Casa".
- **AC1.2.3:** Dado que Ana tem fontes mas não deu o consentimento na "Casa", quando a Divisão é aberta, então ela diz que falta o consentimento de Ana.
- **AC1.2.4:** Dado que Ana escolheu visibilidade por proporção, quando Rafa abre a Divisão, então ele vê 40% para Ana, e nenhuma resposta do servidor leva o valor da renda de Ana.
- **AC1.2.5:** Dado o pedido de consentimento, quando Ana o lê, então o texto fala da renda informada no Perfil, e não de uma renda digitada no organizador.
- **AC1.2.6:** Dado que Ana lançou uma entrada avulsa de R$ 1.000,00 em dezembro, quando a Divisão de dezembro é aberta, então a renda de Ana nela continua R$ 4.000,00.

### US1.3 — Ajustar a renda de um mês e lançar uma entrada avulsa
- **História:** Como Carla (P1), quero ajustar o valor de uma fonte num mês e lançar uma entrada avulsa, para que o mês mostre o que de fato entrou.
- **Prioridade:** Must · **Requisitos:** FR1.3, FR1.6, FR5.5, FR5.6, FR7.6, FR8.7 · **Depende de:** US1.1
- **AC1.3.1:** Dado dezembro ajustado para R$ 7.500,00 numa fonte de R$ 5.000,00, quando abro janeiro, então janeiro mostra R$ 5.000,00.
- **AC1.3.2:** Dado o ajuste de dezembro desfeito, quando abro dezembro, então ele volta a R$ 5.000,00.
- **AC1.3.3:** Dado que ajusto dezembro para R$ 0,00, quando salvo, então o ajuste é aceito e a fonte entra com R$ 0,00 em dezembro.
- **AC1.3.4:** Dado que estou no painel em dezembro, quando ajusto ali o valor de uma fonte, então o ajuste vale só para dezembro.
- **AC1.3.5:** Dado que lancei no Perfil uma entrada avulsa de R$ 800,00 com data em dezembro, quando abro o saldo de dezembro, então as entradas do mês estão R$ 800,00 maiores.
- **AC1.3.6:** Dado a Divisão de dezembro da "Casa" não congelada, quando Ana ajusta dezembro para R$ 6.000,00, então a Divisão de dezembro passa a 50% para cada um.
- **AC1.3.7:** Dado que Ana retira o consentimento em dezembro e o mês congela com 60% e 40%, quando Rafa depois ajusta dezembro para R$ 8.000,00, então a Divisão de dezembro continua em 60% e 40%.
- **AC1.3.8:** Dado dezembro congelado com Ana em 40%, quando Ana abre o saldo de dezembro, então a parte dela num gasto Dividido de R$ 1.000,00 é R$ 400,00.

### US1.4 — Começar pelas boas-vindas e informar o patrimônio
- **História:** Como Carla (P1), quero informar minhas fontes e o meu patrimônio num passo de boas-vindas, para começar a ver meu saldo sem procurar onde configurar.
- **Prioridade:** Must · **Requisitos:** FR2.1, FR2.2, FR2.3, FR3.1, FR3.2, FR3.3, FR8.9 · **Depende de:** US1.1
- **AC1.4.1:** Dado que é a minha primeira entrada depois desta mudança, ou numa conta nova, quando entro, então vejo o passo de boas-vindas para informar fontes e patrimônio.
- **AC1.4.2:** Dado que pulei as boas-vindas, quando abro o painel sem fontes nem patrimônio, então vejo um estado vazio que leva às boas-vindas, e o item de rendimentos do Perfil também leva a elas.
- **AC1.4.3:** Dado que há textos legais novos para aceitar, quando entro, então o aceite aparece antes das boas-vindas.
- **AC1.4.4:** Dado o patrimônio de R$ 10.000,00 informado em dezembro, quando abro novembro, então o painel diz que não há saldo para aquele mês, em vez de mostrar R$ 0,00.
- **AC1.4.5:** Dado que informo R$ 0,00 de patrimônio, quando salvo, então o valor é aceito e o saldo anterior de dezembro é R$ 0,00.
- **AC1.4.6:** Dado que mudo o patrimônio informado de R$ 10.000,00 para R$ 12.000,00, quando abro qualquer mês desde dezembro, então o saldo final dele está R$ 2.000,00 maior.
- **AC1.4.7:** Dado um patrimônio negativo, quando salvo, então o campo mostra o erro (premissa de `requirements.md`: o patrimônio pode ser zero, mas não negativo).

### US1.5 — Lançar entradas só no Perfil
- **História:** Como Rafa (P2), quero que os organizadores só ofereçam gastos, para não lançar a mesma renda em dois lugares.
- **Prioridade:** Must · **Requisitos:** FR4.1, FR4.2 · **Depende de:** US1.1
- **AC1.5.1:** Dado a "Casa" ou o Pessoal, quando abro o registro rápido, então só posso lançar gasto, e só categorias de gasto são oferecidas.
- **AC1.5.2:** Dado um gasto já registrado num organizador, quando o edito, então não consigo transformá-lo em entrada.
- **AC1.5.3:** Dado o banco de homologação com rendas mensais por vínculo e lançamentos de entrada, quando a migração roda, então não sobra nenhuma renda por vínculo nem lançamento de entrada, e os gastos que existiam continuam lá, com os mesmos valores.
- **AC1.5.4:** Dado um banco sem dados, como o de produção, quando a mesma migração roda, então ela termina sem erro e deixa a mesma estrutura de homologação.

---

## Grupo 2 — Fatia 1: de quem é cada gasto

### US2.1 — Dizer de quem é o gasto
- **História:** Como Rafa (P2), quero marcar um gasto como Dividida, Só minha ou Só da Ana, para que cada um arque com o que é seu.
- **Prioridade:** Must · **Requisitos:** FR6.1, FR6.2, FR6.3, FR6.8 · **Depende de:** US1.2
- **AC2.1.1:** Dado o registro rápido na "Casa", quando o abro, então a opção já vem em Dividida.
- **AC2.1.2:** Dado um gasto Dividido de R$ 1.000,00, quando ele é salvo, então desconta R$ 600,00 de Rafa e R$ 400,00 de Ana.
- **AC2.1.3:** Dado um gasto "Só minha" de R$ 150,00 lançado por Rafa, quando ele é salvo, então desconta R$ 150,00 de Rafa e nada de Ana, sem pedir confirmação.
- **AC2.1.4:** Dado o Pessoal, quando abro o registro rápido, então não há opção de "de quem é", e o gasto conta 100% para mim.
- **AC2.1.5:** Dado o organizador "Viagem" com Rafa, Ana e Caio, quando Rafa escolhe "Só de", então ele escolhe entre Ana e Caio.
- **AC2.1.6:** Dado um gasto Dividido já salvo, quando Rafa o muda para "Só da Ana", então ele passa a aguardar a confirmação de Ana e deixa de descontar dos dois.

### US2.2 — Confirmar ou recusar um gasto lançado para mim
- **História:** Como Ana (P2), quero confirmar ou recusar um gasto que Rafa lançou como só meu, e que Rafa decida o que fazer quando eu recusar, para que nada desconte do meu saldo sem eu concordar.
- **Prioridade:** Must · **Requisitos:** FR6.4, FR6.5, FR6.6 · **Depende de:** US2.1
- **AC2.2.1:** Dado que Rafa lança R$ 200,00 "Só da Ana", quando Ana ainda não respondeu, então nem Rafa nem Ana têm esse valor descontado, o gasto aparece na lista da "Casa" marcado "aguardando confirmação" e fica fora dos totais da Divisão.
- **AC2.2.2:** Dado o gasto pendente, quando Ana confirma, então ele desconta R$ 200,00 de Ana.
- **AC2.2.3:** Dado o gasto pendente, quando Rafa ou Caio tentam confirmá-lo ou recusá-lo, inclusive pelo servidor, então a ação é negada.
- **AC2.2.4:** Dado o gasto pendente há 30 dias, quando Ana abre o painel, então ele continua aguardando confirmação, sem ter mudado sozinho.
- **AC2.2.5:** Dado que Ana recusou, quando Rafa abre o painel, então vê o gasto recusado como pendência dele, e o gasto não desconta de ninguém.
- **AC2.2.6:** Dado o gasto recusado, quando Rafa escolhe Dividida, então ele desconta R$ 120,00 de Rafa e R$ 80,00 de Ana e sai das pendências.
- **AC2.2.7:** Dado o gasto recusado, quando Rafa escolhe Só minha, então desconta R$ 200,00 de Rafa; quando escolhe apagar, então o gasto some da lista e do painel.
- **Observação:** o que acontece com um gasto pendente ou recusado de quem sai do organizador fica para o desenho funcional (`requirements.md`, Perguntas em aberto).

### US2.3 — Confirmar de novo depois de uma mudança
- **História:** Como Ana (P2), quero confirmar de novo quando um gasto já confirmado muda de valor, de data ou de dono, para não arcar com algo diferente do que aceitei.
- **Prioridade:** Must · **Requisitos:** FR6.7 · **Depende de:** US2.2
- **AC2.3.1:** Dado o gasto de R$ 200,00 confirmado por Ana, quando Rafa muda o valor para R$ 250,00, então ele volta a aguardar confirmação e deixa de descontar de Ana.
- **AC2.3.2:** Dado o gasto confirmado, quando Rafa muda a data dele, então ele volta a aguardar confirmação.
- **AC2.3.3:** Dado o gasto confirmado, quando Rafa muda só a descrição ou a categoria, então ele continua confirmado e descontando R$ 200,00 de Ana.
- **AC2.3.4:** Dado uma compra de R$ 600,00 em 3 parcelas lançada "Só da Ana", quando Ana confirma, então a confirmação vale para as três parcelas (premissa de `requirements.md` sobre parcelas e séries).

---

## Grupo 3 — Fatia 1: o saldo e o painel

### US3.1 — Ver o saldo do mês
- **História:** Como Carla (P1), quero ver quanto eu tinha, quanto entrou, quanto saiu, quanto apliquei e quanto sobrou no mês, para saber quanto dinheiro tenho de fato.
- **Prioridade:** Must · **Requisitos:** FR7.1, FR7.2, FR7.3, FR7.4, FR8.2, NFR3, NFR6 · **Depende de:** US1.4
- **AC3.1.1:** Dado o patrimônio de R$ 10.000,00 informado em dezembro, entradas de R$ 6.000,00, minha parte nas saídas de R$ 2.820,00 e uma aplicação de R$ 500,00, quando abro dezembro, então o topo mostra saldo anterior R$ 10.000,00, entradas R$ 6.000,00, minha parte nas saídas R$ 2.820,00, aplicações R$ 500,00 e saldo final R$ 12.680,00.
- **AC3.1.2:** Dado o saldo final de dezembro de R$ 12.680,00, quando abro janeiro, então o saldo anterior de janeiro é R$ 12.680,00.
- **AC3.1.3:** Dado em dezembro R$ 300,00 no Pessoal de Rafa, um gasto Dividido de R$ 1.000,00 na "Casa", um "Só da Ana" confirmado de R$ 200,00 e um "Só da Ana" aguardando de R$ 50,00, quando cada um abre dezembro, então a parte de Rafa nas saídas é R$ 900,00 e a de Ana é R$ 600,00.
- **AC3.1.4:** Dado uma compra de R$ 300,00 no Pessoal, num cartão cuja fatura cai em janeiro, quando abro dezembro e janeiro, então ela conta na minha parte de janeiro, e não na de dezembro.
- **AC3.1.5:** Dado um saldo final de −R$ 350,00, quando abro o mês, então o valor aparece com o sinal de menos e um texto que diz que o saldo está negativo, não só pela cor, e continuo podendo registrar gastos.
- **AC3.1.6:** Dado que a Divisão da "Casa" em dezembro espera a renda de Ana, quando Rafa abre dezembro, então a cota dele nos gastos Divididos da "Casa" não é descontada e o saldo aparece marcado "parcial", com o motivo (premissa de `requirements.md` sobre a Divisão em espera).

### US3.2 — Ver o saldo corrigido quando um mês passado muda
- **História:** Como Carla (P1), quero que mudar um lançamento antigo corrija o saldo daquele mês e dos seguintes, para confiar no número que vejo.
- **Prioridade:** Must · **Requisitos:** FR7.5, NFR3, NFR9 · **Depende de:** US3.1
- **AC3.2.1:** Dado saldos finais de R$ 12.680,00 em dezembro e R$ 13.000,00 em janeiro, quando aumento em R$ 100,00 um gasto do Pessoal de dezembro, então dezembro passa a R$ 12.580,00 e janeiro a R$ 12.900,00.
- **AC3.2.2:** Dado que Rafa aumenta em R$ 100,00 um gasto Dividido de dezembro na "Casa", quando Ana abre o painel logo depois, então o saldo final de Ana em dezembro e em janeiro já está R$ 40,00 menor.
- **AC3.2.3:** Dado que apago uma entrada avulsa de R$ 800,00 de dezembro, quando abro janeiro, então o saldo anterior de janeiro está R$ 800,00 menor.

### US3.3 — Ver todos os meus gastos num painel só
- **História:** Como Rafa (P2), quero abrir o produto e ver meu saldo e meus gastos de todos os organizadores, por organizador e por categoria, para entender para onde foi meu dinheiro sem abrir cada organizador.
- **Prioridade:** Must · **Requisitos:** FR8.1, FR8.3, FR8.4, FR8.5, FR8.7, FR8.8 · **Depende de:** US3.1
- **AC3.3.1:** Dado que entro no produto, quando a entrada termina, então a primeira tela é o painel geral.
- **AC3.3.2:** Dado em dezembro R$ 300,00 no Pessoal de Rafa e um gasto Dividido de R$ 1.000,00 na "Casa", quando Rafa abre "Gastos por organizador", então vê "Pessoal" com minha parte R$ 300,00 e "Casa" com minha parte R$ 600,00, e as duas linhas somam os R$ 900,00 de minha parte nas saídas do topo.
- **AC3.3.3:** Dado R$ 200,00 de Mercado no Pessoal de Rafa e um gasto Dividido de R$ 500,00 de Mercado na "Casa", quando Rafa abre "Gastos por categoria", então Mercado mostra R$ 500,00.
- **AC3.3.4:** Dado a lista de gastos do mês, quando Rafa a abre, então cada gasto mostra de qual organizador e de qual categoria ele vem.
- **AC3.3.5:** Dado que estou em dezembro, quando vou para novembro, então o topo, as seções e a lista passam a mostrar novembro.
- **AC3.3.6:** Dado que só a fatia 1 foi entregue, quando abro o painel, então ele não mostra blocos de cartões, investimentos nem VR/VA.

### US3.4 — Ver o que está esperando por mim
- **História:** Como Ana (P2), quero ver no painel tudo o que depende de mim, para não deixar um gasto ou uma Divisão parados.
- **Prioridade:** Must · **Requisitos:** FR8.6, FR6.6, FR5.3, NFR6 · **Depende de:** US2.2, US3.3
- **AC3.4.1:** Dado um gasto "Só da Ana" aguardando, quando Ana abre o painel, então ele aparece nas pendências com o organizador e o valor, e ela pode confirmar ou recusar dali.
- **AC3.4.2:** Dado o mesmo gasto, quando Rafa abre a "Casa", então vê o gasto com a marca de que aguarda a confirmação de Ana.
- **AC3.4.3:** Dado que a Divisão da "Casa" espera a renda de Ana, quando Ana abre o painel, então uma pendência diz que falta a renda dela na "Casa" e leva aos rendimentos do Perfil.
- **AC3.4.4:** Dado qualquer pendência, quando ela aparece, então é identificada por texto, e não só pela cor.

### US3.5 — Ver no topo do organizador a minha parte
- **História:** Como Rafa (P2), quero ver no topo da "Casa" o total de saídas do mês e a minha parte nelas, para saber o peso da casa no meu mês.
- **Prioridade:** Must · **Requisitos:** FR4.3, FR9.1, FR9.2 · **Depende de:** US1.2
- **AC3.5.1:** Dado na "Casa" em dezembro um gasto Dividido de R$ 1.000,00 e um "Só da Ana" confirmado de R$ 200,00, quando Rafa abre a "Casa", então o topo mostra total de saídas R$ 1.200,00 e minha parte R$ 600,00.
- **AC3.5.2:** Dado o Pessoal de Carla com R$ 300,00 em gastos no mês, quando ela o abre, então o topo mostra total de saídas R$ 300,00.
- **AC3.5.3:** Dado qualquer organizador, quando o abro, então o topo não mostra mais "entradas menos gastos".

---

## Grupo 4 — Fatia 2: cartões, fatura e repasse

### US4.1 — Cuidar dos meus cartões no painel
- **História:** Como Carla (P1), quero criar, renomear, mudar o fechamento e arquivar meus cartões numa seção do painel, para encontrá-los junto com o resto do meu dinheiro.
- **Prioridade:** Must · **Requisitos:** FR10.1, FR10.2, FR8.8 · **Depende de:** US3.3
- **AC4.1.1:** Dado a fatia 2 entregue, quando abro o painel, então há a seção "Cartões", e o Perfil não tem mais a lista de cartões.
- **AC4.1.2:** Dado um cartão com fechamento no dia 25, quando mudo para o dia 3 e salvo, então o cartão mostra o fechamento no dia 3.
- **AC4.1.3:** Dado que arquivo um cartão, quando abro o registro rápido, então ele não é mais oferecido para compras novas, e as compras já registradas nele continuam.

### US4.2 — Compartilhar um cartão com quem divide a casa
- **História:** Como Rafa (P2), quero convidar Ana para o meu cartão, e poder parar de compartilhar depois, para que nós dois acompanhemos a fatura que paga coisas dos dois.
- **Prioridade:** Must · **Requisitos:** FR11.1, FR11.2, FR11.3, FR8.6 · **Depende de:** US4.1
- **AC4.2.1:** Dado que Rafa e Ana dividem a "Casa", quando Rafa abre o compartilhamento do cartão, então pode convidar Ana.
- **AC4.2.2:** Dado uma pessoa que não divide nenhum organizador compartilhado ativo com Rafa, quando Rafa tenta convidá-la, inclusive pelo servidor, então o convite é negado.
- **AC4.2.3:** Dado o convite enviado, quando Ana abre o painel, então vê o convite nas pendências e pode aceitar ou recusar.
- **AC4.2.4:** Dado que Ana recusou o convite, quando ela abre o painel, então não vê o cartão de Rafa.
- **AC4.2.5:** Dado o cartão compartilhado, quando Rafa para de compartilhar ou Ana sai, então Ana deixa de ver o cartão e as faturas dele, e as compras já registradas continuam nos organizadores onde estão.
- **AC4.2.6:** Dado que Rafa e Ana deixam de dividir qualquer organizador compartilhado ativo, quando Ana abre o painel, então o cartão de Rafa não aparece mais para ela (premissa de `requirements.md` sobre o fim do compartilhamento).

### US4.3 — Registrar uma compra no cartão compartilhado
- **História:** Como Ana (P2), quero registrar uma compra no cartão de Rafa, de que tenho um adicional, para que ela entre na fatura e na Divisão certa.
- **Prioridade:** Must · **Requisitos:** FR11.4, FR7.3 · **Depende de:** US4.2, US2.1
- **AC4.3.1:** Dado que Ana é convidada do cartão, quando abre o registro rápido na "Casa" ou no Pessoal dela, então pode escolher o cartão de Rafa.
- **AC4.3.2:** Dado que Ana registra R$ 300,00 Dividido na "Casa" no cartão de Rafa, quando a fatura é aberta, então a compra está nela e, no mês da fatura, desconta R$ 180,00 de Rafa e R$ 120,00 de Ana.
- **AC4.3.3:** Dado uma compra de R$ 600,00 em 3 parcelas no cartão, quando abro as faturas, então cada parcela de R$ 200,00 está numa fatura e conta no mês dela.
- **AC4.3.4:** Dado uma compra "Só de Rafa" lançada por Ana no cartão e ainda aguardando confirmação, quando a fatura é aberta, então ela entra no total da fatura e fica fora da parte de cada um (premissa de `requirements.md` sobre compras pendentes no cartão).

### US4.4 — Ver a fatura sem expor o Pessoal do outro
- **História:** Como Ana (P2), quero ver a fatura do cartão de Rafa com o que é da casa e o que é meu em detalhe, para conferir minha parte sem que um veja as compras pessoais do outro.
- **Prioridade:** Must · **Requisitos:** FR12.1, FR12.2, NFR2 · **Depende de:** US4.3
- **AC4.4.1:** Dado na fatura de Rafa uma compra Dividida de R$ 300,00 na "Casa", uma de R$ 80,00 no Pessoal de Rafa e uma de R$ 50,00 no Pessoal de Ana, quando Ana abre a fatura, então vê o total de R$ 430,00, as compras da "Casa" e a dela em detalhe, e uma linha somada de R$ 80,00 para o Pessoal de Rafa.
- **AC4.4.2:** Dado a mesma fatura, quando Ana a pede ao servidor, então nenhuma resposta leva a descrição, a categoria ou a data da compra de R$ 80,00.
- **AC4.4.3:** Dado a mesma fatura, quando Rafa a abre, então a compra de R$ 50,00 do Pessoal de Ana aparece só somada (premissa de `requirements.md`: a privacidade do Pessoal vale para os dois lados).

### US4.5 — Pagar a fatura
- **História:** Como Rafa (P2), quero lançar o pagamento da fatura e ver se ela está paga, para saber o que falta sem descontar duas vezes do meu saldo.
- **Prioridade:** Must · **Requisitos:** FR13.1, FR13.2, FR13.3, FR13.5, NFR3, NFR6 · **Depende de:** US4.3
- **AC4.5.1:** Dado compras à vista e parcelas cuja fatura cai em janeiro pelo dia de fechamento, quando abro a fatura de janeiro, então ela reúne exatamente essas compras e parcelas.
- **AC4.5.2:** Dado uma fatura de R$ 1.000,00 sem pagamento, quando a abro, então a situação é "em aberto".
- **AC4.5.3:** Dado a mesma fatura paga em R$ 600,00, quando a abro, então a situação é "paga em parte", e o saldo de nenhum dos dois muda por causa do pagamento.
- **AC4.5.4:** Dado mais um pagamento de R$ 400,00, quando abro a fatura, então a situação é "paga".
- **AC4.5.5:** Dado qualquer situação da fatura, quando ela aparece, então é dita em texto, e não só pela cor.
- **AC4.5.6:** Dado juros de R$ 30,00 cobrados pelo banco, quando Rafa quer registrá-los, então ele os lança como um gasto, e o produto não calcula juros.

### US4.6 — Registrar o repasse da minha parte
- **História:** Como Ana (P2), quero registrar quanto passei para Rafa pela minha parte na fatura, para nós dois sabermos quanto falta acertar.
- **Prioridade:** Must · **Requisitos:** FR13.4 · **Depende de:** US4.5
- **AC4.6.1:** Dado na fatura uma compra Dividida de R$ 300,00 e uma "Só da Ana" confirmada de R$ 100,00, quando Ana abre a fatura, então a parte dela é R$ 220,00.
- **AC4.6.2:** Dado que Ana registra um repasse de R$ 150,00, quando Rafa abre a fatura, então vê o repasse, "já repassado" R$ 150,00 e "falta" R$ 70,00.
- **AC4.6.3:** Dado a mesma fatura, quando Rafa registra o repasse ao receber, então Ana vê o registro do mesmo jeito.
- **AC4.6.4:** Dado um repasse registrado, quando cada um abre o próprio saldo, então ele não mudou por causa do repasse.

---

## Grupo 5 — Fatia 3: investimentos

### US5.1 — Guardar dinheiro em caixinhas
- **História:** Como Carla (P1), quero criar caixinhas, aplicar, resgatar e atualizar o valor delas, para separar o que guardei do que posso gastar e ver meu patrimônio total.
- **Prioridade:** Must · **Requisitos:** FR14.1, FR14.2, FR14.3, FR14.4, FR14.5, FR14.6, FR8.8 · **Depende de:** US3.1
- **AC5.1.1:** Dado um saldo de R$ 3.000,00, quando aplico R$ 1.000,00 na caixinha "Reserva", então o saldo fica em R$ 2.000,00, a caixinha em R$ 1.000,00 e o patrimônio total continua em R$ 3.000,00.
- **AC5.1.2:** Dado a caixinha com R$ 1.000,00, quando resgato R$ 400,00, então o saldo do mês sobe R$ 400,00 e a caixinha fica com R$ 600,00.
- **AC5.1.3:** Dado a caixinha com R$ 600,00, quando tento resgatar R$ 700,00, então o resgate é negado e nada muda.
- **AC5.1.4:** Dado a caixinha com R$ 600,00, quando atualizo o valor dela para R$ 650,00, então o saldo não muda e o patrimônio total sobe R$ 50,00.
- **AC5.1.5:** Dado uma caixinha com valor maior que zero, quando tento arquivá-la, então não consigo; com valor zero, consigo.
- **AC5.1.6:** Dado a fatia 3 entregue, quando abro o painel, então há o bloco de investimentos.

---

## Grupo 6 — Fatia 4: VR/VA e textos legais

### US6.1 — Acompanhar meus benefícios
- **História:** Como Carla (P1), quero cadastrar meu VR e meu VA, lançar as recargas e ver onde gastei, para saber quanto ainda tenho em cada um.
- **Prioridade:** Must · **Requisitos:** FR15.1, FR15.3, FR15.4, FR8.8 · **Depende de:** US3.3
- **AC6.1.1:** Dado o VR cadastrado, quando lanço uma recarga de R$ 800,00, então o saldo do VR fica em R$ 800,00 e o meu saldo não muda.
- **AC6.1.2:** Dado o VR com R$ 800,00, quando registro gastos de R$ 850,00 pagos com ele, então o saldo do VR fica em −R$ 50,00, em destaque com o sinal e um texto, e nada é bloqueado.
- **AC6.1.3:** Dado em dezembro um gasto de Mercado no Pessoal e dois de Restaurante na "Casa", todos pagos com o VR, quando abro o VR em dezembro, então vejo o valor por organizador e por categoria e quantas vezes usei o benefício.
- **AC6.1.4:** Dado a fatia 4 entregue, quando abro o painel, então há o bloco de VR/VA.

### US6.2 — Pagar um gasto com VR/VA
- **História:** Como Ana (P2), quero marcar que paguei um almoço com meu VR, para que ele apareça no organizador sem descontar do meu saldo.
- **Prioridade:** Must · **Requisitos:** FR15.2, FR7.3 · **Depende de:** US6.1, US2.1
- **AC6.2.1:** Dado um almoço de R$ 60,00 no Pessoal de Ana pago com o VR, quando ela salva, então o gasto aparece na lista e no painel marcado "pago com VR/VA", o saldo de Ana não muda e o VR dela diminui R$ 60,00.
- **AC6.2.2:** Dado um gasto de R$ 90,00 na "Casa" pago com o VR de Ana, quando a Divisão de dezembro é aberta, então ele não entra nos totais da Divisão, e o saldo de nenhum dos dois muda por causa dele.
- **AC6.2.3:** Dado um gasto pago com VR/VA, quando abro as faturas dos cartões, então ele não está em nenhuma.
- **Observação:** como um gasto pago com VR/VA convive com Dividida e "Só de [nome]" num organizador compartilhado ficou em aberto na revisão dos requisitos (R-02, aceito como risco). As etapas de desenho decidem; esta história não cria a regra.

### US6.3 — Aceitar os textos legais novos
- **História:** Como Ana (P2), quero ler e aceitar a nova política de privacidade, que cobre renda, patrimônio, investimentos, VR/VA e cartão compartilhado, para saber como esses dados são tratados.
- **Prioridade:** Must · **Requisitos:** FR16.1, FR16.2, FR3.3 · **Depende de:** —
- **AC6.3.1:** Dado a versão nova publicada, quando a abro, então ela trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado.
- **AC6.3.2:** Dado que ainda não aceitei a versão nova, quando entro, então vejo o aceite antes de qualquer outra tela, e não consigo usar o produto sem aceitar.
- **AC6.3.3:** Dado que aceitei, quando entro de novo, então o aceite não aparece de novo, e ele fica registrado com a data e a versão.

---

## Grupo 7 — Todas as fatias: os dados da pessoa

### US7.1 — Manter meus dados de dinheiro só comigo
- **História:** Como Ana (P2), quero que só eu veja e mude minhas fontes, meu patrimônio, meu saldo, minhas caixinhas e meus benefícios, para dividir a casa sem expor o resto da minha vida financeira.
- **Prioridade:** Must · **Requisitos:** FR17.1, FR17.2, FR5.4, NFR2, NFR7 · **Depende de:** US1.1
- **AC7.1.1:** Dado Rafa conectado, quando ele tenta ler ou mudar, pelo servidor, as fontes, os ajustes, as entradas avulsas, o patrimônio, o saldo, as caixinhas ou os benefícios de Ana, então todas as tentativas falham.
- **AC7.1.2:** Dado uma pessoa que não é membro da "Casa", quando ela tenta ler a renda de Rafa ou de Ana, então a tentativa falha.
- **AC7.1.3:** Dado que Ana exporta o CSV da "Casa" ou do Pessoal, quando abre o arquivo, então ele não tem renda, patrimônio, saldo, caixinhas nem benefícios.
- **AC7.1.4:** Dado que Ana muda a renda ou o patrimônio, quando os logs, eventos e métricas dessa mudança são lidos, então não há nome, email nem valores, só identificadores.

### US7.2 — Excluir a conta com tudo o que é meu
- **História:** Como Carla (P1), quero que excluir minha conta apague também meus rendimentos, meu patrimônio, minhas caixinhas e meus benefícios e encerre meus cartões compartilhados, para não deixar dados meus para trás.
- **Prioridade:** Must · **Requisitos:** FR17.3 · **Depende de:** US1.1, US4.2
- **AC7.2.1:** Dado uma conta com fontes, ajustes, entradas avulsas, patrimônio, caixinhas e benefícios, quando ela é excluída, então nenhum desses dados sobra no banco.
- **AC7.2.2:** Dado Ana convidada do cartão de Rafa, quando Ana exclui a conta, então o compartilhamento termina.
- **AC7.2.3:** Dado uma falha no meio da exclusão, quando ela termina, então nada foi apagado e a conta continua como estava.
- **Observação:** o que acontece com um gasto "Só de [nome]" pendente quando a pessoa nomeada exclui a conta ficou em aberto (R-06, aceito como risco) e é decidido no desenho funcional.

---

## Won't Have (fora desta frente)

Vem de `requirements.md`, Fora do escopo:
- correções pontuais da homologação, login com Google e gastos recorrentes com quantidade de meses (frente de correções);
- cálculo de juros do cartão;
- Open Finance e busca automática de extratos;
- levar as rendas e receitas atuais para o modelo novo;
- aviso por email de gasto para confirmar ou de convite de cartão;
- vencimento da fatura e alerta de atraso.

## Dependências e caminho crítico

```mermaid
flowchart LR
  US1_1[US1.1 Fontes] --> US1_2[US1.2 Divisão]
  US1_1 --> US1_3[US1.3 Ajuste e avulsa]
  US1_1 --> US1_4[US1.4 Boas-vindas e patrimônio]
  US1_1 --> US1_5[US1.5 Entradas só no Perfil]
  US1_2 --> US2_1[US2.1 De quem é]
  US2_1 --> US2_2[US2.2 Confirmar ou recusar]
  US2_2 --> US2_3[US2.3 Confirmar de novo]
  US1_4 --> US3_1[US3.1 Saldo do mês]
  US3_1 --> US3_2[US3.2 Saldo corrigido]
  US3_1 --> US3_3[US3.3 Painel]
  US3_3 --> US3_4[US3.4 Pendências]
  US3_3 --> US4_1[US4.1 Cartões]
  US4_1 --> US4_2[US4.2 Compartilhar]
  US4_2 --> US4_3[US4.3 Compra no cartão]
  US4_3 --> US4_4[US4.4 Fatura]
  US4_3 --> US4_5[US4.5 Pagamento]
  US4_5 --> US4_6[US4.6 Repasse]
  US3_1 --> US5_1[US5.1 Caixinhas]
  US3_3 --> US6_1[US6.1 Benefícios]
  US6_1 --> US6_2[US6.2 Gasto com VR/VA]
```

Em texto: US1.1 vem primeiro. A fatia fina é US1.1 e US1.2, com a migração de US1.5. Depois vêm o "de quem é" (US2.1 a US2.3) e o saldo (US3.1), que destrava o painel (US3.3) e, por ele, os cartões (fatia 2), as caixinhas (fatia 3) e os benefícios (fatia 4). US1.3, US1.4, US1.5, US3.5, US6.3 e US7.1 têm dependências curtas, e US7.2 depende de US4.2.

## Resumo

- 25 histórias em 7 grupos, todas Must Have.
- Fatia 1: US1.1 a US3.5 (13 histórias). Fatia 2: US4.1 a US4.6. Fatia 3: US5.1. Fatia 4: US6.1 a US6.3. Todas as fatias: US7.1 e US7.2.
- NFR1, NFR4, NFR5, NFR8 e NFR10 não viram história: vão para as etapas de requisitos não funcionais, infraestrutura, testes e planejamento de entregas (`traceability.json`).
