# Histórias de Usuário — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- `inception/requirements-analysis/requirements.md` (FR1–FR10, NFR1–NFR14);
- `personas.md`;
- `inception/practices-discovery/team-practices.md`;
- `codekb/money-circle/business-overview.md` e `codekb/money-circle/component-inventory.md` (componentes QuickAdd, BalanceCard e TransactionRow);
- as respostas Q1–Q3 de `user-stories-questions.md`: três personas, agrupamento pela jornada e histórias pequenas.

**Personas:**
- P1 — Carla, que organiza sozinha;
- P2 — Rafa e Ana, o casal;
- P3 — Grupo da viagem.

**Prioridade:** MoSCoW. A fronteira final do MVP é decidida no Planejamento de Entregas.

**Fatia fina (Walking Skeleton, `team-practices.md`):** US1.1, US1.5, US2.1 e US3.4, com o isolamento de dados ativo (US4.8 na parte pessoal).

**INVEST:** cada história entrega algo que a pessoa usa sozinha, cabe em 1 a 3 dias e tem critérios de passa/falha. As dependências listadas são técnicas: a história depende de algo existir, não de ser feita na mesma sequência.

---

## Grupo 1 — Entrar

### US1.1 — Criar conta com email e senha
- **História:** Como Ana (P2), quero criar uma conta com meu email e uma senha, para usar o produto sem conta Google.
- **Prioridade:** Must · **Requisitos:** FR1.1 · **Depende de:** —
- **AC1.1.1:** Dado que preenchi email e senha válidos, quando toco em "Criar conta", então recebo um email com o link de confirmação.
- **AC1.1.2:** Dado que não confirmei o email, quando tento entrar, então vejo "Confirme seu email para entrar" e a opção de reenviar o link.
- **AC1.1.3:** Dado um email já cadastrado, quando tento criar conta com ele, então vejo uma mensagem que não revela se o email existe e a sugestão de entrar ou recuperar a senha.

### US1.2 — Entrar com Google
- **História:** Como Rafa (P2), quero entrar com minha conta Google, para não precisar criar outra senha.
- **Prioridade:** Must · **Requisitos:** FR1.2 · **Depende de:** —
- **AC1.2.1:** Dado que tenho conta Google, quando toco em "Entrar com Google" e autorizo, então chego ao meu espaço pessoal.
- **AC1.2.2:** Dado que já tenho conta por email e senha com o mesmo endereço, quando entro com Google, então chego à mesma conta, com os mesmos dados.
- **AC1.2.3:** Dado que cancelei a autorização no Google, quando volto ao produto, então vejo a tela de entrada sem erro técnico.

### US1.3 — Recuperar a senha
- **História:** Como Carla (P1), quero recuperar minha senha por email, para não perder o acesso aos meus dados.
- **Prioridade:** Must · **Requisitos:** FR1.3 · **Depende de:** US1.1
- **AC1.3.1:** Dado que pedi a recuperação, quando abro o link recebido, então consigo definir uma nova senha.
- **AC1.3.2:** Dado que já usei o link uma vez, quando tento usá-lo de novo, então vejo "Este link já foi usado" e a opção de pedir outro.

### US1.4 — Continuar conectado e sair
- **História:** Como Carla (P1), quero continuar conectada no celular, para registrar um gasto sem fazer login toda vez.
- **Prioridade:** Must · **Requisitos:** FR1.4, FR1.5, NFR14 · **Depende de:** US1.1
- **AC1.4.1:** Dado que entrei há 29 dias e não usei o produto desde então, quando abro o produto, então continuo conectada.
- **AC1.4.2:** Dado 31 dias sem uso, quando abro o produto, então sou levada à tela de entrada.
- **AC1.4.3:** Dado que toquei em "Sair" no Perfil, quando abro o produto de novo naquele aparelho, então preciso entrar outra vez.

### US1.5 — Ter um espaço pessoal desde o primeiro acesso
- **História:** Como Carla (P1), quero encontrar meu espaço pessoal pronto no primeiro acesso, para registrar algo sem precisar configurar nada.
- **Prioridade:** Must · **Requisitos:** FR1.6, FR10.3 · **Depende de:** US1.1 ou US1.2
- **AC1.5.1:** Dado que é meu primeiro acesso, quando entro, então vejo o espaço "Pessoal" vazio com "Nenhum lançamento ainda. Toque em + para registrar o primeiro."
- **AC1.5.2:** Dado que entro pela segunda vez, quando chego ao início, então não é criado um segundo espaço pessoal.

