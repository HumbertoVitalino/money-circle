# Esboços de Tela — Dinheiro no nível da pessoa

Entradas: `ideation/intent-capture/intent-statement.md` (capacidades e métricas), `ideation/scope-definition/scope-document.md` (regras de escopo e fatias), `ideation/scope-definition/intent-backlog.md` (IB-01 a IB-11), `rough-mockups-questions.md` (Q1 a Q10).

Esboços de baixa fidelidade: caixas, rótulos reais e valores de exemplo. Cores, espaçamento e componentes finais ficam para os Esboços Refinados.

## Regras que valem para todas as telas

- Celular primeiro; no computador, a mesma coluna centralizada com até cerca de 480 px de largura útil (primeira entrega).
- WCAG 2.1 AA: contraste mínimo de 4,5:1 no texto, áreas de toque de pelo menos 44 x 44 px, foco visível, nada comunicado só por cor (o saldo negativo leva sinal de menos e o texto "negativo", não só vermelho).
- Valores em BRL, no formato `R$ 1.234,56`; textos em português do Brasil.
- Design system Orçabeto da primeira entrega: as telas novas reaproveitam o cartão de saldo, a navegação de mês, as barras por categoria, o lançamento rápido, as linhas de lançamento, os avisos e os diálogos que já existem.
- Toda tela tem um `h1` próprio, as regiões `header` e `main`, e o primeiro foco do teclado no link de voltar ou, no painel geral, no seletor de mês.

## Arquitetura de informação

```
Entrar
  |
  +-- (primeira vez) Boas-vindas --> Rendimentos e patrimonio
  |
  v
Painel geral (primeira tela, mes aberto)
  |-- Saldo do mes ----------------> Entradas do mes (ajuste do mes)
  |-- Pendencias ------------------> Gastos para confirmar
  |-- Gastos por organizador ------> Organizador (abas do mes)
  |                                    |-- Lancamentos --> Lancar gasto
  |                                    |-- Resumo
  |                                    |-- Divisao
  |                                    +-- Membros
  |-- Gastos por categoria
  |-- Cartoes ---------------------> Cartao --> Fatura do mes
  |-- Investimentos ---------------> Caixinhas
  |-- VR/VA -----------------------> Beneficios
  +-- Perfil ----------------------> Rendimentos e patrimonio
                                     Categorias, Recorrentes,
                                     Privacidade, Conta
```

Texto alternativo: o painel geral é a primeira tela depois de entrar (Q1). Dele a pessoa vai ao saldo e às entradas do mês, às pendências, a cada organizador, à seção de cartões, às caixinhas, ao VR/VA e ao Perfil. Os rendimentos e o patrimônio ficam no Perfil, e na primeira vez a pessoa passa por eles a partir das boas-vindas (Q2). Os cartões saem do Perfil e passam para o painel (Q6).

Nenhuma tela fica a mais de três toques do painel geral.

---

## T1. Painel geral

Origem: intent-statement ("Painel geral", "Saldo acumulado"); intent-backlog IB-05, IB-06; Q1, Q5, Q7.

```
+--------------------------------------+
| Orcabeto                    [Perfil] |
|    < dezembro de 2026 >              |
+--------------------------------------+
| Saldo do mes                         |
|  Saldo anterior         R$ 1.000,00  |
|  + Entradas             R$ 6.000,00  |
|  - Minha parte saidas   R$ 4.200,00  |
|  - Aplicacoes             R$ 500,00  |
|  = Passa para janeiro   R$ 2.300,00  |
|  [Ver entradas do mes]               |
+--------------------------------------+
| (!) 2 gastos esperam sua confirmacao |
|     [Ver]                            |
+--------------------------------------+
| Gastos por organizador               |
|  Casal          R$ 3.100,00   [>]    |
|  Pessoal        R$ 1.100,00   [>]    |
|  [+ Novo organizador]                |
+--------------------------------------+
| Com o que mais gastei                |
|  Mercado    ##########  R$ 1.400,00  |
|  Moradia    ########    R$ 1.200,00  |
|  Lazer      ###           R$ 450,00  |
+--------------------------------------+
| Cartoes                        [>]   |
|  Nubank Casal  fatura em aberto      |
|  R$ 2.350,00   vence 10/01           |
+--------------------------------------+
| Investimentos                  [>]   |
|  3 caixinhas           R$ 8.500,00   |
+--------------------------------------+
| VR/VA                          [>]   |
|  VR R$ 320,00      VA R$ 610,00      |
+--------------------------------------+
| Patrimonio total      R$ 10.800,00   |
|  (saldo + caixinhas)                 |
+--------------------------------------+
```

