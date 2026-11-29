# Requisitos — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Etapas anteriores:
  - `ideation/intent-capture/intent-statement.md`
  - `ideation/scope-definition/scope-document.md` (com `intent-backlog.md`)
  - `ideation/rough-mockups/wireframes.md` e `user-flow.md`
  - `ideation/feasibility/constraint-register.md`
- Práticas da equipe: `inception/practices-discovery/team-practices.md`
- Base de conhecimento do código:
  - `codekb/money-circle/business-overview.md`
  - `codekb/money-circle/architecture.md`
  - `codekb/money-circle/code-structure.md`

  Ela mostra que ainda não existe código de aplicação; o design system Orçabeto é a base visual.
- Respostas Q1–Q9 em `requirements-analysis-questions.md`.

## Análise da intenção

- **Objetivo:** trocar as planilhas por um produto web em português em que registrar um gasto leve menos de 10 segundos. O produto serve para o controle pessoal e para grupos ("organizadores").
- **Caso de referência:** um casal que divide as despesas da casa pela renda de cada um.
- **Lançamento:** cerca de 100 pessoas da rede próxima, em 1 a 3 meses, em planos gratuitos, com dados no Brasil e sob a LGPD. O produto precisa poder crescer sem reescrita.
- **Tipo e complexidade:** produto novo, com vários componentes, de complexidade padrão. Os pontos de maior risco são o isolamento de dados entre organizadores e a privacidade da renda.

## Requisitos funcionais

### FR1 — Acesso e conta (IB-01)

- **FR1.1** — O sistema deve permitir criar conta com email e senha. O primeiro acesso exige confirmar o email por um link.
- **FR1.2** — O sistema deve permitir entrar com conta Google. Uma conta Google e uma conta de email e senha com o mesmo endereço de email são tratadas como a mesma pessoa.
- **FR1.3** — O sistema deve permitir recuperar a senha por um link enviado ao email cadastrado.
- **FR1.4** — A pessoa continua conectada por até 30 dias sem uso. Depois disso, precisa entrar de novo (Q8).
- **FR1.5** — O sistema deve permitir sair da conta em qualquer tela pelo Perfil.
- **FR1.6** — No primeiro acesso, o sistema cria automaticamente um espaço pessoal (organizador "Pessoal") com uma única pessoa (premissa aceita em `scope-document.md`).

Critérios de aceitação:
- **AC FR1.1:** Dado que criei uma conta com email e senha, quando tento entrar sem confirmar o email, então vejo "Confirme seu email para entrar" e a opção de reenviar o link.
- **AC FR1.2:** Dado que tenho conta Google, quando toco em "Entrar com Google" e autorizo, então chego ao meu espaço pessoal.
- **AC FR1.3:** Dado que esqueci a senha, quando peço a recuperação, então recebo um link. O link vale uma única vez, e a senha antiga deixa de funcionar quando eu salvo a nova.
- **AC FR1.4:** Dado que entrei há 29 dias e não usei o produto desde então, quando abro o produto, então continuo conectado. Com 31 dias sem uso, sou levado à tela de entrada.
- **AC FR1.6:** Dado que é meu primeiro acesso, quando entro, então vejo o espaço "Pessoal" vazio com a mensagem para registrar o primeiro lançamento.

### FR2 — Registro de lançamentos (IB-02)

- **FR2.1** — O sistema deve permitir registrar uma despesa ou receita com:
  - valor em reais, maior que zero, com até 2 casas decimais e no máximo R$ 9.999.999,99;
  - categoria;
  - data, que por padrão é hoje;
  - descrição opcional, com até 140 caracteres;
  - organizador, que por padrão é o último usado.
