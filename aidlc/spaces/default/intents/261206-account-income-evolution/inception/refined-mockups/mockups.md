# Telas Refinadas — Dinheiro no nível da pessoa

**Entradas:**
- `ideation/rough-mockups/wireframes.md` (wireframes, T1 a T11) e `ideation/rough-mockups/user-flow.md` (user-flow, F1 a F9), com a revisão dos esboços (R-01 a R-07);
- `inception/user-stories/stories.md` (stories, US1.1 a US7.2);
- `inception/requirements-analysis/requirements.md` (requirements, FR1 a FR17 e NFR1 a NFR10);
- `inception/practices-discovery/team-practices.md` (team-practices: interface em português do Brasil, BRL com `Intl.NumberFormat`, design system existente);
- `refined-mockups-questions.md` (Q1 a Q4 e o resumo confirmado);
- o design system Orçabeto em `src/ui-kit/`.

Fidelidade média a alta: estrutura, rótulos reais, valores de exemplo que fecham ao centavo e estados de cada tela. Cores e tipografia vêm dos tokens do Orçabeto (`design-system-mapping.md`). O comportamento de cada componente novo está em `interaction-spec.md`.

## Dados de exemplo (valem para todas as telas)

Rafa, em dezembro de 2026:

| Item | Valor |
|---|---|
| Patrimônio informado em dezembro (saldo anterior) | R$ 10.000,00 |
| Entradas: Salário dia 5 + Salário dia 20 | R$ 3.000,00 + R$ 3.000,00 = R$ 6.000,00 |
| Minha parte na "Casa" | R$ 1.720,00 |
| Minha parte no Pessoal | R$ 1.100,00 |
| Minha parte nas saídas | R$ 1.720,00 + R$ 1.100,00 = R$ 2.820,00 |
| Aplicações | R$ 500,00 |
| Saldo final | R$ 10.000,00 + R$ 6.000,00 − R$ 2.820,00 − R$ 500,00 = **R$ 12.680,00** |

A "Casa" em dezembro (Divisão 60% Rafa, 40% Ana):

| Gasto | Valor | Rafa | Ana |
|---|---|---|---|
| Dividida (vários) | R$ 2.700,00 | R$ 1.620,00 | R$ 1.080,00 |
| Só minha (Rafa) | R$ 100,00 | R$ 100,00 | — |
| Só da Ana, confirmado | R$ 300,00 | — | R$ 300,00 |
| **Total de saídas** | **R$ 3.100,00** | **R$ 1.720,00** | **R$ 1.380,00** |
| Roupa, lançada por Rafa "Só da Ana", recusada por Ana | R$ 210,00 | fora dos totais | fora dos totais |
| Conserto da bicicleta, lançado por Ana "Só do Rafa", aguardando Rafa | R$ 90,00 | fora dos totais | fora dos totais |

As duas partes somam o total: R$ 1.720,00 + R$ 1.380,00 = R$ 3.100,00. Isso resolve a revisão dos esboços R-01 (FR8.3).

## Regras visuais gerais

- Celular primeiro (Pixel 7 como referência); no computador, a mesma coluna centralizada com até 480 px de largura útil, no `AppShell`.
- Tema claro e escuro pelos tokens do Orçabeto.
- Valores em BRL, `R$ 1.234,56`, com algarismos tabulares; saídas e entradas com sinal (− e +), nunca só pela cor.
- Saldo negativo: sinal de menos, a palavra "negativo" e o token de destaque, sem bloquear nada (FR7.4).
- Uma ação `primary` por tela. Despesa nunca em vermelho; `destructive` só para erro e exclusão.
- Toda tela tem um `h1` próprio, as regiões `header` e `main`, e um primeiro foco definido.

## Navegação

```
Entrar
  |
  +-- (textos legais novos) Aceite --> (primeira vez) Boas-vindas --> Rendimentos e patrimonio
  v
R1 Painel geral
  |-- Saldo do mes ---------> R4 Entradas do mes --> R5 Entrada avulsa
  |-- Pendencias -----------> R7 Pendencias
  |-- Gastos por organizador -> R8 Organizador (Lancamentos | Resumo | Divisao | Membros)
  |-- Gastos por categoria
  |-- Gastos do mes (5) ----> R6 Gastos do mes (filtros)
  |-- Cartoes --------------> R10 Cartoes --> R12 Fatura;  R11 Compartilhar
  |-- Investimentos --------> R13 Caixinhas
  |-- VR/VA ----------------> R14 Beneficios
  +-- Perfil ---------------> R3 Rendimentos e patrimonio (e R5), Categorias,
                              Recorrentes, Privacidade, Conta
Registro rapido (R9): botao + do organizador, R6 e "Lancar" de R14
```