### US1.6 — Conhecer e aceitar a política de privacidade
- **História:** Como Ana (P2), quero ler a política de privacidade e os termos antes de criar a conta, para saber como meus dados financeiros são tratados.
- **Prioridade:** Must · **Requisitos:** FR9.3, NFR7 · **Depende de:** —
- **AC1.6.1:** Dado a tela de criar conta, quando toco em "Política de privacidade", então leio o texto sem perder o que digitei.
- **AC1.6.2:** Dado que não marquei o aceite, quando toco em "Criar conta", então a conta não é criada e vejo o pedido de aceite.
- **AC1.6.3:** Dado que aceitei, quando a conta é criada, então o aceite fica registrado com data e versão da política.

---

## Grupo 2 — Registrar

### US2.1 — Registrar um gasto em segundos
- **História:** Como Carla (P1), quero registrar um gasto digitando só o valor e tocando numa categoria, para anotar na hora, antes de esquecer.
- **Prioridade:** Must · **Requisitos:** FR2.1, FR2.2, FR2.5, NFR2, NFR5, FR10.1 · **Depende de:** US1.5
- **AC2.1.1:** Dado o registro rápido aberto, quando digito 50, toco em "Alimentação" e em Registrar, então o lançamento de − R$ 50,00 aparece no topo da lista com a data de hoje, no último organizador usado.
- **AC2.1.2:** Dado R$ 0,00, quando olho o botão, então "Registrar" está desabilitado com a dica "Digite um valor".
- **AC2.1.3:** Dado que digito 12,345, quando o campo formata o valor, então ele nunca mostra mais de duas casas decimais, e o valor guardado é o mostrado, em centavos exatos.
- **AC2.1.4:** Dado o caminho mínimo, quando medido em teste de uso com pelo menos 5 pessoas, então o tempo do abrir ao salvar é menor que 10 segundos (hipótese a validar).

### US2.2 — Registrar uma receita
- **História:** Como Carla (P1), quero registrar uma entrada de dinheiro, para ver o saldo real do mês.
- **Prioridade:** Must · **Requisitos:** FR2.1, FR7.1 · **Depende de:** US2.1
- **AC2.2.1:** Dado o registro rápido, quando troco para "Entrada", digito 5000 e registro, então vejo "Receita registrada." e o lançamento com + R$ 5.000,00.
- **AC2.2.2:** Dado que troquei para "Entrada", quando vejo as categorias, então aparecem as categorias de receita.

### US2.3 — Ajustar data, descrição e organizador
- **História:** Como Rafa (P2), quero mudar a data, escrever uma descrição ou escolher outro organizador ao registrar, para lançar um gasto de ontem na Casa.
- **Prioridade:** Must · **Requisitos:** FR2.1 · **Depende de:** US2.1
- **AC2.3.1:** Dado o registro rápido, quando toco em "Hoje - Pessoal" e escolho ontem e "Casa", então o lançamento é salvo com essa data, nesse organizador.
- **AC2.3.2:** Dado uma descrição com mais de 140 caracteres, quando digito, então o campo para em 140 e mostra o contador.

### US2.4 — Desfazer o último registro
- **História:** Como Carla (P1), quero desfazer um registro logo depois de salvar, para corrigir um toque errado sem procurar o lançamento.
- **Prioridade:** Should · **Requisitos:** FR2.3 · **Depende de:** US2.1
- **AC2.4.1:** Dado que acabei de registrar, quando toco em "Desfazer" em até 5 segundos, então o lançamento some e os totais voltam ao valor anterior.
- **AC2.4.2:** Dado que passaram mais de 5 segundos, quando olho a tela, então o aviso sumiu, e a correção é feita pela edição (US2.5).

### US2.5 — Editar ou excluir um lançamento
- **História:** Como Rafa (P2), quero editar ou excluir um lançamento, para corrigir um valor ou categoria errados.
- **Prioridade:** Must · **Requisitos:** FR2.4 · **Depende de:** US2.1
- **AC2.5.1:** Dado um lançamento na lista, quando toco nele, altero o valor e salvo, então a lista e os totais mostram o novo valor.
- **AC2.5.2:** Dado que toquei em "Excluir", quando confirmo, então o lançamento some. Se cancelo, nada muda.