- **FR2.2** — O caminho mínimo de registro é: digitar o valor, tocar uma categoria e tocar em Registrar. O tipo "Saída", a data de hoje e o último organizador usado já vêm preenchidos (`wireframes.md` W3).
- **FR2.3** — Depois de registrar, o sistema mostra "Gasto registrado." (ou "Receita registrada.") com a opção "Desfazer" por 5 segundos.
- **FR2.4** — O sistema deve permitir editar e excluir um lançamento. A exclusão pede confirmação.
- **FR2.5** — Cada lançamento guarda e mostra quem o registrou.
- **FR2.6** — Se o registro falhar por conexão, o que foi digitado continua no formulário, junto com a opção "Tentar de novo".
- **FR2.7** — Tocar duas vezes em Registrar não cria lançamento duplicado.

Critérios de aceitação:
- **AC FR2.1:** Dado o registro aberto, quando digito R$ 0,00, então "Registrar" fica desabilitado e aparece "Digite um valor".
- **AC FR2.1b:** Dado o registro aberto, quando digito 12,345, então o valor fica limitado a R$ 12,34 ou R$ 12,35 enquanto digito, e nunca fica com três casas decimais.
- **AC FR2.2:** Dado o registro aberto, quando digito 50, toco em "Alimentação" e toco em Registrar, então o lançamento aparece no topo da lista com a data de hoje no último organizador usado.
- **AC FR2.3:** Dado que acabei de registrar, quando toco em "Desfazer" dentro de 5 segundos, então o lançamento some e os totais voltam ao valor anterior.
- **AC FR2.6:** Dado que estou sem conexão, quando toco em Registrar, então vejo "Não foi possível salvar. Seu lançamento continua aqui." e os campos mantêm o que digitei.
- **AC FR2.7:** Dado o registro preenchido, quando toco duas vezes seguidas em Registrar, então apenas um lançamento é criado.

### FR3 — Categorias (IB-03)

- **FR3.1** — Todo organizador começa com uma lista padrão de categorias de despesa e de receita.
- **FR3.2** — Em cada organizador, os membros podem criar, renomear e arquivar categorias.
- **FR3.3** — Uma categoria arquivada some das opções de registro, mas continua aparecendo nos lançamentos e resumos antigos.
- **FR3.4** — No registro rápido, as 5 categorias mais usadas pela pessoa naquele organizador aparecem primeiro, e "Mais" abre a lista completa.

Critérios de aceitação:
- **AC FR3.2:** Dado o organizador "Casa", quando crio a categoria "Pet", então ela aparece no registro rápido para todos os membros da Casa e não aparece em outros organizadores.
- **AC FR3.3:** Dado que arquivei "Pet", quando abro o resumo de um mês com gastos em "Pet", então a categoria aparece com o valor daquele mês.

### FR4 — Lançamentos recorrentes (IB-04)

- **FR4.1** — Ao registrar, a pessoa pode marcar "Repetir todo mês".
- **FR4.2** — O sistema cria a ocorrência do lançamento recorrente em cada mês, no mesmo dia. Em meses mais curtos, a ocorrência cai no último dia do mês.
- **FR4.3** — Ao editar uma ocorrência, o sistema pergunta "só este mês" ou "este e os próximos" (Q6).
- **FR4.4** — A pessoa pode encerrar um recorrente a partir de um mês. Os meses anteriores ficam como estão.
- **FR4.5** — Os lançamentos recorrentes aparecem identificados como "recorrente" na lista.

Critérios de aceitação:
- **AC FR4.2:** Dado um recorrente criado em 31/01, quando chega fevereiro, então a ocorrência aparece em 28/02 (ou 29/02 em ano bissexto).
- **AC FR4.3:** Dado o aluguel recorrente de R$ 2.000,00, quando edito a ocorrência de março para R$ 2.100,00 e escolho "este e os próximos", então março e os meses seguintes mostram R$ 2.100,00, e janeiro e fevereiro continuam com R$ 2.000,00.
- **AC FR4.4:** Dado um recorrente encerrado a partir de junho, quando abro junho, então ele não aparece. Em maio, continua aparecendo.

### FR5 — Cartões e compras parceladas (IB-05)