Texto alternativo: depois de entrar, quem tem textos legais novos aceita primeiro; na primeira vez, vem o passo de boas-vindas; depois, o painel geral. Do painel a pessoa vai às entradas do mês, às pendências, a cada organizador, à lista de gastos do mês, aos cartões, às caixinhas, ao VR/VA e ao Perfil. Nenhuma tela fica a mais de três toques do painel.

## Telas

### R1. Painel geral — US3.1, US3.3, US3.4, US4.1, US5.1, US6.1

```
+--------------------------------------------+
| Orcabeto                         [Perfil]  |
|        < dezembro de 2026 >                |
+--------------------------------------------+
| Saldo do mes                               |
|  Saldo anterior              R$ 10.000,00  |
|  + Entradas                   R$ 6.000,00  |
|  - Minha parte nas saidas     R$ 2.820,00  |
|  - Aplicacoes                   R$ 500,00  |
|  = Saldo final               R$ 12.680,00  |
|  [Entradas do mes]                         |
+--------------------------------------------+
| (i) Pendencias                             |
|  1 gasto para voce confirmar               |
|  1 gasto recusado espera sua decisao       |
|  [Ver pendencias]                          |
+--------------------------------------------+
| Gastos por organizador                     |
|  Casa      minha parte R$ 1.720,00    [>]  |
|  Pessoal   minha parte R$ 1.100,00    [>]  |
|  Soma                  R$ 2.820,00         |
|  [+ Novo organizador]                      |
+--------------------------------------------+
| Gastos por categoria (minha parte)         |
|  Moradia   ##########       R$ 960,00      |
|  Mercado   ########         R$ 840,00      |
|  Lazer     ####             R$ 450,00      |
|  [Ver todas]                               |
+--------------------------------------------+
| Gastos do mes                              |
|  12/12 Mercado    Casa . Mercado  -R$ 384,00|
|  10/12 Farmacia   Pessoal . Saude  -R$ 85,00|
|  09/12 Almoco     Pessoal . Alim.  VR R$ 32 |
|  08/12 Aluguel    Casa . Moradia  -R$ 960,00|
|  07/12 Cinema     Pessoal . Lazer  -R$ 60,00|
|  [Ver todos]                               |
+--------------------------------------------+
| Cartoes (fatia 2)                     [>]  |
|  Nubank Casa   dez R$ 1.800,00 paga em parte|
+--------------------------------------------+
| Investimentos (fatia 3)               [>]  |
|  2 caixinhas                 R$ 8.000,00   |
|  Patrimonio total            R$ 20.680,00  |
|  (saldo final + caixinhas)                 |
+--------------------------------------------+
| VR/VA (fatia 4)                       [>]  |
|  VR R$ 320,00        VA R$ 610,00          |
+--------------------------------------------+
```

- O topo segue FR8.2: saldo anterior, entradas, minha parte nas saídas, aplicações e saldo final. A linha de resgates aparece só quando há resgate no mês (FR7.1).
- "Gastos por organizador" mostra a minha parte, com esse rótulo, e a linha "Soma" repete a minha parte nas saídas do topo (FR8.3; revisão dos esboços R-01).
- "Gastos do mês" mostra os 5 mais recentes, cada um com organizador e categoria e o valor que conta para mim (Q1; FR8.5). Num gasto Dividido, o valor é a minha parte. Um gasto pago com VR/VA leva a marca "VR" ou "VA" e não tem sinal de menos, porque não desconta do saldo (FR15.2).
- Os blocos de cartões, investimentos e VR/VA só aparecem depois que a fatia deles é entregue (FR8.8). Na fatia 1, o painel termina em "Gastos do mês".
- O bloco de pendências só aparece quando há algo pendente (FR8.6).

Estados:

| Estado | O que aparece |
|---|---|
| Vazio | Sem fontes nem patrimônio: o bloco de saldo diz "Informe seus rendimentos e seu patrimônio para ver o saldo do mês" com [Começar], que abre as boas-vindas (FR8.9). Os outros blocos mostram o convite de cada um ("Nenhum gasto em dezembro") |
| Mês antes do início | "Seu saldo começa em dezembro de 2026." no lugar dos valores, sem R$ 0,00 (FR2.2; AC1.4.4) |
| Carregando | Esqueletos no formato de cada bloco; o seletor de mês já responde |
| Com dados | Como no esboço |
| Erro | Aviso no lugar do bloco que falhou ("Não foi possível carregar os gastos. [Tentar de novo]"); os outros blocos continuam |
| Parcial | Divisão da "Casa" esperando a renda de Ana: o título vira "Saldo do mês (parcial)" e uma linha diz "A Divisão da Casa espera a renda de Ana. Sua cota nos gastos divididos da Casa ainda não entrou." (premissa da Divisão em espera; AC3.1.6; revisão dos esboços R-05) |
| Negativo | "= Saldo final  −R$ 350,00 (negativo)" com o token de destaque; nada é bloqueado (FR7.4) |
| Muitos itens | Organizadores e categorias: os 5 maiores e "Ver todos" |

### R2. Aceite dos textos legais e boas-vindas — US1.4, US6.3

```
+--------------------------------------------+      +--------------------------------------------+
| Antes de continuar                         |      | Bem-vindo ao novo Orcabeto                 |
+--------------------------------------------+      +--------------------------------------------+
| Atualizamos a politica de privacidade.     |      | Agora sua renda e seu patrimonio ficam no  |
| Ela agora trata de rendimentos,            |  ->  | seu perfil e valem para todos os seus      |
| patrimonio, investimentos, VR/VA e cartao  |      | organizadores.                             |
| compartilhado.                             |      |                                            |
|  [Ler a politica]  [Ler os termos]         |      | Conte como voce recebe e quanto voce tem   |
|  [ ] Li e aceito a nova versao             |      | hoje. Leva 1 minuto.                       |
|  [ Continuar ]                             |      |  [ Configurar rendimentos ]                |
+--------------------------------------------+      |  Fazer depois                              |
                                                    +--------------------------------------------+
```

- O aceite vem antes das boas-vindas e de qualquer outra tela, enquanto a pessoa não aceitar a versão nova (FR3.3, FR16.2; revisão dos esboços R-06). Reaproveita `PolicyAcceptance` e `LegalDocumentDialog`.
- As boas-vindas aparecem quando a pessoa ainda não tem nenhuma fonte, nenhum patrimônio informado e nunca escolheu "Fazer depois" (FR3.1). "Fazer depois" leva ao painel no estado vazio (FR3.2).
- Para quem já usava a primeira entrega, as rendas antigas foram descartadas (FR4.2), então essa pessoa também vê as boas-vindas.

Estados: aceite sem a caixa marcada mantém [Continuar] habilitado e, ao tocar, diz "Marque o aceite para continuar" junto da caixa; erro ao registrar o aceite mostra [Tentar de novo]; as boas-vindas não carregam dados.

### R3. Perfil > Rendimentos e patrimônio — US1.1, US1.4, US1.3

```
+--------------------------------------------+
| < Perfil                                   |
| Rendimentos e patrimonio                   |
+--------------------------------------------+
| Como voce recebe                           |
|  Salario dia 5         R$ 3.000,00   [...] |
|   desde dez/2026                           |
|  Salario dia 20        R$ 3.000,00   [...] |
|   desde dez/2026                           |
|  [+ Adicionar fonte]                       |
|  Total por mes         R$ 6.000,00         |
+--------------------------------------------+
| Entradas avulsas                           |
|  15/11 Freela site      +R$ 800,00   [...] |
|  [+ Entrada avulsa]                        |
+--------------------------------------------+
| Patrimonio                                 |
|  Quanto voce tem hoje   R$ 10.000,00 [Editar]|
|  Seu saldo comeca em dezembro de 2026.     |
+--------------------------------------------+
```

- Cada fonte abre um formulário com nome, valor padrão e mês de início, que vem no mês atual (FR1.1). O menu [...] tem "Mudar valor a partir deste mês" (FR1.4), "Encerrar a partir de um mês" (FR1.5) e "Excluir fonte".
- O patrimônio não tem campo de mês: o saldo começa no mês em que ele é informado pela primeira vez, e o texto abaixo diz qual (FR2.2). Editar o valor recalcula todos os meses desde o início (FR2.3), e o formulário diz isso antes de salvar.
- "Entrada avulsa" abre R5, o mesmo formulário do diálogo de entradas do mês (Q3).

Estados:

| Estado | O que aparece |
|---|---|
| Vazio | "Adicione cada dinheiro que entra todo mês, como um salário." com [+ Adicionar fonte]; patrimônio com [Informar] |
| Carregando | Esqueleto das três seções |
| Erro de campo | Valor padrão R$ 0,00 ou acima de R$ 9.999.999,99: "Informe um valor entre R$ 0,01 e R$ 9.999.999,99", com o que foi digitado mantido (AC1.1.3); patrimônio negativo: "O patrimônio não pode ser negativo. Lance dívidas como gastos." (AC1.4.7) |
| Erro ao salvar | Aviso com [Tentar de novo] e os campos mantidos |
| Fonte encerrada | Fica numa seção recolhida "Encerradas", com o mês do fim |

### R4. Entradas do mês (diálogo) — US1.3

```
+--------------------------------------------+
| Entradas de dezembro                  [X]  |
+--------------------------------------------+
|  Salario dia 5                             |
|   padrao R$ 3.000,00                       |
|   neste mes              [R$ 3.000,00]     |
|  Salario dia 20                            |
|   padrao R$ 3.000,00                       |
|   neste mes              [R$ 3.000,00]     |
|  Entradas avulsas de dezembro              |
|   nenhuma               [+ Entrada avulsa] |
|                                            |
|  Total do mes            R$ 6.000,00       |
|  Conta na Divisao        R$ 6.000,00       |
|  [ Salvar ]                                |
+--------------------------------------------+
```

- O total do mês é o mesmo valor de "Entradas" do painel (revisão dos esboços R-03).
- Mudar "neste mês" ajusta só aquele mês, inclusive para R$ 0,00 (FR1.3). Uma fonte ajustada mostra "ajustado" em texto e o link "Voltar ao padrão".
- "Conta na Divisão" soma só as fontes; uma entrada avulsa aumenta o total do mês, mas não essa linha (FR1.6, FR5.1). Exemplo: com um freela de R$ 800,00, o total do mês fica R$ 6.800,00 e "Conta na Divisão" continua R$ 6.000,00.
- Quando a Divisão de um organizador naquele mês está calculada e não congelada, o diálogo avisa antes de salvar: "A Divisão de dezembro da Casa será recalculada." Quando está congelada: "A Divisão de dezembro da Casa está congelada e não muda." (FR5.5, FR5.6)

Estados: sem fontes, "Configure seus rendimentos primeiro" com link para R3; carregando, esqueleto das linhas; erro ao salvar mantém os valores e mostra [Tentar de novo].

### R5. Entrada avulsa (formulário) — US1.3

```
+--------------------------------------------+
| Nova entrada avulsa                   [X]  |
+--------------------------------------------+
|  Valor           [R$ 800,00         ]      |
|  Descricao       [Freela site       ]      |
|  Data            [15/12/2026        ]      |
|  Entra no seu saldo do mes. Nao muda a     |
|  sua renda na Divisao.                     |
|  [ Salvar ]                                |
+--------------------------------------------+
```

- Abre a partir de R3 e de R4 (Q3). Aberto de R4, a data vem no mês do diálogo.

Estados: valor vazio ou zero, "Informe um valor maior que zero"; erro ao salvar mantém os campos.

### R6. Gastos do mês (lista completa) — US3.3

```
+--------------------------------------------+
| < Painel                                   |
| Gastos de dezembro                         |
|  [Organizador: Todos v] [Categoria: Todas v]|
+--------------------------------------------+
| 12 de dezembro                             |
|  Mercado     Casa . Mercado                |
|   Dividida, minha parte       -R$ 384,00   |
| 10 de dezembro                             |
|  Farmacia    Pessoal . Saude   -R$ 85,00   |
| 09 de dezembro                             |
|  Almoco      Pessoal . Alimentacao         |
|   pago com VR                  R$ 32,00    |
|  ...                                       |
+--------------------------------------------+
| Minha parte nas saidas        R$ 2.820,00  |
+--------------------------------------------+
```

- Cada linha mostra organizador e categoria (FR8.5). Os filtros mudam a lista e o total do rodapé, que diz o filtro aplicado ("Minha parte em Casa: R$ 1.720,00").
- Gastos aguardando confirmação ou recusados aparecem com a marca em texto e sem valor descontado (FR6.4).

Estados: vazio, "Nenhum gasto em dezembro"; vazio com filtro, "Nenhum gasto de Mercado em dezembro" com [Limpar filtros]; carregando, esqueleto; erro, [Tentar de novo].

### R7. Pendências — US2.2, US3.4, US4.2