### US2.6 — Não perder nem duplicar o que digitei
- **História:** Como Carla (P1), quero que o produto guarde o que digitei quando a conexão falhar e não duplique o registro, para confiar nos meus números.
- **Prioridade:** Must · **Requisitos:** FR2.6, FR2.7, NFR9 · **Depende de:** US2.1
- **AC2.6.1:** Dado que estou sem conexão, quando toco em Registrar, então vejo "Não foi possível salvar. Seu lançamento continua aqui." e os campos continuam preenchidos.
- **AC2.6.2:** Dado que tocar duas vezes rápido em Registrar, quando o servidor responde, então existe apenas um lançamento.
- **AC2.6.3:** Dado que o servidor gravou, mas a resposta não chegou, quando toco em "Tentar de novo", então o lançamento não é duplicado.

### US2.7 — Escolher entre categorias prontas, com as mais usadas primeiro
- **História:** Como Carla (P1), quero ver primeiro as categorias que mais uso, para registrar com um toque.
- **Prioridade:** Must · **Requisitos:** FR3.1, FR3.4 · **Depende de:** US2.1
- **AC2.7.1:** Dado um organizador novo, quando abro o registro, então vejo as categorias padrão (ex.: Alimentação, Transporte, Moradia, Lazer, Saúde) e "Mais".
- **AC2.7.2:** Dado que uso "Mercado" com mais frequência, quando abro o registro naquele organizador, então "Mercado" aparece entre as 5 primeiras.
- **AC2.7.3:** Dado que sou nova num organizador e ainda não registrei nada nele, quando abro o registro, então vejo as 5 categorias padrão na ordem da lista.

### US2.8 — Criar e arquivar categorias do organizador
- **História:** Como Ana (P2), quero criar a categoria "Pet" na Casa, para separar os gastos com o cachorro.
- **Prioridade:** Must · **Requisitos:** FR3.2, FR3.3 · **Depende de:** US2.7
- **AC2.8.1:** Dado a Casa, quando crio "Pet", então ela aparece no registro para todos os membros da Casa e em nenhum outro organizador.
- **AC2.8.2:** Dado que arquivei "Pet", quando abro um mês antigo com gastos em "Pet", então a categoria continua aparecendo com o valor, mas não aparece mais como opção de registro.
- **AC2.8.3:** Dado que já existe "Pet", quando tento criar outra "pet", então vejo "Essa categoria já existe".

### US2.9 — Marcar um lançamento como recorrente
- **História:** Como Rafa (P2), quero marcar o aluguel como "repetir todo mês", para não registrá-lo de novo a cada mês.
- **Prioridade:** Must · **Requisitos:** FR4.1, FR4.2, FR4.5 · **Depende de:** US2.1
- **AC2.9.1:** Dado um aluguel registrado em 10/11 como recorrente, quando abro dezembro, então ele aparece em 10/12 marcado como "recorrente".
- **AC2.9.2:** Dado um recorrente criado em 31/01, quando abro fevereiro, então ele aparece no último dia de fevereiro.
- **AC2.9.3:** Dado um recorrente "dividido" na Casa, quando aparece no mês seguinte, então continua "dividido".

### US2.10 — Alterar ou encerrar um recorrente
- **História:** Como Rafa (P2), quero mudar o valor do aluguel a partir de um mês ou encerrá-lo, para refletir o reajuste ou a mudança.
- **Prioridade:** Must · **Requisitos:** FR4.3, FR4.4 · **Depende de:** US2.9
- **AC2.10.1:** Dado o aluguel de R$ 2.000,00, quando edito março para R$ 2.100,00 e escolho "este e os próximos", então março em diante mostra R$ 2.100,00, e janeiro e fevereiro continuam com R$ 2.000,00.
- **AC2.10.2:** Dado que escolho "só este mês", quando salvo, então só março muda.
- **AC2.10.3:** Dado que encerro o recorrente a partir de junho, quando abro junho, então ele não aparece. Em maio, continua lá.

