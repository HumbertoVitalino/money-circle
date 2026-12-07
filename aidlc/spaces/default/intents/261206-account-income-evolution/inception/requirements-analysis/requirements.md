# Requisitos — Dinheiro no nível da pessoa

Entradas:
- a descrição inicial do pedido;
- `ideation/intent-capture/intent-statement.md` (intent-statement);
- `ideation/scope-definition/scope-document.md` (scope-document);
- `ideation/rough-mockups/wireframes.md` e a revisão dos esboços (R-01 a R-07);
- `ideation/approval-handoff/decision-log.md` (D-01 a D-38);
- a base de conhecimento do código: `business-overview.md` (business-overview), `architecture.md` (architecture) e `code-structure.md` (code-structure), em `aidlc/spaces/default/codekb/money-circle/`;
- `inception/practices-discovery/team-practices.md` (team-practices);
- `requirements-analysis-questions.md` (Q1 a Q8).

## Análise da intenção

**Pedido inicial:** "agora, quero atuar em correções e melhorias referente a primeira entrega, atualmente a versao está em homologação, o login do google está em teste" [desc]. Na Ideação, o pedido virou uma mudança de modelo. As correções pontuais e o login com Google foram para uma frente separada (intent-statement; D-07).

**Objetivo:** a renda e o patrimônio são da pessoa, não do organizador. Hoje o mesmo salário é digitado em cada organizador, e a pessoa não tem uma visão única do próprio dinheiro (intent-statement). A frente leva para o nível da pessoa:
- os rendimentos e o patrimônio;
- o saldo acumulado;
- os investimentos e o VR/VA.

Também cria um painel geral com todos os organizadores e permite dizer de quem é cada gasto. Traz ainda o cartão compartilhado, com fatura, pagamento e repasse. A divisão proporcional à renda no casal continua sendo o diferencial do produto (scope-document).

**Classificação**
- **Tipo:** evolução de um produto existente (brownfield).
- **Abrangência:** o sistema inteiro. A frente toca os módulos Account, Organizers, Ledger, IncomeSplit e MonthlyOverview, as telas Início, Perfil e organizador, e o banco (architecture; code-structure).
- **Complexidade:** alta.

**Métricas de sucesso (intent-statement)**
- A pessoa informa os rendimentos uma única vez, no perfil. Eles valem para todos os organizadores dela e para a Divisão.
- O saldo de cada mês fecha exatamente como "saldo anterior + entradas − parte da pessoa nas saídas − aplicações", em centavos.
- O painel geral mostra, numa única tela, de qual organizador e de qual categoria vem cada gasto.

**Ordem de entrega (scope-document; D-38)**
- Fatia 1: FR1 a FR9.
- Fatia 2: FR10 a FR13.
- Fatia 3: FR14.
- Fatia 4: FR15 e FR16.
- Cada fatia vai para homologação e é usada por você e por quem testa antes de a próxima começar.
- A produção recebe as quatro fatias juntas no fim.
- A fatia fina da fatia 1 é a renda do perfil chegando à Divisão de um organizador compartilhado (team-practices).

## Requisitos funcionais

### Rendimentos e patrimônio (fatia 1)