- **FR5.1** — Cada pessoa pode cadastrar cartões com nome e dia de fechamento da fatura, de 1 a 31 (Q9).
- **FR5.2** — Ao registrar uma despesa, a pessoa pode parcelar em 2 a 24 vezes escolhendo um cartão cadastrado.
- **FR5.3** — O mês da primeira parcela segue o fechamento do cartão (Q5). Uma compra feita até o dia de fechamento cai na fatura que fecha naquele mês. Uma compra feita depois do fechamento cai na fatura do mês seguinte. As demais parcelas caem nos meses seguintes, uma por mês. Em meses sem o dia de fechamento, vale o último dia do mês.
- **FR5.4** — O valor de cada parcela é o total dividido pelo número de parcelas, arredondado para baixo em centavos. A diferença de centavos vai para a última parcela, de modo que a soma das parcelas é exatamente o total.
- **FR5.5** — Cada parcela aparece no seu mês com a indicação "n/N" (ex.: "3/10").
- **FR5.6** — Antes de registrar, uma prévia mostra o valor das parcelas e o primeiro e o último mês.
- **FR5.7** — Editar ou excluir uma compra parcelada atua sobre todas as suas parcelas, com confirmação.

Critérios de aceitação:
- **AC FR5.3:** Dado o cartão "Nubank" com fechamento no dia 5, quando registro em 03/11 uma compra em 3x, então as parcelas caem em novembro, dezembro e janeiro. Se a compra for em 06/11, caem em dezembro, janeiro e fevereiro.
- **AC FR5.4:** Dado uma compra de R$ 100,00 em 3x, quando registro, então as parcelas são R$ 33,33, R$ 33,33 e R$ 33,34.
- **AC FR5.2:** Dado que não tenho cartão cadastrado, quando escolho parcelar, então o produto pede para cadastrar um cartão (nome e dia de fechamento) sem perder o que já digitei.

### FR6 — Organizadores e membros (IB-07, IB-08)

- **FR6.1** — O sistema deve permitir criar um organizador informando só o nome. Quem cria é o dono.
- **FR6.2** — O dono e os membros podem convidar pessoas por email. Um convite pendente pode ser reenviado ou cancelado, e expira em 7 dias.
- **FR6.3** — O convite vale para o email convidado. A pessoa aceita entrando ou criando conta (com Google ou com email e senha) com esse email.
- **FR6.4** — Todos os membros registram, editam e excluem qualquer lançamento do organizador. Só o dono remove membros e apaga o organizador (Q1).
- **FR6.5** — Um membro pode sair do organizador. Quando alguém sai ou é removido, os lançamentos que fez continuam no organizador, marcados como "ex-membro", sem dados pessoais, e os totais não mudam (Q2).
- **FR6.6** — O dono pode apagar o organizador, depois de uma confirmação que diz quantos lançamentos serão apagados e para quantos membros.
- **FR6.7** — O seletor no topo da tela lista os organizadores da pessoa com o saldo do mês e permite criar um novo (`wireframes.md` W4).
- **FR6.8** — Uma pessoa que não é membro de um organizador não consegue ver, listar, buscar, exportar nem alterar nenhum dado dele.

Critérios de aceitação:
- **AC FR6.3:** Dado um convite enviado para ana@email.com, quando alguém entra com outro email e abre o link, então vê "Este convite foi enviado para ana@email.com", e o convite continua pendente.
- **AC FR6.4:** Dado que sou membro, e não dono, da Casa, quando tento remover outro membro, então a opção não aparece. Uma tentativa direta é recusada.
- **AC FR6.5:** Dado que Ana registrou R$ 300,00 em novembro na Casa, quando ela sai do organizador, então o total de novembro continua igual e o lançamento aparece como "ex-membro".
- **AC FR6.8:** Dado que não sou membro da Casa, quando tento abrir a Casa, ler seus lançamentos ou exportá-los, então recebo "não encontrado", e nenhum dado da Casa é retornado.

### FR7 — Visão por organizador (IB-06)