- "Minha parte nas saídas" soma, de todos os organizadores, a cota da pessoa nas despesas divididas, 100% das despesas só dela e 100% do Pessoal (intent-statement).
- Cada organizador e cada categoria abre o detalhe; tocar em "Ver entradas do mês" abre T4 (Q3).
- A linha de pendências só aparece quando há gastos para confirmar (Q10) ou uma Divisão esperando rendimentos de alguém (scope-document).
- Patrimônio total = saldo disponível + caixinhas (scope-document, critério de Investimentos).

Estados:

| Estado | O que aparece |
|--------|---------------|
| Vazio | Primeira vez sem rendimentos: o bloco de saldo diz "Configure seus rendimentos para ver o saldo do mês" com o botão [Configurar]; os demais blocos mostram o convite para lançar o primeiro gasto, cadastrar o primeiro cartão, criar a primeira caixinha e informar o VR/VA |
| Carregando | Esqueletos no formato de cada bloco; o seletor de mês já responde |
| Com dados | Como no esboço |
| Erro | Um aviso no lugar do bloco que falhou ("Não foi possível carregar os cartões. [Tentar de novo]"); os outros blocos continuam visíveis |
| Parcial ou limite | Saldo negativo: "= Passa para janeiro  -R$ 320,00 (negativo)" em destaque, sem bloquear nada (scope-definition Q5); muitos organizadores ou categorias: mostra os 5 maiores e "Ver todos"; mês futuro: só entradas previstas e recorrentes |

Acessibilidade: `h1` "Painel geral" (visualmente o nome do mês), cada bloco um `h2`; regiões `header` (marca, Perfil, mês) e `main`; primeiro foco no seletor de mês.

---

## T2. Boas-vindas (primeira vez)

Origem: Q2; intent-backlog IB-01.

```
+--------------------------------------+
| Bem-vindo ao novo Orcabeto           |
+--------------------------------------+
| Agora sua renda e seu patrimonio     |
| ficam no seu perfil e valem para     |
| todos os seus organizadores.         |
|                                      |
| Conte como voce recebe e quanto      |
| voce tem hoje. Leva 1 minuto.        |
|                                      |
|  [ Configurar rendimentos ]          |
|  Fazer depois                        |
+--------------------------------------+
```

- "Fazer depois" leva ao painel geral (T1) no estado vazio do saldo; a Divisão dos organizadores compartilhados espera e avisa quem falta (scope-definition Q6).
- Aparece uma única vez por pessoa, também para quem já usava a primeira entrega, porque as rendas antigas são descartadas (scope-document, "Dados atuais").

Estados: vazio não se aplica; carregando é a própria tela, sem dados; erro só ao salvar, tratado em T3; parcial não se aplica.

Acessibilidade: `h1` "Bem-vindo ao novo Orçabeto"; regiões `header` e `main`; primeiro foco no botão "Configurar rendimentos".

---

## T3. Perfil > Rendimentos e patrimônio

Origem: intent-statement ("Rendimentos e patrimônio no perfil"); intent-backlog IB-01; scope-definition Q1; Q2.

```
+--------------------------------------+
| < Voltar                             |
| Rendimentos e patrimonio             |
+--------------------------------------+
| Como voce recebe                     |
|  Salario (dia 5)        R$ 3.000,00  |
|  Salario (dia 20)       R$ 3.000,00  |
|  [+ Adicionar fonte]                 |
|  Total por mes          R$ 6.000,00  |
+--------------------------------------+
| Patrimonio inicial                   |
|  Quanto voce tem hoje  [R$ 1.000,00] |
|  A partir de          [dezembro/26]  |
+--------------------------------------+
| [ Salvar ]                           |
+--------------------------------------+
```

- Cada fonte tem nome, valor padrão que se repete todo mês e, opcionalmente, o dia em que cai; o salário pago duas vezes vira duas fontes (intent-statement).
- O patrimônio inicial é o ponto de partida do saldo acumulado, no mês escolhido (intent-statement).
- Mudar o valor padrão vale dali em diante; um mês específico é ajustado em T4 (scope-definition Q1).

Estados:

| Estado | O que aparece |
|--------|---------------|
| Vazio | Uma fonte em branco pronta para preencher e a explicação "Adicione cada entrada de dinheiro do mês" |
| Carregando | Esqueleto das duas seções |
| Com dados | Como no esboço |
| Erro | Mensagem abaixo do campo com problema ("Informe um valor maior que zero"); falha ao salvar: aviso com [Tentar de novo] e os campos preenchidos mantidos |
| Parcial ou limite | Muitas fontes: lista rola, total sempre visível; patrimônio zero ou negativo é aceito (dívida) |