- **FR1 — Fontes de rendimento no perfil.** O sistema permite que a pessoa mantenha, no Perfil, uma lista de fontes de rendimento (D-22; D-28).
  - **FR1.1** A pessoa cria uma fonte com:
    - nome;
    - valor padrão mensal: centavos inteiros, maior que zero, até R$ 9.999.999,99;
    - mês de início, que por padrão é o mês atual.
    Ela pode ter uma ou mais fontes. Por exemplo, um salário pago em duas partes são duas fontes.
  - **FR1.2** O valor padrão de uma fonte vale para todo mês, do mês de início em diante, sem novo lançamento.
  - **FR1.3** A pessoa ajusta o valor de uma fonte num mês específico, inclusive para zero. O ajuste muda só aquele mês. Desfazer o ajuste volta o mês ao valor padrão (D-22).
  - **FR1.4** A pessoa muda o valor padrão de uma fonte do mês atual em diante. Os meses anteriores mantêm o valor que tinham.
  - **FR1.5** A pessoa encerra uma fonte a partir de um mês. Os meses anteriores mantêm o valor dela.
  - **FR1.6** A pessoa lança, no Perfil, uma entrada avulsa com data, valor e descrição. A entrada avulsa soma no saldo do mês, mas não conta na renda da Divisão (Q2).
  - Critérios de aceite:
    - Dado uma fonte de R$ 5.000,00 criada em dezembro, quando a pessoa abre fevereiro, então as entradas de fevereiro mostram R$ 5.000,00 dessa fonte, sem nenhum lançamento novo.
    - Dado dezembro ajustado para R$ 7.500,00, quando a pessoa abre janeiro, então janeiro mostra o valor padrão de R$ 5.000,00.
    - Dado um valor de R$ 0,00 ou acima de R$ 9.999.999,99 no valor padrão, quando a pessoa salva, então o campo mostra o erro e o que ela digitou é mantido.

- **FR2 — Patrimônio e início do saldo.**
  - **FR2.1** A pessoa informa o patrimônio que possui, em centavos. O valor pode ser zero.
  - **FR2.2** O saldo acumulado começa no mês em que a pessoa informa o patrimônio pela primeira vez. O saldo anterior desse mês é o patrimônio informado. Os meses anteriores aparecem como "sem saldo" (Q1).
  - **FR2.3** Mudar o patrimônio informado recalcula o saldo de todos os meses, desde o mês de início.
  - Critério de aceite: dado o patrimônio de R$ 10.000,00 informado em dezembro, quando a pessoa abre novembro, então o painel diz que não há saldo para aquele mês, em vez de mostrar R$ 0,00.

- **FR3 — Boas-vindas.**
  - **FR3.1** Na primeira entrada depois desta mudança, e na primeira entrada de uma conta nova, a pessoa vê um passo de boas-vindas para informar as fontes e o patrimônio (D-28).
  - **FR3.2** A pessoa pode pular o passo e voltar a ele pelo item de rendimentos do Perfil.
  - **FR3.3** Quando há textos legais novos para aceitar, o aceite vem antes das boas-vindas (R-06).

- **FR4 — Entradas só no perfil.**
  - **FR4.1** Os organizadores deixam de aceitar entradas. O registro rápido e a edição de lançamentos num organizador só oferecem gastos (D-02).
  - **FR4.2** Uma migração descarta, nos dois ambientes, as rendas mensais por vínculo e os lançamentos de entrada já existentes. As categorias de entrada dos organizadores deixam de ser oferecidas (D-17; team-practices, exceção declarada de migração).
  - **FR4.3** O topo de cada organizador mostra o total de saídas do mês e a parte da pessoa nelas. Ele não mostra mais "entradas menos gastos" (D-33).

### Divisão com a renda do perfil (fatia 1)