- **FR7.1** — Para o mês escolhido, o sistema mostra o saldo, quanto entrou e quanto saiu. Entradas têm sinal +, saídas sinal −, e a informação nunca depende só da cor.
- **FR7.2** — O sistema mostra os gastos do mês por categoria, com valor e percentual. Os percentuais somam 100%; a diferença de arredondamento vai para "Outras".
- **FR7.3** — O sistema mostra entradas e saídas dos últimos 6 meses, com uma tabela equivalente ao gráfico.
- **FR7.4** — A pessoa navega entre meses pelas setas.
- **FR7.5** — A aba Lançamentos lista os lançamentos do mês do mais recente para o mais antigo, com data, categoria, valor, quem registrou e as marcas "recorrente", "n/N" e "dividida/individual" quando houver.
- **FR7.6** — Os meses usam o fuso de Brasília (America/Sao_Paulo).

Critérios de aceitação:
- **AC FR7.1:** Dado entradas de R$ 5.000,00 e saídas de R$ 3.765,44 em novembro, quando abro o resumo de novembro, então vejo saldo R$ 1.234,56, + R$ 5.000,00 e − R$ 3.765,44.
- **AC FR7.6:** Dado um gasto registrado às 23h30 de 30/11 no horário de Brasília, quando abro o resumo, então ele aparece em novembro.
- **AC FR7.2:** Dado um mês sem gastos, quando abro o resumo, então vejo "Sem gastos neste mês." no lugar do gráfico.

### FR8 — Divisão proporcional à renda (IB-09 a IB-11)

- **FR8.1** — Em organizadores com 2 ou mais membros, cada membro informa a sua renda de cada mês (`scope-document.md`).
- **FR8.2** — O sistema sugere a renda do mês anterior, que o membro confirma ou altera. Dentro do produto, o sistema avisa quem ainda não informou a renda do mês (Q3).
- **FR8.3** — Cada membro escolhe se os outros veem o valor da sua renda ou só a proporção. O padrão é "só a proporção". Com exatamente 2 membros, um aviso explica que o outro pode calcular sua renda a partir da proporção (`wireframes.md` W7).
- **FR8.4** — Cada despesa de um organizador compartilhado é "dividida" ou "individual". O padrão é "dividida", e quem registra pode trocar.
- **FR8.5** — A proporção de cada membro é a sua renda dividida pela soma das rendas do mês. A cota de cada membro é o total das despesas divididas do mês multiplicado pela sua proporção. As cotas são arredondadas em centavos, e qualquer centavo de diferença vai para o membro de maior proporção, de modo que as cotas somam exatamente o total.
- **FR8.6** — Enquanto algum membro não informou a renda do mês, a divisão daquele mês não é calculada, e o sistema diz quem falta (`wireframes.md` W6b).
- **FR8.7** — Alterar a renda de um mês passado recalcula as cotas daquele mês, depois de um aviso.
- **FR8.8** — A renda informada deve ser maior que zero.
- **FR8.9** — A aba Divisão não aparece em organizadores com um único membro.

Critérios de aceitação:
- **AC FR8.5:** Dado rendas de R$ 6.000,00 e R$ 4.000,00 e despesas divididas de R$ 3.200,00, quando abro a Divisão, então vejo 60% / R$ 1.920,00 e 40% / R$ 1.280,00.
- **AC FR8.5b:** Dado rendas iguais e despesas divididas de R$ 100,01, quando abro a Divisão, então as cotas são R$ 50,01 e R$ 50,00. Com proporções iguais, o centavo vai para quem informou a renda primeiro.
- **AC FR8.3:** Dado que escolhi "só a proporção", quando Ana abre a Divisão, então ela vê minha proporção e "informada", e nunca o valor da minha renda.
- **AC FR8.6:** Dado que Ana não informou a renda de dezembro, quando abro a Divisão de dezembro, então vejo "Falta a renda de dezembro de Ana" e nenhuma cota.
- **AC FR8.2:** Dado que informei R$ 6.000,00 em novembro, quando abro "Informar renda" em dezembro, então o campo vem com R$ 6.000,00 para eu confirmar ou alterar.