```
+--------------------------------------------+
| < Painel                                   |
| Pendencias                                 |
+--------------------------------------------+
| Para confirmar                             |
|  Conserto bicicleta  Casa       R$ 90,00   |
|  lancado por Ana em 11/12, so seu          |
|  [ Confirmar ]   [ Recusar ]               |
+--------------------------------------------+
| Recusados                                  |
|  Roupa             Casa        R$ 210,00   |
|  Ana recusou em 08/12                      |
|  [Fica so minha] [Dividir] [Apagar]        |
+--------------------------------------------+
| Divisao esperando                          |
|  Viagem: falta o seu consentimento         |
|  [Abrir a Divisao]                         |
+--------------------------------------------+
| Convites de cartao (fatia 2)               |
|  Caio quer compartilhar "Inter Viagem"     |
|  [ Aceitar ]   [ Recusar ]                 |
+--------------------------------------------+
```

- Visão de Rafa. Uma tela só, com as seções que tiverem itens (Q2; FR8.6). Cada item diz o organizador, o valor, quem lançou e a data.
- Confirmar desconta 100% de quem confirma (FR6.5). Recusar pede uma confirmação curta: "Recusar este gasto? Ana vai escolher o que fazer com ele."
- Em "Recusados", quem lançou escolhe Só minha ("Fica só minha"), Dividida ("Dividir") ou apagar (FR6.5; revisão dos esboços R-02). "Apagar" usa o `ConfirmDialog`.
- Quando a pessoa precisa de renda para uma Divisão, o item leva aos rendimentos do Perfil; quando falta o consentimento, abre a Divisão do organizador (AC3.4.3).
- Uma compra parcelada mostra "3 parcelas de R$ 200,00"; a decisão vale para todas (premissa de parcelas e séries).

Estados: vazio, "Nada esperando por você." com [Voltar ao painel]; carregando, esqueleto; erro numa ação mantém o item e mostra [Tentar de novo]; o resultado de cada ação é anunciado ("Gasto confirmado.").

### R8. Organizador — US3.5, US1.2, US2.1, US2.2

```
+--------------------------------------------+
| < Painel          Casa               [v]   |
|        < dezembro de 2026 >                |
+--------------------------------------------+
| Saidas do mes               R$ 3.100,00    |
| Minha parte                 R$ 1.720,00    |
+--------------------------------------------+
| Lancamentos | Resumo | Divisao | Membros   |
+--------------------------------------------+
| 12/12 Mercado    Dividida       R$ 640,00  |
| 11/12 Bicicleta  So do Rafa      R$ 90,00  |
|       aguardando sua confirmacao           |
| 10/12 Lampada    So minha       R$ 100,00  |
| 08/12 Roupa      So da Ana      R$ 210,00  |
|       recusado por Ana                     |
+--------------------------------------------+
|                    [ + ]                   |
+--------------------------------------------+
```

- O topo mostra o total de saídas do mês e a minha parte, e nunca "entradas menos gastos" (FR4.3, FR9.1). No Pessoal, o topo mostra só "Saídas do mês" (FR9.2).
- Gastos aguardando confirmação ou recusados ficam fora do total e da minha parte, como ficam fora dos totais da Divisão (FR6.4). Quando há algum, uma linha abaixo do topo diz "R$ 300,00 aguardando confirmação ou recusados, fora do total" (R$ 90,00 + R$ 210,00).
- Cada lançamento diz de quem é (Dividida, Só minha, Só de [nome]) e, quando for o caso, "aguardando sua confirmação", "aguardando confirmação de Ana" ou "recusado por Ana", em texto (FR6.4).

**Aba Divisão — calculada:**

```
| Divisao de dezembro                        |
|  Rafa        60%        R$ 1.620,00        |
|  Ana         40%        R$ 1.080,00        |
|  Gastos divididos       R$ 2.700,00        |
|  Renda pelo perfil de cada um.             |
|  [Minha visibilidade: proporcao v]         |
```

**Aba Divisão — esperando (revisão dos esboços R-05):**

```
| Divisao de dezembro                        |
|  (i) A Divisao espera:                     |
|   - a renda de Ana em dezembro             |
|  Os gastos continuam sendo registrados.    |
|  Gastos divididos       R$ 2.700,00        |
|  As cotas aparecem quando todos tiverem    |
|  renda e consentimento.                    |
```