- **FR5 — Divisão do mês.**
  - **FR5.1** Num organizador compartilhado, a renda de cada membro ativo na Divisão do mês é a soma das fontes desse membro vigentes no mês, já com os ajustes daquele mês. Entradas avulsas não entram nessa soma (D-22; Q2).
  - **FR5.2** O consentimento de uso da renda e a escolha de visibilidade (proporção ou valor) continuam por organizador. O texto do consentimento passa a falar da renda informada no perfil (constraint-register C-R3).
  - **FR5.3** Se algum membro ativo não tem fonte de rendimento no mês ou não deu o consentimento naquele organizador, a Divisão do mês fica esperando. Ela diz quem falta, e os gastos continuam sendo registrados (D-26).
  - **FR5.4** A renda escondida de um membro nunca sai do banco para outro membro. Só o cálculo da Divisão lê as rendas dos outros (business-overview, ADR-005).
  - **FR5.5** Ajustar a renda de um mês recalcula a Divisão daquele mês, a menos que o mês esteja congelado.
  - **FR5.6** O congelamento continua acontecendo quando um membro sai, é removido, exclui a conta ou retira o consentimento. Ele usa a renda do perfil daquele mês, guardada no momento do congelamento.
  - Critérios de aceite:
    - Dados A com fontes de R$ 6.000,00 e B com R$ 4.000,00 em dezembro, e um gasto dividido de R$ 1.000,00, quando a Divisão de dezembro é aberta, então A fica com R$ 600,00 e B com R$ 400,00.
    - Dado B sem nenhuma fonte, quando a Divisão é aberta, então ela mostra que falta a renda de B e não calcula cotas.
    - Dado que B escolheu visibilidade por proporção, quando A abre a Divisão, então A não vê o valor da renda de B em nenhuma resposta.

### De quem é cada gasto (fatia 1)

- **FR6 — Dividida, Só minha, Só de [nome].**
  - **FR6.1** Num organizador compartilhado, todo gasto tem uma das três opções: Dividida, Só minha ou Só de [nome]. Ela sempre começa em Dividida (D-30).
    - Com três ou mais membros ativos, "Só de" deixa escolher qual membro.
    - No Pessoal não há opção: o gasto é 100% da pessoa.
  - **FR6.2** Um gasto Dividido desconta de cada membro a cota dele pela Divisão do mês (D-08).
  - **FR6.3** Um gasto "Só minha" desconta 100% de quem lançou. Ele não pede confirmação.
  - **FR6.4** Um gasto "Só de [nome]" fica "aguardando confirmação" e não desconta de ninguém até a resposta (D-31).
    - Ele aparece na lista do organizador com essa marca.
    - Fica fora dos totais da Divisão e da parte de cada um.
  - **FR6.5** Só a pessoa nomeada confirma ou recusa.
    - Ao confirmar, o gasto desconta 100% dela.
    - Ao recusar, o gasto fica "recusado" e não desconta de ninguém. Quem lançou vê um aviso e escolhe entre Só minha, Dividida ou apagar (D-31; R-02).
  - **FR6.6** Não há prazo para a resposta (Q3).
    - A pendência aparece no painel de quem precisa confirmar.
    - Para quem lançou, ela aparece no organizador.
    - Um gasto recusado aparece no painel de quem lançou até ele decidir.
  - **FR6.7** Depois de confirmado, o gasto "Só de [nome]" volta a pedir confirmação quando alguém muda o valor, a data ou de quem é o gasto. Mudar só a descrição ou a categoria não pede de novo (Q4).
  - **FR6.8** Mudar qualquer gasto para "Só de [nome]" pede a confirmação dessa pessoa, mesmo quando ele já existia como Dividido ou Só minha.
  - Critérios de aceite:
    - Dado que A lança R$ 200,00 "Só de B", quando B ainda não respondeu, então nem A nem B têm esse valor descontado, e o gasto aparece no painel de B como pendente.
    - Dado o gasto confirmado por B, quando A muda o valor para R$ 250,00, então o gasto volta a "aguardando confirmação" e deixa de descontar de B.
    - Dado o gasto recusado por B, quando A escolhe Dividida, então o gasto desconta pelas cotas da Divisão e sai das pendências.
    - Dado um terceiro membro C, quando C tenta confirmar um gasto "Só de B", então a ação é negada.

### Saldo acumulado (fatia 1)