### FR9 — Privacidade, exportação e conta (IB-12, IB-13)

- **FR9.1** — A pessoa pode exportar em CSV os lançamentos de todos os organizadores de que participa. A renda de ninguém entra no arquivo (Q4).
- **FR9.2** — A pessoa pode excluir a própria conta digitando "EXCLUIR" para confirmar. A exclusão apaga os dados pessoais, a renda informada e os cartões. Os lançamentos que ela fez em organizadores compartilhados ficam como "ex-membro" (Q2), e o espaço pessoal dela é apagado.
- **FR9.3** — A política de privacidade e os termos de uso ficam acessíveis antes de criar a conta, e o aceite é registrado com data.
- **FR9.4** — O Perfil traz um canal de contato (email) para pedidos de titulares: acesso, correção e exclusão.

Critérios de aceitação:
- **AC FR9.1:** Dado que participo do Pessoal e da Casa, quando exporto o CSV, então o arquivo traz data, organizador, tipo, categoria, valor, descrição e quem registrou de ambos os organizadores, sem nenhuma coluna de renda.
- **AC FR9.2:** Dado que excluí minha conta, quando Ana abre a Casa, então meus lançamentos aparecem como "ex-membro", sem meu nome ou email, e os totais não mudam.

### FR10 — Interface

- **FR10.1** — Toda a interface fica em português do Brasil, com valores no formato `R$ 1.234,56`.
- **FR10.2** — A interface é pensada primeiro para o celular e funciona no computador, com as telas centralizadas (`wireframes.md`).
- **FR10.3** — Toda lista e tela tem estados distintos de vazio, carregando e erro, cada um dizendo o que fazer em seguida.

## Requisitos não funcionais

- **NFR1 — Desempenho:** as telas principais (início, registro rápido, resumo e divisão) ficam utilizáveis em até 3 segundos no celular com 4G, medidos no carregamento inicial (Q7).
- **NFR2 — Rapidez de registro (hipótese):** registrar um gasto pelo caminho mínimo leva menos de 10 segundos do abrir ao salvar. Isso é uma hipótese a validar com teste de uso com pelo menos 5 pessoas antes do lançamento (`intent-statement.md`).
- **NFR3 — Isolamento de dados:** toda tabela com dados de organizador tem regras de acesso no banco (Row Level Security). Testes automatizados tentam ler e escrever como não membro em cada tabela e devem falhar (regra do projeto; `raid-log.md` R-01).
- **NFR4 — Segredos:** nenhuma senha, chave ou segredo fica no código ou no repositório. Os segredos são lidos do ambiente em tempo de execução (regra do projeto).
- **NFR5 — Dinheiro exato:** valores monetários são guardados em centavos inteiros ou em decimal exato, nunca em ponto flutuante, e somas e divisões fecham ao centavo (regra do projeto).
- **NFR6 — Residência dos dados:** os dados dos usuários ficam hospedados no Brasil, na região de São Paulo (regra do projeto).
- **NFR7 — LGPD:**
  - coletar só os dados necessários;
  - base legal registrada para a renda;
  - exportação e exclusão disponíveis no produto (FR9);
  - dados pessoais e financeiros fora de logs, URLs e mensagens de erro;
  - fontes e recursos de terceiros não recebem dados pessoais.
- **NFR8 — Acessibilidade:** WCAG 2.1 nível AA. Uso completo por teclado, textos de erro claros, contraste verificado e nenhuma informação apenas pela cor.
- **NFR9 — Disponibilidade:** melhor esforço dos planos gratuitos, sem meta formal (Q7). Falhas aparecem com mensagem clara e nunca perdem o que a pessoa digitou.
- **NFR10 — Escala:** a arquitetura atende cerca de 100 usuários nos planos gratuitos e cresce trocando de plano, sem reescrita (`intent-statement.md`).
- **NFR11 — Qualidade:**
  - cobertura de linhas de pelo menos 80%;
  - Prettier, ESLint e TypeScript estrito;
  - o CI bloqueia o merge quando algum desses itens falha (`team-practices.md`).