Acessibilidade: `h1` "Rendimentos e patrimônio", seções `h2`; regiões `header` e `main`; primeiro foco em "Voltar"; cada campo com rótulo visível.

---

## T4. Entradas do mês (ajuste do mês)

Origem: scope-definition Q1; Q3.

```
+--------------------------------------+
| Entradas de dezembro            [X]  |
+--------------------------------------+
|  Salario (dia 5)                     |
|   padrao R$ 3.000,00                 |
|   neste mes          [R$ 3.000,00]   |
|  Salario (dia 20)                    |
|   padrao R$ 3.000,00                 |
|   neste mes          [R$ 4.500,00]   |
|   ajustado: 13o salario              |
|  [+ Entrada so deste mes]            |
|                                      |
|  Total do mes          R$ 7.500,00   |
|  [ Salvar ]   Voltar ao padrao       |
+--------------------------------------+
```

- Diálogo aberto a partir do bloco de saldo do painel (T1).
- O ajuste vale só para o mês aberto, e a Divisão desse mês usa o valor ajustado (scope-definition Q1).
- "Entrada só deste mês" cobre freela e outras entradas avulsas, que também ficam no nível da pessoa (intent-statement, "Toda entrada fica no perfil").

Estados: vazio (sem fontes configuradas) mostra "Configure seus rendimentos primeiro" com link para T3; carregando mostra esqueleto das linhas; erro ao salvar mantém os valores e mostra [Tentar de novo]; parcial: um mês já fechado e com Divisão calculada avisa "A Divisão de dezembro será recalculada".

Acessibilidade: diálogo com `h2` "Entradas de dezembro"; foco preso no diálogo, Esc fecha e devolve o foco a "Ver entradas do mês"; primeiro foco no primeiro campo de valor.

---

## T5. Organizador (topo novo)

Origem: scope-document ("Toda entrada no perfil"); Q8.

```
+--------------------------------------+
| < Painel         Casal          [v]  |
|    < dezembro de 2026 >              |
+--------------------------------------+
| Saidas do mes           R$ 3.100,00  |
| Minha parte             R$ 1.720,00  |
+--------------------------------------+
| Lancamentos | Resumo | Divisao | ... |
+--------------------------------------+
|  05/12 Mercado   Dividida  R$ 640,00 |
|  04/12 Farmacia  So minha   R$ 85,00 |
|  03/12 Roupa     So de Ana R$ 210,00 |
|        aguardando confirmacao        |
+--------------------------------------+
|                 [ + ]                |
+--------------------------------------+
```

- O topo deixa de mostrar renda: mostra o total de saídas do mês e a parte da pessoa nelas (Q8).
- Cada lançamento mostra de quem é (Dividida, Só minha, Só de [nome]) e, quando for o caso, "aguardando confirmação" em texto (Q10).
- A aba Divisão continua; quando alguém não configurou os rendimentos, ela espera e diz quem falta (scope-definition Q6).
- "< Painel" volta ao painel geral (Q1).

Estados: vazio mostra "Nenhum gasto em dezembro" com o botão de lançar; carregando mostra esqueleto do topo e da lista; erro mostra aviso com [Tentar de novo]; parcial: no Pessoal não há opções de quem é o gasto nem Divisão, e a "Minha parte" é igual ao total.

Acessibilidade: `h1` com o nome do organizador; regiões `header`, `nav` (abas do mês) e `main`; primeiro foco em "< Painel"; abas navegáveis pelas setas.

---

## T6. Lançar gasto num organizador compartilhado

Origem: intent-statement ("De quem é cada gasto"); intent-backlog IB-04; Q4, Q9, Q10.

```
+--------------------------------------+
| Novo gasto em Casal             [X]  |
+--------------------------------------+
|  Valor           [R$ 210,00      ]   |
|  Descricao       [Roupa          ]   |
|  Categoria       [Vestuario     v]   |
|  Data            [03/12/2026     ]   |
|  Cartao          [Nenhum        v]   |
|                                      |
|  De quem e                           |
|  (o) Dividida ( ) So minha           |
|  ( ) So de Ana                       |
|                                      |
|  Ana precisa confirmar este gasto.   |
|  Ate la ele nao desconta de ninguem. |
|                                      |
|  [ Lancar ]                          |
+--------------------------------------+
```