### US2.11 — Cadastrar meus cartões
- **História:** Como Carla (P1), quero cadastrar meus cartões com o dia de fechamento, para que as parcelas caiam no mês certo da fatura.
- **Prioridade:** Must · **Requisitos:** FR5.1 · **Depende de:** US1.5
- **AC2.11.1:** Dado o Perfil, quando cadastro "Nubank" com fechamento no dia 5, então ele aparece na lista de cartões.
- **AC2.11.2:** Dado um dia de fechamento fora de 1 a 31, quando tento salvar, então vejo "Informe um dia entre 1 e 31".

### US2.12 — Registrar uma compra parcelada
- **História:** Como Carla (P1), quero registrar uma compra em 10x no cartão, para ver cada parcela no mês em que ela pesa.
- **Prioridade:** Must · **Requisitos:** FR5.2, FR5.3, FR5.4, FR5.5, FR5.6, NFR5 · **Depende de:** US2.11
- **AC2.12.1:** Dado o "Nubank" com fechamento no dia 5, quando registro em 03/11 uma compra de R$ 300,00 em 3x, então vejo R$ 100,00 em novembro, dezembro e janeiro, marcados 1/3, 2/3 e 3/3.
- **AC2.12.2:** Dado a mesma compra em 06/11, quando registro, então as parcelas caem em dezembro, janeiro e fevereiro.
- **AC2.12.3:** Dado R$ 100,00 em 3x, quando registro, então as parcelas são R$ 33,33, R$ 33,33 e R$ 33,34.
- **AC2.12.4:** Dado que ainda não tenho cartão, quando escolho parcelar, então o produto me deixa cadastrar um cartão ali mesmo, sem perder o que digitei.
- **AC2.12.5:** Dado que escolhi 10x, quando olho a prévia antes de registrar, então vejo "10 parcelas de R$ 150,00, de nov/2026 a ago/2027".

### US2.13 — Editar ou excluir uma compra parcelada
- **História:** Como Carla (P1), quero corrigir ou apagar uma compra parcelada de uma vez, para não editar parcela por parcela.
- **Prioridade:** Should · **Requisitos:** FR5.7 · **Depende de:** US2.12
- **AC2.13.1:** Dado uma compra em 10x, quando excluo e confirmo, então as 10 parcelas somem de todos os meses.
- **AC2.13.2:** Dado que altero o total para R$ 1.200,00, quando salvo, então as 10 parcelas passam a R$ 120,00.

---

## Grupo 3 — Acompanhar

### US3.1 — Ver o saldo do mês
- **História:** Como Carla (P1), quero ver quanto entrou, quanto saiu e o saldo do mês, para saber como estou sem fazer contas.
- **Prioridade:** Must · **Requisitos:** FR7.1, FR7.4, FR7.6, NFR1 · **Depende de:** US2.1, US2.2
- **AC3.1.1:** Dado entradas de R$ 5.000,00 e saídas de R$ 3.765,44 em novembro, quando abro o início, então vejo saldo R$ 1.234,56, + R$ 5.000,00 e − R$ 3.765,44.
- **AC3.1.2:** Dado um gasto às 23h30 de 30/11 no horário de Brasília, quando abro novembro, então ele está lá.
- **AC3.1.3:** Dado o celular em 4G, quando abro o início, então a tela fica utilizável em até 3 segundos.

### US3.2 — Ver os gastos por categoria
- **História:** Como Rafa (P2), quero ver quanto a Casa gastou por categoria no mês, para saber onde o dinheiro está indo.
- **Prioridade:** Must · **Requisitos:** FR7.2, NFR8 · **Depende de:** US3.1
- **AC3.2.1:** Dado gastos de R$ 2.000,00 em Moradia e R$ 1.765,44 no restante, quando abro o Resumo, então cada categoria mostra valor e percentual, e os percentuais somam 100%.
- **AC3.2.2:** Dado um mês sem gastos, quando abro o Resumo, então vejo "Sem gastos neste mês."
- **AC3.2.3:** Dado que uso leitor de tela, quando chego ao gráfico, então cada categoria é lida com nome, valor e percentual.

### US3.3 — Comparar os últimos 6 meses
- **História:** Como Carla (P1), quero ver entradas e saídas dos últimos 6 meses, para perceber se estou gastando mais.
- **Prioridade:** Should · **Requisitos:** FR7.3 · **Depende de:** US3.1
- **AC3.3.1:** Dado dados de junho a novembro, quando abro o Resumo, então vejo os 6 meses com entradas e saídas e uma tabela com os mesmos números.
- **AC3.3.2:** Dado só um mês com dados, quando abro o Resumo, então o gráfico mostra só esse mês, sem erro.