- **FR7 — Saldo do mês da pessoa.**
  - **FR7.1** Para cada mês desde o início (FR2.2), o saldo é calculado assim (D-09):
    - **saldo final do mês** = saldo anterior + entradas do mês − parte da pessoa nas saídas do mês − aplicações do mês + resgates do mês;
    - o saldo anterior do primeiro mês é o patrimônio informado;
    - nos meses seguintes, o saldo anterior é o saldo final do mês anterior.
  - **FR7.2** As entradas do mês são as fontes vigentes, já com os ajustes, mais as entradas avulsas do mês.
  - **FR7.3** A parte da pessoa nas saídas soma todos os organizadores dela:
    - o Pessoal conta 100%;
    - um gasto Dividido conta a cota da pessoa;
    - "Só minha" e "Só de [pessoa]" confirmado contam 100% para quem é o gasto;
    - um gasto aguardando confirmação ou recusado conta zero;
    - um gasto pago com VR/VA conta zero (FR15.2);
    - uma compra no cartão conta no mês da fatura, e uma parcela no mês da sua fatura (D-11).
  - **FR7.4** O saldo pode ficar negativo. Ele aparece em destaque, com o sinal e um texto, e não bloqueia nenhuma ação (D-25).
  - **FR7.5** Mudar um gasto, uma entrada, uma fonte, um ajuste ou uma aplicação de um mês passado muda o saldo daquele mês e de todos os seguintes (raid-log R3).
  - **FR7.6** Num mês congelado, a parte da pessoa nos gastos Divididos vem das cotas congeladas.
  - Critério de aceite: com um patrimônio de R$ 10.000,00, entradas de R$ 6.000,00, uma parte nas saídas de R$ 2.820,00 e uma aplicação de R$ 500,00 em dezembro, o saldo final de dezembro é exatamente R$ 12.680,00. Esse valor é o saldo anterior de janeiro.

### Painel geral (fatia 1)

- **FR8 — Painel geral.**
  - **FR8.1** O painel geral é a primeira tela depois de entrar (D-27).
  - **FR8.2** O topo mostra o saldo do mês: saldo anterior, entradas, minha parte nas saídas, aplicações e saldo final (D-32).
  - **FR8.3** A seção "Gastos por organizador" tem uma linha por organizador da pessoa.
    - Cada linha mostra a minha parte nas saídas daquele organizador, com esse rótulo.
    - As linhas somam exatamente a "minha parte nas saídas" do topo (R-01).
  - **FR8.4** A seção "Gastos por categoria" junta as categorias de todos os organizadores pela minha parte.
  - **FR8.5** A lista de gastos do mês mostra, em cada gasto, de qual organizador e de qual categoria ele vem (métrica de sucesso).
  - **FR8.6** O painel mostra as pendências da pessoa:
    - gastos para confirmar;
    - gastos recusados esperando a decisão dela;
    - organizadores cuja Divisão espera renda;
    - e, a partir da fatia 2, convites de cartão.
  - **FR8.7** A pessoa navega entre meses no painel. Ela ajusta ali as entradas do mês, ou seja, o valor de cada fonte naquele mês (D-29).
  - **FR8.8** Os blocos de cartões (fatia 2), investimentos (fatia 3) e VR/VA (fatia 4) entram no painel à medida que cada fatia é entregue (D-32).
  - **FR8.9** Sem fontes nem patrimônio, o painel mostra um estado vazio que leva às boas-vindas.

- **FR9 — Topo do organizador.**
  - **FR9.1** O topo de um organizador compartilhado mostra o total de saídas do mês e a minha parte nelas (D-33).
  - **FR9.2** No Pessoal, o topo mostra o total de saídas do mês.

### Cartões, fatura e repasse (fatia 2)

- **FR10 — Cartões no painel.**
  - **FR10.1** Os cartões saem do Perfil e passam a ser uma seção "Cartões" do painel.
  - **FR10.2** Na seção, a pessoa cria, renomeia, muda o dia de fechamento e arquiva os seus cartões, como hoje (rough-mockups Q6).