- Com a visibilidade de Ana por proporção, Rafa vê só "40%"; por valor, vê também a renda de Ana no mês. A tela nunca recebe o valor quando a visibilidade é por proporção (FR5.4; AC1.2.4).
- Na espera, a lista diz quem falta e o quê: renda, consentimento ou os dois (FR5.3). Para quem falta, o item leva ao que resolver.
- O pedido de consentimento (`SplitPanel`) troca o texto para: "Para dividir os gastos da Casa pela renda, a Divisão usa a renda que você informa no seu perfil. Você escolhe se os outros membros veem o valor ou só a proporção." (FR5.2; AC1.2.5)
- Num mês congelado, a aba mostra "Congelada em [data]: [motivo]" e as cotas guardadas (FR5.6).

Estados: vazio, "Nenhum gasto em dezembro" com o botão de lançar; carregando, esqueleto do topo e da lista; erro, aviso com [Tentar de novo].

### R9. Registro rápido e edição de gasto — US1.5, US2.1, US2.3, US6.2

```
+--------------------------------------------+
| Novo gasto em Casa                    [X]  |
+--------------------------------------------+
|  Valor           [R$ 210,00         ]      |
|  Categoria       [Vestuario        v]      |
|  Descricao       [Roupa             ]      |
|  Data            [08/12/2026        ]      |
|  Pago com   (o) Conta ou cartao            |
|             ( ) VR  ( ) VA  (fatia 4)      |
|  Cartao          [Nenhum           v]      |
|                                            |
|  De quem e                                 |
|  (o) Dividida ( ) So minha ( ) So de Ana   |
|                                            |
|  [ Lancar ]                                |
+--------------------------------------------+
```

- Só há gasto: não existe mais o tipo "entrada", e só categorias de gasto são oferecidas (FR4.1; AC1.5.1). O `QuickAdd` perde a escolha entre entrada e saída.
- "De quem é" começa sempre em Dividida (FR6.1). Com três ou mais membros, "Só de..." abre a lista dos outros membros ativos. No Pessoal, o grupo não aparece.
- Com "Só de Ana" marcada, aparece a frase: "Ana precisa confirmar este gasto. Até lá ele não desconta de ninguém." (FR6.4)
- **Pago com** (fatia 4, Q4): ao escolher VR ou VA num organizador compartilhado, "De quem é" trava em Só minha e mostra: "Gasto pago com VR/VA é só seu e fica fora da Divisão." O campo Cartão some, porque o gasto não entra em fatura (FR15.2). No Pessoal, só o campo Cartão some.
- Antes da fatia 2, o campo Cartão lista os cartões da própria pessoa; depois, também os cartões compartilhados com ela (FR11.4).

**Editar um gasto "Só de [nome]" já confirmado (FR6.7):** ao mudar valor, data ou de quem é, aparece antes de salvar: "Ana vai precisar confirmar este gasto de novo." Mudar só a descrição ou a categoria não mostra o aviso.

Estados: vazio é o formulário com Dividida e "Conta ou cartão" marcados; carregando, "Lançando..." desabilitado; erro de campo, "Informe o valor"; erro ao salvar, aviso com os campos mantidos; compra parcelada mostra o número de parcelas e o mês da primeira fatura.

### R10. Cartões — US4.1, US4.2

```
+--------------------------------------------+
| < Painel                                   |
| Cartoes                                    |
+--------------------------------------------+
|  Nubank Casa                    (seu)      |
|  fecha dia 25 . compartilhado com Ana      |
|  Fatura dez  R$ 1.800,00  paga em parte    |
|  [Compartilhar] [...]                      |
+--------------------------------------------+
|  Itau Ana                    (de Ana)      |
|  Fatura dez  R$ 420,00   em aberto         |
+--------------------------------------------+
|  [+ Novo cartao]                           |
+--------------------------------------------+
```

- A seção substitui Perfil > Cartões (FR10.1). O menu [...] tem Renomear, Mudar fechamento e Arquivar, como hoje (FR10.2).
- Um cartão de outra pessoa diz de quem é e tem "Sair do cartão" no menu (FR11.3).
- Convites recebidos aparecem em R7 e no topo desta tela.

Estados: vazio, "Nenhum cartão cadastrado" com [+ Novo cartão]; carregando, esqueleto; erro, [Tentar de novo]; arquivados numa seção recolhida.

### R11. Compartilhar cartão (diálogo) — US4.2