### US3.4 — Ver a lista de lançamentos do mês
- **História:** Como Carla (P1), quero ver os lançamentos do mês do mais recente para o mais antigo, para conferir o que registrei.
- **Prioridade:** Must · **Requisitos:** FR7.5, FR10.2, FR10.3 · **Depende de:** US2.1
- **AC3.4.1:** Dado 3 lançamentos em novembro, quando abro a aba Lançamentos, então eles aparecem do mais recente para o mais antigo, com data, categoria, valor e quem registrou.
- **AC3.4.2:** Dado uma parcela 3/10, um recorrente e uma despesa dividida, quando vejo a lista, então cada um mostra a sua marca.
- **AC3.4.3:** Dado que a lista falhou ao carregar, quando vejo a tela, então aparece "Não foi possível carregar. Tentar de novo." no lugar da lista.

---

## Grupo 4 — Organizar em grupo

### US4.1 — Criar um organizador
- **História:** Como Rafa (P2), quero criar o organizador "Casa", para registrar as despesas que divido com a Ana.
- **Prioridade:** Must · **Requisitos:** FR6.1, FR3.1 · **Depende de:** US1.5
- **AC4.1.1:** Dado o seletor de organizadores, quando crio "Casa", então ela aparece no seletor, com as categorias padrão, e eu como dono.
- **AC4.1.2:** Dado um nome vazio, quando tento criar, então vejo "Dê um nome ao organizador".

### US4.2 — Convidar alguém por email
- **História:** Como Rafa (P2), quero convidar a Ana pelo email dela, para organizarmos a Casa juntos.
- **Prioridade:** Must · **Requisitos:** FR6.2 · **Depende de:** US4.1
- **AC4.2.1:** Dado a aba Membros, quando convido ana@email.com, então vejo "Convite enviado para ana@email.com" e o convite como pendente.
- **AC4.2.2:** Dado um convite pendente, quando toco em "Reenviar", então um novo email é enviado. Se toco em "Cancelar", o link deixa de valer.
- **AC4.2.3:** Dado um convite enviado há mais de 7 dias, quando a pessoa abre o link, então vê "Este convite expirou. Peça um novo para quem convidou você."

### US4.3 — Aceitar um convite
- **História:** Como Ana (P2), quero aceitar o convite do Rafa com meu email, para ver e registrar as despesas da Casa.
- **Prioridade:** Must · **Requisitos:** FR6.3 · **Depende de:** US4.2, US1.1
- **AC4.3.1:** Dado um convite para ana@email.com, quando abro o link e entro (ou crio conta) com esse email, então a Casa aparece no meu seletor.
- **AC4.3.2:** Dado que entro com outro email, quando abro o link, então vejo "Este convite foi enviado para ana@email.com", e o convite continua pendente.

### US4.4 — Trocar de organizador
- **História:** Como Rafa (P2), quero trocar entre meu espaço pessoal e a Casa pelo topo da tela, para registrar no lugar certo.
- **Prioridade:** Must · **Requisitos:** FR6.7 · **Depende de:** US4.1
- **AC4.4.1:** Dado que participo do Pessoal e da Casa, quando abro o seletor, então vejo os dois, cada um com o saldo do mês.
- **AC4.4.2:** Dado que escolho a Casa, quando abro o registro rápido, então a Casa já vem como organizador.

### US4.5 — Sair de um organizador
- **História:** Como um membro do Grupo da viagem (P3), quero sair do organizador depois da viagem, para ele não aparecer mais para mim.
- **Prioridade:** Must · **Requisitos:** FR6.5 · **Depende de:** US4.3
- **AC4.5.1:** Dado que registrei R$ 300,00 na Viagem, quando saio, então o total da Viagem continua igual para os outros, e meu lançamento aparece como "ex-membro".
- **AC4.5.2:** Dado que saí, quando abro meu seletor, então a Viagem não aparece mais.

### US4.6 — Remover um membro (dono)
- **História:** Como Rafa (P2), dono da Casa, quero remover um membro, para que alguém convidado por engano deixe de ver nossos dados.
- **Prioridade:** Must · **Requisitos:** FR6.4, FR6.5 · **Depende de:** US4.3
- **AC4.6.1:** Dado que sou dono, quando removo um membro e confirmo, então ele deixa de ver a Casa, e os lançamentos dele ficam como "ex-membro".
- **AC4.6.2:** Dado que sou membro, e não dono, quando abro a aba Membros, então não vejo a opção de remover. Uma tentativa direta é recusada.