- As três opções ficam sempre visíveis e começam em Dividida (Q4, Q9). Com mais de dois membros, "Só de..." abre a lista de membros.
- A frase sobre confirmação só aparece quando "Só de [nome]" está marcada (Q10).
- No Pessoal, a escolha "De quem é" não aparece.

Estados: vazio é o formulário em branco com Dividida marcada; carregando é o botão "Lançando..." desabilitado; erro mostra a mensagem abaixo do campo ("Informe o valor") ou, ao salvar, aviso com os campos mantidos; parcial: compra parcelada mostra o número de parcelas e o mês da primeira fatura.

Acessibilidade: diálogo com `h2` "Novo gasto em Casal"; "De quem é" é um grupo de opções com legenda, navegável pelas setas; Esc fecha; primeiro foco no campo Valor.

---

## T7. Gastos para confirmar

Origem: Q4, Q10.

```
+--------------------------------------+
| < Painel                             |
| Gastos para confirmar                |
+--------------------------------------+
|  Roupa         Casal       R$ 210,00 |
|  lancado por Joao em 03/12           |
|  [ Confirmar ]   [ Recusar ]         |
+--------------------------------------+
|  Cinema        Casal        R$ 60,00 |
|  lancado por Joao em 01/12           |
|  [ Confirmar ]   [ Recusar ]         |
+--------------------------------------+
```

- Confirmar passa a descontar 100% do saldo da pessoa (intent-statement, "Saídas descontam do dinheiro da pessoa").
- Recusar avisa quem lançou, que escolhe no próprio lançamento: passar para Só minha, Dividida ou apagar (Q10).
- Ação de recusar pede confirmação curta ("Recusar este gasto? João vai escolher o que fazer com ele").

Estados: vazio mostra "Nenhum gasto esperando você" e volta ao painel; carregando mostra esqueleto dos cartões; erro mantém o item e mostra [Tentar de novo]; parcial: gasto parcelado mostra "1 de 6" e a confirmação vale para todas as parcelas.

Acessibilidade: `h1` "Gastos para confirmar", cada item um `h2` com a descrição; regiões `header` e `main`; primeiro foco em "< Painel"; o resultado de cada ação é anunciado numa região `aria-live`.

---

## T8. Cartões (seção do painel geral)

Origem: intent-statement ("Cartão compartilhado"); intent-backlog IB-07; Q6.

```
+--------------------------------------+
| < Painel                             |
| Cartoes                              |
+--------------------------------------+
|  Nubank Casal          (meu)         |
|  compartilhado com Ana               |
|  Fatura dez  R$ 2.350,00  em aberto  |
+--------------------------------------+
|  Itau Ana         (de Ana)           |
|  Fatura dez  R$ 1.200,00  paga       |
+--------------------------------------+
|  Convite: Ana quer compartilhar      |
|  o cartao "Itau Viagem"              |
|  [ Aceitar ]   [ Recusar ]           |
+--------------------------------------+
|  [+ Novo cartao]                     |
+--------------------------------------+
```

- O cadastro de cartões passa do Perfil para esta seção (Q6).
- Num cartão próprio, o dono convida outra pessoa para acompanhá-lo; o cartão aceito aparece também no painel da pessoa convidada (intent-statement).
- Cada cartão abre a fatura do mês (T9).

Estados: vazio mostra "Nenhum cartão cadastrado" com [+ Novo cartão]; carregando mostra esqueleto dos cartões; erro mostra aviso com [Tentar de novo]; parcial: convite vencido aparece como "Convite expirado" sem ações.

Acessibilidade: `h1` "Cartões", cada cartão um `h2`; regiões `header` e `main`; primeiro foco em "< Painel"; a situação da fatura vem em texto, não só em cor.

---

## T9. Fatura do mês

Origem: intent-statement ("Pagamento da fatura e repasse"); intent-backlog IB-08; scope-document, critérios de Cartão compartilhado e Fatura.

```
+--------------------------------------+
| < Cartoes                            |
| Nubank Casal                         |
|    < fatura de dezembro >            |
+--------------------------------------+
| Total da fatura         R$ 2.350,00  |
| Situacao: paga em parte              |
| Pago                    R$ 2.000,00  |
| Falta pagar               R$ 350,00  |
+--------------------------------------+
| Repasse de Ana                       |
| Parte de Ana            R$ 1.180,00  |
| Ja repassado            R$ 1.000,00  |
| Falta repassar            R$ 180,00  |
+--------------------------------------+
| Compras                              |
|  Casal (detalhe)        R$ 1.600,00  |
|  Minhas (detalhe)         R$ 550,00  |
|  Pessoal de Joao (soma)   R$ 200,00  |
+--------------------------------------+
| [Registrar pagamento]                |
| [Registrar repasse]                  |
+--------------------------------------+
```