- **FR11 — Compartilhar um cartão.**
  - **FR11.1** O dono convida, para um cartão, uma pessoa que já participa com ele de um organizador compartilhado ativo (Q5; R-04).
  - **FR11.2** A pessoa convidada aceita ou recusa o convite no painel (D-11).
  - **FR11.3** O dono pode parar de compartilhar, e a pessoa convidada pode sair.
    - Depois disso, ela não vê mais o cartão.
    - As compras já registradas continuam nos organizadores onde estão.
  - **FR11.4** O dono e a pessoa convidada podem registrar compras no cartão compartilhado. Cada compra pertence a um organizador e segue a regra de "de quem é" desse organizador (Q6; FR6).

- **FR12 — O que cada um vê do cartão.**
  - **FR12.1** A pessoa convidada vê em detalhe:
    - o total da fatura;
    - as compras feitas em organizadores compartilhados de que ela participa;
    - as compras dela.
    As compras do Pessoal do dono aparecem só somadas, numa linha (D-11; constraint-register C-R4).
  - **FR12.2** Critério de aceite: dado o dono com uma compra de R$ 80,00 no Pessoal, quando a pessoa convidada abre a fatura, então ela vê só a linha somada. Nenhuma resposta do servidor leva a descrição, a categoria ou a data dessa compra.

- **FR13 — Fatura, pagamento e repasse.**
  - **FR13.1** A fatura de um cartão num mês reúne as compras à vista e as parcelas cuja fatura cai naquele mês, pelo dia de fechamento.
  - **FR13.2** A fatura mostra a situação:
    - "em aberto", sem pagamento;
    - "paga em parte", quando os pagamentos somam menos que o total;
    - "paga", quando os pagamentos somam o total ou mais.
  - **FR13.3** O pagamento da fatura é lançado à mão e fica ligado a ela. Pode ser menor que a fatura e não muda o saldo de ninguém (D-12).
  - **FR13.4** A parte da pessoa convidada na fatura é a soma, nas compras daquela fatura, da cota dela nos gastos Divididos e dos gastos "Só de [ela]" confirmados.
    - Qualquer um dos dois registra um repasse ligado à fatura, e o outro vê o registro (Q7; R-04).
    - A fatura mostra quanto já foi repassado e quanto falta.
    - O repasse não muda o saldo de ninguém (D-12).
  - **FR13.5** Juros não são calculados. Quando houver, são lançados como um gasto (D-07).
  - Critério de aceite: dada uma fatura de R$ 1.000,00 paga em R$ 600,00, quando a pessoa abre a fatura, então a situação é "paga em parte", e o saldo de nenhum dos dois muda por causa do pagamento.

### Investimentos (fatia 3)

- **FR14 — Caixinhas.**
  - **FR14.1** A pessoa cria caixinhas de investimento com um nome (scope-document).
  - **FR14.2** Aplicar numa caixinha tira o valor do saldo do mês e o soma à caixinha.
  - **FR14.3** Resgatar devolve o valor ao saldo do mês e o tira da caixinha. O resgate não pode passar do valor da caixinha.
  - **FR14.4** Atualizar o valor de uma caixinha, por exemplo com o rendimento, não muda o saldo.
  - **FR14.5** O patrimônio total mostrado é o saldo disponível mais o valor de todas as caixinhas.
  - **FR14.6** Uma caixinha com valor zero pode ser arquivada.
  - Critério de aceite: dado um saldo de R$ 3.000,00, quando a pessoa aplica R$ 1.000,00, então o saldo fica em R$ 2.000,00, a caixinha em R$ 1.000,00 e o patrimônio total continua em R$ 3.000,00.

### VR/VA (fatia 4)