### US4.7 — Apagar um organizador (dono)
- **História:** Como o criador do organizador da Viagem (P3), quero apagá-lo quando não for mais útil, para manter meu seletor limpo.
- **Prioridade:** Should · **Requisitos:** FR6.6, FR6.4 · **Depende de:** US4.1
- **AC4.7.1:** Dado que sou dono, quando toco em "Apagar organizador", então a confirmação diz quantos lançamentos e membros serão afetados.
- **AC4.7.2:** Dado que confirmei, quando qualquer ex-membro abre o seletor, então o organizador não existe mais.

### US4.8 — Ter certeza de que só membros veem os dados
- **História:** Como Ana (P2), quero ter certeza de que só os membros da Casa veem nossos gastos, para confiar nossos dados financeiros ao produto.
- **Prioridade:** Must · **Requisitos:** FR6.8, NFR3, NFR4, NFR6, NFR13 · **Depende de:** US4.1
- **AC4.8.1:** Dado que não sou membro da Casa, quando tento abrir, ler, listar ou exportar dados dela, então recebo "não encontrado", e nenhum dado é retornado.
- **AC4.8.2:** Dado cada tabela com dados de organizador, quando os testes automatizados tentam ler e escrever como não membro, então todas as tentativas falham.
- **AC4.8.3:** Dado um erro no servidor, quando ele é registrado, então o registro não contém nome, email nem valores.

---

## Grupo 5 — Dividir

### US5.1 — Informar minha renda do mês e escolher quem vê
- **História:** Como Ana (P2), quero informar minha renda do mês e escolher que o Rafa veja só a proporção, para dividir de forma justa sem expor meu salário.
- **Prioridade:** Must · **Requisitos:** FR8.1, FR8.3, FR8.8, FR8.9 · **Depende de:** US4.3
- **AC5.1.1:** Dado a Casa com 2 membros, quando abro a aba Divisão, então vejo "Informar minha renda". Num organizador de 1 membro, a aba não aparece.
- **AC5.1.2:** Dado que escolhi "só a proporção", quando o Rafa abre a Divisão, então vê minha proporção e "informada", nunca o valor.
- **AC5.1.3:** Dado a Casa com exatamente 2 membros, quando abro "Informar renda", então vejo o aviso de que o outro pode calcular minha renda a partir da proporção.
- **AC5.1.4:** Dado uma renda de R$ 0,00, quando tento salvar, então "Salvar" fica desabilitado.

### US5.2 — Receber a sugestão da renda anterior e o aviso de quem falta
- **História:** Como Rafa (P2), quero que o produto sugira a renda do mês anterior e avise quem ainda não informou, para que a divisão não trave.
- **Prioridade:** Must · **Requisitos:** FR8.2 · **Depende de:** US5.1
- **AC5.2.1:** Dado que informei R$ 6.000,00 em novembro, quando abro "Informar renda" em dezembro, então o campo vem com R$ 6.000,00 para eu confirmar ou alterar.
- **AC5.2.2:** Dado que Ana ainda não informou a renda de dezembro, quando abro a Casa, então vejo dentro do produto "Ana ainda não informou a renda de dezembro".

### US5.3 — Marcar uma despesa como dividida ou individual
- **História:** Como Ana (P2), quero marcar um gasto da Casa como individual, para que ele não entre na divisão.
- **Prioridade:** Must · **Requisitos:** FR8.4 · **Depende de:** US4.3, US2.1
- **AC5.3.1:** Dado a Casa, quando abro o registro rápido, então "Dividida" já vem marcado.
- **AC5.3.2:** Dado que marquei "Individual", quando abro a Divisão, então esse gasto não entra no total dividido.