```
+--------------------------------------------+
| Compartilhar Nubank Casa              [X]  |
+--------------------------------------------+
| Com quem divide um organizador com voce:   |
|  ( ) Ana       Casa                        |
|  ( ) Caio      Viagem                      |
|                                            |
| A pessoa ve o total da fatura, as compras  |
| dos organizadores que voces dividem e as   |
| dela. As compras do seu Pessoal aparecem   |
| so somadas.                                |
|  [ Enviar convite ]                        |
+--------------------------------------------+
```

- Só aparecem as pessoas que dividem com o dono um organizador compartilhado ativo (FR11.1; revisão dos esboços R-04). O servidor nega qualquer outra (AC4.2.2).
- Num cartão já compartilhado, o diálogo mostra a pessoa e [Parar de compartilhar], com `ConfirmDialog` (FR11.3).
- Convite enviado e ainda sem resposta aparece como "Convite enviado para Ana" com [Cancelar convite]. Convite recusado volta a mostrar a pessoa na lista. O convite não vence.

Estados: sem ninguém elegível, "Para compartilhar, divida um organizador com a pessoa primeiro."; erro ao enviar, [Tentar de novo].

### R12. Fatura do mês — US4.3, US4.4, US4.5, US4.6

Visão de Ana (pessoa convidada):

```
+--------------------------------------------+
| < Cartoes                                  |
| Nubank Casa (de Rafa)                      |
|       < fatura de dezembro >               |
+--------------------------------------------+
| Total da fatura             R$ 1.800,00    |
| Situacao: paga em parte                    |
|  Pago                       R$ 1.500,00    |
|  Falta pagar                  R$ 300,00    |
+--------------------------------------------+
| Sua parte                                  |
|  Parte de Ana                 R$ 700,00    |
|  Ja repassado                 R$ 500,00    |
|  Falta repassar               R$ 200,00    |
+--------------------------------------------+
| Compras                                    |
|  Casa (detalhe)                            |
|   02/12 Mercado  Dividida   R$ 1.500,00    |
|   05/12 Curso    So da Ana    R$ 100,00    |
|  Pessoal de Rafa (somado)     R$ 200,00    |
+--------------------------------------------+
| [Registrar repasse]  [Registrar pagamento] |
+--------------------------------------------+
```

- A conta fecha: R$ 1.500,00 + R$ 100,00 + R$ 200,00 = R$ 1.800,00. A parte de Ana é 40% de R$ 1.500,00 mais R$ 100,00 = R$ 700,00 (FR13.4).
- A situação é texto: "em aberto", "paga em parte" ou "paga" (FR13.2). Pagamento maior que a fatura mostra "O pagamento passa do total em R$ 50,00" e deixa seguir.
- As compras do Pessoal do dono aparecem numa linha somada, sem descrição, categoria nem data (FR12.1, FR12.2). Na visão de Rafa, compras do Pessoal de Ana aparecem do mesmo jeito (premissa da privacidade do Pessoal).
- Pagamento e repasse são formulários curtos (valor e data), ligados à fatura. Qualquer um dos dois registra o repasse, e a lista "Repasses" mostra quem registrou (FR13.4). Nenhum dos dois muda o saldo (FR13.3).
- Juros: o texto de ajuda do pagamento diz "Juros não são calculados. Se houver, lance como um gasto." (FR13.5)
- Uma compra aguardando confirmação entra no total da fatura e aparece com a marca, fora da parte de cada um (premissa das compras pendentes no cartão).

Estados: vazio, "Nenhuma compra nesta fatura"; carregando, esqueleto; erro ao registrar mantém o formulário e mostra [Tentar de novo].

### R13. Investimentos (caixinhas) — US5.1

```
+--------------------------------------------+
| < Painel                                   |
| Investimentos                              |
+--------------------------------------------+
| Total nas caixinhas          R$ 8.000,00   |
| Saldo de dezembro           R$ 12.680,00   |
| Patrimonio total            R$ 20.680,00   |
+--------------------------------------------+
|  Reserva                     R$ 6.000,00   |
|  [Aplicar] [Resgatar] [Atualizar valor]    |
+--------------------------------------------+
|  Viagem                      R$ 2.000,00   |
|  [Aplicar] [Resgatar] [Atualizar valor]    |
+--------------------------------------------+
|  [+ Nova caixinha]                         |
+--------------------------------------------+
```