- **FR15 — Benefícios VR/VA.**
  - **FR15.1** A pessoa cadastra os seus benefícios (VR, VA). Cada um tem um saldo próprio, alimentado por recargas lançadas à mão (D-15).
  - **FR15.2** Um gasto pago com VR/VA é lançado no organizador e marcado "pago com VR/VA" (Q8).
    - Ele aparece na lista do organizador e no painel.
    - Não desconta do saldo da pessoa, não entra na Divisão nem na fatura de cartão (D-10).
    - Desconta do saldo do benefício de quem pagou.
  - **FR15.3** A pessoa vê, por mês, onde gastou o benefício (organizador e categoria) e com que frequência (intent-statement).
  - **FR15.4** O saldo do benefício pode ficar negativo, em destaque, sem bloquear nada, como o saldo da pessoa.

- **FR16 — Textos legais.**
  - **FR16.1** A política de privacidade, e os termos se preciso, ganham uma versão nova que cobre os dados da pessoa desta frente: rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado (D-18; constraint-register C-R2).
  - **FR16.2** Toda conta aceita a versão nova antes de continuar usando o produto (D-18).

### Privacidade dos dados da pessoa (todas as fatias)

- **FR17 — Dados da pessoa.**
  - **FR17.1** Os seguintes dados só podem ser lidos e mudados pela própria pessoa:
    - fontes de rendimento, ajustes e entradas avulsas;
    - patrimônio e saldo;
    - caixinhas;
    - benefícios.
    A exceção é a renda, que o cálculo da Divisão lê (FR5.4).
  - **FR17.2** A exportação em CSV nunca leva renda, patrimônio, saldo, caixinhas nem benefícios (business-overview, FR9.1 da entrega anterior).
  - **FR17.3** Excluir a conta apaga os dados da pessoa desta frente e encerra os compartilhamentos de cartão dela, na mesma operação de tudo ou nada que existe hoje (architecture).

## Requisitos não funcionais

- **NFR1 — Desempenho.** O painel geral, a Divisão e o registro rápido ficam utilizáveis em até 3 segundos no celular com 4G, medidos no carregamento inicial. É a mesma meta da entrega anterior.
- **NFR2 — Isolamento dos dados.**
  - Toda tabela nova tem Row Level Security ligada e forçada.
  - Os dados da pessoa (FR17) seguem a mesma regra.
  - Testes automatizados tentam ler e escrever como outra pessoa e como não membro, em cada tabela nova, e devem falhar.
  - Há testes de acesso específicos para a visibilidade do cartão compartilhado (FR12) (regra do projeto; raid-log R1, R7).
- **NFR3 — Dinheiro exato.**
  - Todos os valores são guardados em centavos inteiros, nunca em ponto flutuante.
  - O saldo, a Divisão, a fatura e o repasse fecham ao centavo.
  - Há testes com exemplos em centavos para o saldo acumulado, inclusive depois de mudar um mês passado (regra do projeto; raid-log R3).
- **NFR4 — Residência dos dados.** Os dados ficam no Brasil, no Supabase em `sa-east-1`, com as funções da Vercel em `gru1` (regra do projeto).
- **NFR5 — Segredos.** Nenhum segredo fica no código ou no repositório (regra do projeto).
- **NFR6 — Acessibilidade.**
  - O produto segue a WCAG 2.1 nível AA e funciona por teclado.
  - Saldo negativo, pendências e a situação da fatura nunca são mostrados só pela cor.
- **NFR7 — Privacidade e registros.**
  - Logs, eventos e métricas não levam nome, email nem valores de renda, saldo, patrimônio ou benefícios.
  - Os eventos de domínio carregam só identificadores (business-overview).
- **NFR8 — Qualidade.**
  - Os testes vêm depois de cada camada, com piso de 80% de cobertura de linhas no CI.
  - Há testes de equivalência sempre que uma regra existir em TypeScript e em SQL.
  - Os dublês em memória são atualizados a cada mudança no banco (team-practices).