- **NFR12 — Backup:** backup manual semanal do banco de produção, guardado fora do fornecedor. Restaurar a partir do backup é testado ao menos uma vez antes do lançamento (`constraint-register.md` C-16).
- **NFR13 — Registro de erros:** erros do servidor ficam registrados com hora e tipo, sem dados pessoais nem valores financeiros, para diagnóstico.
- **NFR14 — Sessão segura:** a sessão expira após 30 dias sem uso (FR1.4). Sair invalida a sessão no aparelho.

## Restrições

- Stack: Node.js com TypeScript, Supabase (Postgres, autenticação, Row Level Security) e Vercel (`constraint-register.md` C-01 a C-03).
- Só planos gratuitos até validar o produto, com dois projetos Supabase: homologação e produção (`team-practices.md`).
- Fluxo de branches feature/tarefa → `develop` → `main`, com as duas protegidas. Cada merge em `develop` publica na homologação, e cada merge em `main` publica em produção.
- Código, comentários e commits em inglês; interface em português.
- Prazo de 1 a 3 meses, com uma pessoa desenvolvendo e decidindo.
- O design system Orçabeto é o ponto de partida visual ajustável (`rough-mockups-questions.md` Q1).

## Premissas

- **Espaço pessoal (FR1.6):** cada pessoa ganha um espaço pessoal criado automaticamente. É uma premissa aceita na Definição de Escopo.
- **Fatura (FR5.3):** a regra "compra até o dia de fechamento entra na fatura daquele mês" segue o funcionamento usual dos cartões no Brasil. A data de vencimento não é necessária para decidir o mês.
- **Dono (FR6):** o dono não pode sair do organizador sem antes apagá-lo. Se o dono excluir a conta, a posse passa ao membro mais antigo e, sem outros membros, o organizador é apagado. A ideia é evitar uma tela de "transferir posse" no MVP.
- **Convites (FR6.2):** expiram em 7 dias, um prazo usual que reduz convites esquecidos.
- **Cartões (FR5.1):** os cartões são da pessoa, não do organizador. A mesma pessoa usa o cartão em qualquer organizador.
- **"Desfazer" e tema escuro:** vêm do design system Orçabeto (QuickAdd e tokens de tema escuro). "Desfazer" entra como FR2.3. O tema escuro é desejável, mas não obrigatório no MVP.
- **Empate na divisão (AC FR8.5b):** com proporções iguais, o centavo de diferença vai para quem informou a renda primeiro, para o resultado ser determinístico.

## Fora do escopo

- App mobile nativo; a primeira versão é web (`scope-document.md`).
- Orçamentos e metas por categoria, importação de planilhas, saldo do mês e acerto entre membros ("quem deve quanto a quem") (`scope-document.md`).
- Recomendações financeiras e integração com bancos/Open Finance.
- Cobrança (freemium) e planos pagos.
- Transferência manual de posse de organizador (ver Premissas).
- Notificações fora do produto (email ou push) além dos emails de conta e de convite; o aviso de renda pendente é só dentro do produto (FR8.2).

## Perguntas em aberto

- Os limites dos planos gratuitos (pausa por inatividade, envio de email, região das funções da Vercel no plano Hobby) precisam ser conferidos na documentação dos fornecedores antes da Construção (`raid-log.md` A-01, A-03).
- As inconsistências do design system (tema escuro com dois seletores, token `--gold` e variante `gold` em sintaxe antiga) precisam ser resolvidas antes da Construção (`codekb/money-circle/code-quality-assessment.md`).
- As fontes vêm do Google Fonts por CDN. Hospedá-las junto com a aplicação evita enviar o endereço IP de quem acessa a terceiros (NFR7). A decisão fica para o design da aplicação.