### US5.4 — Ver a cota de cada um no mês
- **História:** Como Rafa e Ana (P2), queremos ver quanto cada um deve pagar das despesas divididas no mês, para fechar a casa sem planilha.
- **Prioridade:** Must · **Requisitos:** FR8.5, NFR5 · **Depende de:** US5.1, US5.3
- **AC5.4.1:** Dado rendas de R$ 6.000,00 e R$ 4.000,00 e despesas divididas de R$ 3.200,00, quando abrimos a Divisão, então vemos 60% / R$ 1.920,00 e 40% / R$ 1.280,00.
- **AC5.4.2:** Dado rendas de R$ 7.000,00 e R$ 3.000,00 e R$ 100,01 dividido, quando abrimos a Divisão, então as cotas somam exatamente R$ 100,01, e o centavo vai para quem tem 70%.
- **AC5.4.3:** Dado 2 meses seguidos com a divisão fechada, quando medimos a métrica de sucesso, então ela conta como atingida.

### US5.5 — Entender um mês em que falta a renda de alguém
- **História:** Como Rafa (P2), quero ver claramente quando a divisão do mês ainda não pode ser calculada, para saber o que falta.
- **Prioridade:** Must · **Requisitos:** FR8.6 · **Depende de:** US5.1
- **AC5.5.1:** Dado que Ana não informou a renda de dezembro, quando abro a Divisão de dezembro, então vejo "Falta a renda de dezembro de Ana" e nenhuma cota.
- **AC5.5.2:** Dado que Ana informa a renda, quando abro a Divisão de novo, então as cotas aparecem.

### US5.6 — Corrigir a renda de um mês passado
- **História:** Como Ana (P2), quero corrigir a renda de outubro que informei errado, para que a divisão daquele mês fique certa.
- **Prioridade:** Should · **Requisitos:** FR8.7 · **Depende de:** US5.4
- **AC5.6.1:** Dado a Divisão de outubro já calculada, quando altero minha renda de outubro, então vejo "As cotas de outubro vão mudar" antes de salvar.
- **AC5.6.2:** Dado que confirmei, quando abro outubro, então as cotas estão recalculadas e continuam somando o total.

---

## Grupo 6 — Exportar e cuidar dos dados

### US6.1 — Exportar meus dados em planilha
- **História:** Como Carla (P1), quero exportar meus lançamentos em CSV, para ter uma cópia ou abrir numa planilha.
- **Prioridade:** Must · **Requisitos:** FR9.1, NFR7 · **Depende de:** US3.4
- **AC6.1.1:** Dado que participo do Pessoal e da Casa, quando exporto, então o arquivo traz data, organizador, tipo, categoria, valor, descrição e quem registrou de ambos.
- **AC6.1.2:** Dado qualquer exportação, quando abro o arquivo, então não há nenhuma coluna ou valor de renda.
- **AC6.1.3:** Dado uma descrição começando com "=", quando abro o CSV numa planilha, então ela aparece como texto, sem virar fórmula.

### US6.2 — Excluir minha conta
- **História:** Como Carla (P1), quero excluir minha conta e meus dados pessoais, para exercer meu direito previsto na LGPD.
- **Prioridade:** Must · **Requisitos:** FR9.2, NFR7, NFR12 · **Depende de:** US1.5
- **AC6.2.1:** Dado o Perfil, quando toco em "Excluir minha conta", então só consigo confirmar depois de digitar "EXCLUIR".
- **AC6.2.2:** Dado que excluí a conta, quando Ana abre a Casa, então meus lançamentos aparecem como "ex-membro", sem meu nome ou email, e os totais não mudam.
- **AC6.2.3:** Dado que excluí a conta, quando alguém tenta entrar com meu email e minha senha, então o acesso não existe mais, e meu espaço pessoal, meus cartões e minha renda foram apagados.

### US6.3 — Pedir acesso ou correção dos meus dados
- **História:** Como Ana (P2), quero saber como pedir uma cópia ou a correção dos meus dados, para exercer meus direitos de titular.
- **Prioridade:** Must · **Requisitos:** FR9.4, NFR7 · **Depende de:** —
- **AC6.3.1:** Dado o Perfil, quando abro "Privacidade e dados", então vejo o email de contato para pedidos e o prazo de resposta informado na política.

---

## Fora das histórias (tratados em outras etapas)

- NFR10 (escala sem reescrita), NFR11 (qualidade e CI) e NFR12 (backup e restauração) são práticas de construção e operação, sem uma ação de usuário própria. Ficam para a etapa NFR Requirements (`traceability.json`).
- NFR8 (WCAG AA) vale para todas as histórias. Os critérios específicos aparecem em US3.2, e a verificação completa fica para NFR Requirements.