- Pagamento e repasse são lançados à mão e ligados à fatura, inclusive quando o pagamento é menor que ela; eles não descontam o saldo de novo (intent-statement).
- A pessoa convidada vê o total, as compras do organizador e as dela em detalhe; as compras do Pessoal do dono aparecem só somadas (scope-document, critério de Cartão compartilhado).
- Juros não são calculados; quando houver, são lançados como despesa (intent-statement, Initial Scope Signal).

Estados: vazio mostra "Nenhuma compra nesta fatura"; carregando mostra esqueleto; erro ao registrar mantém o formulário e mostra [Tentar de novo]; parcial: pagamento maior que a fatura avisa "O pagamento passa do total em R$ 50,00" e permite seguir.

Acessibilidade: `h1` com o nome do cartão, seções `h2`; regiões `header` e `main`; primeiro foco em "< Cartões"; a situação é texto ("paga em parte"), não só cor.

---

## T10. Investimentos (caixinhas)

Origem: intent-statement ("Investimentos"); intent-backlog IB-09; Q7.

```
+--------------------------------------+
| < Painel                             |
| Investimentos                        |
+--------------------------------------+
| Total nas caixinhas     R$ 8.500,00  |
+--------------------------------------+
|  Reserva           R$ 6.000,00       |
|  [Aplicar] [Resgatar] [Atualizar]    |
+--------------------------------------+
|  Viagem            R$ 2.000,00       |
|  [Aplicar] [Resgatar] [Atualizar]    |
+--------------------------------------+
|  [+ Nova caixinha]                   |
+--------------------------------------+
```

- Aplicar tira do saldo disponível do mês; resgatar devolve; atualizar o valor (rendimento) muda o patrimônio, não o saldo (scope-document, critério de Investimentos).

Estados: vazio mostra "Crie uma caixinha para separar o que você investe" com [+ Nova caixinha]; carregando mostra esqueleto; erro mantém o formulário com [Tentar de novo]; parcial: aplicar mais que o saldo disponível é permitido e deixa o saldo negativo em destaque, como no restante do produto (scope-definition Q5).

Acessibilidade: `h1` "Investimentos", cada caixinha um `h2`; regiões `header` e `main`; primeiro foco em "< Painel"; os botões de cada caixinha incluem o nome dela no rótulo acessível ("Aplicar em Reserva").

---

## T11. VR/VA

Origem: intent-statement ("VR/VA"); intent-backlog IB-10; Q7.

```
+--------------------------------------+
| < Painel                             |
| VR/VA                                |
|    < dezembro de 2026 >              |
+--------------------------------------+
|  VR  saldo R$ 320,00   [Lancar]      |
|  VA  saldo R$ 610,00   [Lancar]      |
|  [Atualizar saldos]                  |
+--------------------------------------+
| Onde gastei                          |
|  Restaurante X  ######   R$ 280,00   |
|  Padaria Y      ###      R$ 120,00   |
+--------------------------------------+
| Com que frequencia                   |
|  14 usos no mes, media de 3,5 por    |
|  semana; mais usado as tercas        |
+--------------------------------------+
```

- Os saldos de VR e VA ficam fora do saldo, do patrimônio e da Divisão (intent-statement).
- Lançamento à mão: valor, local e data; "Atualizar saldos" é a correção manual do saldo de cada benefício (build-vs-buy: sem busca automática do extrato).

Estados: vazio mostra "Informe o saldo do seu VR e VA" com os dois campos; carregando mostra esqueleto; erro mantém o lançamento com [Tentar de novo]; parcial: só VR ou só VA aparece sozinho; gasto maior que o saldo é aceito e mostra o saldo negativo em texto.

Acessibilidade: `h1` "VR/VA", seções `h2`; regiões `header` e `main`; primeiro foco em "< Painel"; as barras de "Onde gastei" têm o valor em texto ao lado.

---

## Fora destes esboços

- Política de privacidade e termos atualizados (IB-11): reaproveitam a tela "Antes de começar" da primeira entrega, sem tela nova.
- Gastos recorrentes com quantidade de meses e as correções da homologação ficam na frente de correções (scope-document, "Fora do escopo").

## Assumptions & Open Questions

None.