- Aplicar tira do saldo do mês e soma à caixinha; resgatar faz o contrário; atualizar o valor muda só o patrimônio total (FR14.2 a FR14.5).
- Aplicar mais do que o saldo é permitido: o diálogo avisa "Seu saldo de dezembro vai ficar negativo em R$ 320,00." e deixa seguir (FR7.4; user-flow F8).
- Resgatar mais do que a caixinha é negado: "A caixinha tem R$ 2.000,00." (FR14.3)
- "Arquivar" fica no menu da caixinha e só é habilitado com valor zero; com valor, o menu explica "Resgate tudo para arquivar." (FR14.6)

Estados: vazio, "Crie uma caixinha para separar o que você guarda." com [+ Nova caixinha]; carregando, esqueleto; erro, formulário mantido com [Tentar de novo].

### R14. VR/VA — US6.1, US6.2

```
+--------------------------------------------+
| < Painel                                   |
| VR/VA                                      |
|        < dezembro de 2026 >                |
+--------------------------------------------+
|  VR   saldo R$ 320,00                      |
|   [Registrar recarga]  [Lancar gasto]      |
|  VA   saldo R$ 610,00                      |
|   [Registrar recarga]  [Lancar gasto]      |
+--------------------------------------------+
| Onde gastei o VR em dezembro               |
|  Casa . Restaurante   ######   R$ 280,00   |
|  Pessoal . Alimentacao ###     R$ 200,00   |
+--------------------------------------------+
| Com que frequencia                         |
|  12 usos em dezembro                       |
+--------------------------------------------+
```

- VR: recarga de R$ 800,00 e gastos de R$ 280,00 + R$ 200,00 = R$ 480,00, saldo R$ 320,00.
- "Registrar recarga" lança valor e data (FR15.1). "Lançar gasto" abre o registro rápido (R9) com o benefício já escolhido e pede o organizador (Q4).
- "Onde gastei" agrupa por organizador e categoria, e "Com que frequência" conta os usos do mês (FR15.3).
- Saldo negativo do benefício: "−R$ 50,00 (negativo)" com o token de destaque, sem bloquear (FR15.4).
- Nada desta tela entra no saldo, no patrimônio ou na Divisão (FR15.2).

Estados: vazio, "Cadastre seu VR ou VA para acompanhar o saldo." com [Cadastrar benefício]; só um benefício aparece sozinho; carregando, esqueleto; erro, [Tentar de novo].

### Perfil > Privacidade e Conta — US7.1, US7.2

Sem tela nova. A exportação em CSV e a exclusão de conta continuam como na primeira entrega:
- o texto da exportação passa a dizer "O arquivo não leva renda, patrimônio, saldo, caixinhas nem benefícios." (FR17.2);
- o `DeleteAccountDialog` passa a listar, no que será apagado, rendimentos, patrimônio, caixinhas, benefícios e cartões compartilhados (FR17.3).

## Rastreio das histórias

| História | Telas |
|---|---|
| US1.1 | R3 |
| US1.2 | R8 (Divisão, consentimento) |
| US1.3 | R1, R3, R4, R5, R8 (congelada) |
| US1.4 | R1 (vazio), R2, R3 |
| US1.5 | R9 |
| US2.1 | R9 |
| US2.2 | R7, R8 |
| US2.3 | R9 (edição) |
| US3.1 | R1 |
| US3.2 | R1 (valores recalculados ao abrir) |
| US3.3 | R1, R6 |
| US3.4 | R1, R7 |
| US3.5 | R8 |
| US4.1 | R10 |
| US4.2 | R7, R10, R11 |
| US4.3 | R9, R12 |
| US4.4 | R12 |
| US4.5 | R12 |
| US4.6 | R12 |
| US5.1 | R13 |
| US6.1 | R14 |
| US6.2 | R9, R14 |
| US6.3 | R2 |
| US7.1 | R8 (visibilidade), Perfil > Privacidade |
| US7.2 | Perfil > Conta |

## Assumptions & Open Questions

- [assumption] O total e a minha parte no topo do organizador deixam de fora os gastos aguardando confirmação e os recusados, como a Divisão faz (FR6.4). Uma linha abaixo do topo mostra quanto ficou de fora.
- [assumption] As boas-vindas reconhecem a primeira vez pela ausência de fontes, de patrimônio e da escolha "Fazer depois" (resposta à revisão das histórias, R-03).
- Em aberto, para o desenho funcional: uma compra do Pessoal da pessoa convidada feita no cartão do dono não entra na "parte" dela pela regra de FR13.4, que soma só os gastos Divididos e os "Só de [ela]". A fatura segue FR13.4 e mostra essa compra somada para o dono.