- **NFR9 — Atualidade.** Depois de qualquer mudança que afete o saldo (FR7.5), a próxima abertura do painel de cada pessoa afetada já mostra os valores recalculados. Nenhuma tela mostra um saldo antigo como atual.
- **NFR10 — Entrega.**
  - Cada fatia entra em `develop` por pull request com o CI verde e é publicada em homologação.
  - A fatia fina entra num pull request próprio.
  - A migração da troca de renda é única e vale igual nos dois ambientes (team-practices).

## Restrições

- Os planos gratuitos da Vercel e do Supabase, com orçamento zero e sem prazo fixo (D-19, D-20).
- O stack atual não muda: Next.js, TypeScript `strict`, Supabase (PostgreSQL), npm, Prettier e ESLint (team-practices; architecture).
- Os dados ficam em São Paulo, com RLS em toda tabela e dinheiro em centavos inteiros (regras do projeto).
- A produção só recebe a frente inteira depois da fatia 4 (D-07, D-21).
- Tudo é lançado à mão, sem integração com bancos, corretoras ou operadoras de benefício (D-15, D-16).

## Premissas

- [assumption] Enquanto a Divisão de um mês espera renda (FR5.3), a cota de cada membro nos gastos Divididos daquele mês não é descontada do saldo.
  - O saldo daquele mês aparece marcado "parcial", com o motivo.
  - Motivo: descontar uma cota estimada criaria um valor que muda depois sem aviso.
- [assumption] Num organizador compartilhado com um só membro ativo, um gasto Dividido conta 100% para esse membro. Esse é o estado "sem divisão" que já existe hoje.
- [assumption] Em compras parceladas e séries recorrentes, a escolha de "de quem é" vale para todas as parcelas e ocorrências, e uma confirmação cobre a compra ou a série inteira. Mudar "este e os próximos" pede nova confirmação, pela mesma regra de FR6.7.
- [assumption] As compras do Pessoal da pessoa convidada feitas no cartão compartilhado aparecem para o dono só somadas, pela mesma regra de FR12.1. Motivo: a privacidade do Pessoal vale para os dois lados.
- [assumption] O compartilhamento de um cartão termina sozinho quando o dono e a pessoa convidada deixam de dividir qualquer organizador compartilhado ativo. Motivo: é a condição que FR11.1 exige para convidar.
- [assumption] Uma compra no cartão aguardando confirmação entra no total da fatura, porque o banco cobra. Ela fica fora da parte de cada um até ser confirmada.
- [assumption] O patrimônio informado pode ser zero, mas não negativo; dívidas são lançadas como gastos. Motivo: o saldo já pode ficar negativo pelo uso normal.
- [assumption] Os valores de exemplo dos esboços (R-01, R-03) e a tela da Divisão em espera (R-05) são acertados nos Esboços Refinados seguindo FR8.3, FR5.3 e FR7 (D-37).

## Fora do escopo

- Correções pontuais da homologação e o login com Google, que vão para a frente de correções (D-07).
- Gastos recorrentes com quantidade de meses, também na frente de correções (D-07).
- Cálculo de juros do cartão; juros entram como gasto (D-07).
- Open Finance e busca automática de extrato de banco, investimento ou VR/VA (D-15, D-16).
- Levar as rendas e receitas atuais para o modelo novo; elas são descartadas (D-17).
- Aviso por email de gasto para confirmar ou de convite de cartão. Os avisos ficam no painel, dentro do app (Q3).
- Prazo de vencimento da fatura e alerta de atraso.

## Perguntas em aberto

- O que acontece com os gastos pendentes ou recusados de quem sai de um organizador, como autor ou como pessoa nomeada? Decidir no desenho funcional, junto com o congelamento (architecture, saída do organizador).
- Guardar os dados da pessoa no organizador Pessoal ou em tabelas isoladas por dono: a decisão está marcada para o desenho de domínio (raid-log R7; decision-log).

## Assumptions & Open Questions

- [assumption] As oito premissas da seção "Premissas" acima.
- Duas perguntas ficam para as etapas de desenho, listadas em "Perguntas em aberto".
