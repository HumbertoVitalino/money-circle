# Wireframes (baixa fidelidade) — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md` e as respostas Q1–Q7 em `rough-mockups-questions.md`.

**Premissas de desenho:**
- Celular primeiro; no computador as mesmas telas ficam centralizadas, com no máximo cerca de 480 px de largura útil (Q4).
- O design system Orçabeto (`design-system/Orçabeto/`) é o ponto de partida ajustável, incluindo voz, cores e os componentes QuickAdd, BalanceCard, TransactionRow e Button (Q1).
- "Orçabeto" é um nome provisório (Q2).
- Acessibilidade WCAG 2.1 AA (Q5).

Os desenhos usam só caracteres ASCII, então os textos dentro das caixas aparecem sem acento. Os valores e nomes são exemplos.

## Arquitetura da informação

```
[Entrar] --> [Espaco pessoal (inicio)]
                 |
                 +-- Seletor de organizador (topo)
                 |      +-- Pessoal
                 |      +-- Casa / Viagem / ...
                 |      +-- Criar organizador
                 |
                 +-- Dentro de um organizador:
                 |      Lancamentos | Resumo | Divisao | Membros
                 |
                 +-- Registro rapido (botao + em toda tela)
                 |
                 +-- Perfil: exportar CSV, categorias,
                        recorrentes, privacidade, sair,
                        excluir conta
```

<!-- Text fallback: Depois de entrar, a pessoa cai no espaço pessoal. Um seletor no topo troca de organizador ou cria um novo. Dentro de um organizador há quatro abas: Lançamentos, Resumo, Divisão e Membros. O botão de registro rápido está em toda tela. O Perfil reúne exportação CSV, categorias, recorrentes, privacidade, sair e excluir conta. -->

- A aba **Divisão** aparece só em organizadores com 2 ou mais membros. O espaço pessoal tem só **Lançamentos** e **Resumo** (`scope-document.md`, premissa do espaço pessoal).
- Toda tela fica a no máximo 2 toques do início: seletor e aba, ou Perfil e item.

## W1. Entrar

```
+------------------------------------+
|                                    |
| Orcabeto                           |
| Seu dinheiro, em ordem.            |
| Sozinho ou junto.                  |
|                                    |
| [ Entrar com Google ]              |
|                                    |
| ---------- ou ----------           |
| Email                              |
| [______________________________]   |
| Senha                              |
| [______________________________]   |
| [ Entrar ]                         |
|                                    |
| Esqueci a senha        Criar conta |
|                                    |
+------------------------------------+
```

- **Origem:** IB-01 (`intent-backlog.md`).
- **Estados:**
  - Carregando: o botão mostra "Entrando...".
  - Erro: "Email ou senha incorretos." abaixo do campo, mantendo o que foi digitado.
  - Convite: quem chega por um convite vê "Ana convidou você para Casa" acima dos botões.
- **Acessibilidade:** h1 "Orçabeto"; regiões header e main; o foco inicial vai para "Entrar com Google".

## W2. Início: espaço pessoal

```
+------------------------------------+
| [Pessoal v]               [Perfil] |
| Novembro 2026                  < > |
|                                    |
| Saldo do mes                       |
| R$ 1.234,56                        |
| Entrou               + R$ 5.000,00 |
| Saiu                 - R$ 3.765,44 |
| ---------------------------------- |
| Ultimos lancamentos    [Ver todos] |
| Mercado                - R$ 312,40 |
|   hoje - Alimentacao               |
| Aluguel (recorrente) - R$ 2.000,00 |
|   01/11 - Moradia                  |
| Celular 3/10           - R$ 150,00 |
|   05/11 - Compras                  |
|                                    |
|                                (+) |
+------------------------------------+
```

- **Origem:** IB-02, IB-04, IB-05, IB-06 (Q3: o início é o espaço pessoal).
- **Conteúdo:** o saldo do mês é o número em destaque. Os lançamentos recorrentes e as parcelas ("3/10") aparecem identificados na lista. Entradas levam o sinal +, saídas o sinal −, nunca só a cor.
- **Estados:**
  - Vazio: "Nenhum lançamento em novembro. Toque em + para registrar o primeiro."
  - Carregando: blocos cinza no lugar do saldo e da lista.
  - Erro: "Não foi possível carregar. Tentar de novo."
  - Mês sem entradas: o saldo pode ficar negativo e aparece com "−", sem vermelho.
- **Acessibilidade:** h1 com o nome do organizador; regiões header (seletor e Perfil) e main; o botão + é o primeiro elemento depois do cabeçalho na ordem de foco, com rótulo "Registrar lançamento".

## W3. Registro rápido (abre de baixo para cima)

```
+------------------------------------+
| Novo lancamento                [X] |
|                                    |
| [ Saida ]  [ Entrada ]             |
|                                    |
| R$ 0,00                            |
| __________________________________ |
|                                    |
| Alimentacao  Transporte  Moradia   |
| Lazer  Saude  [Mais]               |
|                                    |
| Hoje - Pessoal            [editar] |
|                                    |
| [+ Mais opcoes]                    |
|   Descricao                        |
|   Repetir todo mes                 |
|   Parcelar em [ 1x v]              |
|   Dividida / Individual (*)        |
|                                    |
| [ Registrar ]                      |
| (*) so em organizador com 2+       |
+------------------------------------+
```

- **Origem:** IB-02 a IB-05, IB-10; meta de menos de 10 segundos (`intent-statement.md`).
- **Caminho mínimo:** digitar o valor (o teclado numérico abre sozinho), tocar uma categoria e tocar em Registrar. "Saída", "Hoje" e o último organizador usado já vêm preenchidos. "Mais opções" fica recolhido.
- **Divisão:** dentro de um organizador compartilhado, "Dividida" vem marcado por padrão e pode virar "Individual".
- **Parcelado:** ao escolher 10x, uma linha mostra "10 parcelas de R$ 150,00, de nov/2026 a ago/2027".
- **Estados:**
  - Valor zero: "Registrar" fica desabilitado, com a dica "Digite um valor".
  - Sucesso: a tela fecha e aparece "Gasto registrado." com a opção "Desfazer".
  - Erro de conexão: "Não foi possível salvar. Seu lançamento continua aqui." Nada é perdido.
- **Acessibilidade:** h2 "Novo lançamento"; o painel é um diálogo que prende o foco e fecha com Esc; o foco inicial vai para o campo de valor; as categorias são botões alternáveis com rótulo de texto.

## W4. Seletor de organizador

```
+------------------------------------+
| Organizadores                  [X] |
|                                    |
| (o) Pessoal            R$ 1.234,56 |
| ( ) Casa - voce e Ana   R$ -420,00 |
| ( ) Viagem - 4 pessoas   R$ 860,00 |
|                                    |
| [ + Criar organizador ]            |
|                                    |
+------------------------------------+
```

- **Origem:** IB-07 (Q6: seletor no topo).
- **Estados:**
  - Só o espaço pessoal: a lista tem 1 item e um texto "Crie um organizador para organizar o dinheiro com outras pessoas."
  - Criar: pede só o nome (ex.: "Casa").
- **Acessibilidade:** h2 "Organizadores"; uma lista de opções navegável pelas setas; Esc fecha e o foco volta para o seletor.

## W5. Organizador: aba Resumo

```
+------------------------------------+
| [Casa v]                  [Perfil] |
| Lanc. | Resumo | Divisao | Membros |
|         ======                     |
| Novembro 2026                  < > |
|                                    |
| Por categoria                      |
| Moradia                R$ 2.000,00 |
| ####################  53%          |
| Alimentacao              R$ 980,00 |
| ##########            26%          |
| Transporte               R$ 410,00 |
| ####                  11%          |
| Outras                   R$ 375,44 |
| ####                  10%          |
| ---------------------------------- |
| Por mes (ultimos 6)                |
| Jun Jul Ago Set Out Nov            |
| saidas e entradas lado a lado      |
|                                    |
|                                (+) |
+------------------------------------+
```

- **Origem:** IB-06 (`intent-statement.md`: quanto entrou, quanto saiu, por categoria e por mês).
- **Regra:** os percentuais somam 100%. Se houver arredondamento, a diferença vai para "Outras".
- **Estados:**
  - Vazio: "Sem gastos em novembro."
  - Um único mês com dados: o gráfico mostra só esse mês.
  - Gráfico: cada barra tem o valor em texto ao lado, para leitores de tela e para não depender da cor.
- **Acessibilidade:** h1 com o nome do organizador; as abas usam o padrão de abas (setas para trocar); o gráfico tem uma tabela equivalente.

## W6. Organizador: aba Divisão

```
+------------------------------------+
| [Casa v]                  [Perfil] |
| Lanc. | Resumo | Divisao | Membros |
|                  =======           |
| Novembro 2026                  < > |
|                                    |
| Sua renda do mes       R$ 6.000,00 |
|   visivel: so a proporcao [editar] |
| Renda de Ana             informada |
| ---------------------------------- |
| Despesas divididas     R$ 3.200,00 |
|                                    |
| Voce                           60% |
|   sua cota             R$ 1.920,00 |
| Ana                            40% |
|   cota dela            R$ 1.280,00 |
| ---------------------------------- |
| Despesas individuais nao entram    |
| na divisao. [Como funciona]        |
|                                    |
+------------------------------------+
```

**W6b. Mês em que falta renda de alguém**

```
+------------------------------------+
| [Casa v]                  [Perfil] |
| Lanc. | Resumo | Divisao | Membros |
|                  =======           |
| Dezembro 2026                  < > |
|                                    |
| ! Falta a renda de dezembro        |
|   de Ana. A divisao do mes         |
|   aparece quando todos             |
|   informarem.                      |
|                                    |
| [ Informar minha renda ]           |
|                                    |
+------------------------------------+
```

- **Origem:** IB-09 a IB-11 (Q7: aba "Divisão"; `scope-document.md`: renda de cada mês, despesas divididas ou individuais, cálculo só da cota).
- **Regras visíveis:**
  - As cotas somam exatamente o total das despesas divididas. Um centavo de arredondamento vai para quem tem a maior proporção.
  - O valor da renda de outro membro aparece só se ele escolheu mostrar. Caso contrário, aparece "informada".
- **Estados:**
  - Falta a renda de alguém: W6b.
  - Sem despesas divididas no mês: "Nenhuma despesa dividida em dezembro."
  - Organizador com 1 membro: a aba não aparece.
- **Acessibilidade:** h1 com o nome do organizador e h2 "Divisão de novembro"; o aviso de W6b é anunciado como alerta; os percentuais são texto, não só barras.

## W7. Informar renda do mês

```
+------------------------------------+
| Sua renda de novembro          [X] |
|                                    |
| R$ 6.000,00                        |
| __________________________________ |
|                                    |
| O que os outros membros veem?      |
| (o) So a proporcao (60% / 40%)     |
| ( ) O valor da minha renda         |
|                                    |
| Atencao: com 2 membros, quem       |
| sabe a propria renda consegue      |
| calcular a sua a partir da         |
| proporcao.                         |
|                                    |
| [ Salvar ]                         |
+------------------------------------+
```

- **Origem:** IB-09 (`intent-backlog.md`: escolha de visibilidade e aviso de dedução).
- **Comportamento:** o aviso aparece só quando o organizador tem exatamente 2 membros. O padrão é "Só a proporção".
- **Estados:**
  - Valor zero ou vazio: "Salvar" fica desabilitado.
  - Edição de um mês passado: aviso de que as cotas daquele mês vão mudar.
- **Acessibilidade:** h2 "Sua renda de novembro"; as opções são botões de rádio com legenda; o aviso fica ligado ao grupo de opções por descrição.

## W8. Organizador: aba Membros

```
+------------------------------------+
| [Casa v]                  [Perfil] |
| Lanc. | Resumo | Divisao | Membros |
|                            ======= |
| Voce e Ana organizam este          |
| espaco.                            |
|                                    |
| (V) Voce                      dono |
| (A) Ana                     membro |
| (?) joao@email.com       convidado |
|     [Reenviar] [Cancelar]          |
|                                    |
| [ Convidar alguem ]                |
| ---------------------------------- |
| [ Sair deste organizador ]         |
|                                    |
+------------------------------------+
```

- **Origem:** IB-07, IB-08.
- **Estados:**
  - Convite enviado: "Convite enviado para joao@email.com."
  - Email inválido: mensagem abaixo do campo.
  - Remover membro ou sair: confirmação que diz o que acontece, por exemplo "Ana deixa de ver este organizador. Os lançamentos dela continuam aqui."
- **Acessibilidade:** h2 "Membros"; a lista tem cada pessoa como item; as ações destrutivas pedem confirmação em diálogo.

## W9. Perfil

```
+------------------------------------+
| Perfil                         [X] |
|                                    |
| Seu nome                           |
| seu@email.com                      |
|                                    |
| Exportar meus dados (CSV)      [>] |
| Categorias                     [>] |
| Lancamentos recorrentes        [>] |
| Privacidade e dados            [>] |
| Tema claro / escuro            [>] |
| ---------------------------------- |
| [ Sair ]                           |
| [ Excluir minha conta ]            |
|                                    |
+------------------------------------+
```

- **Origem:** IB-03, IB-04, IB-12, IB-13.
- **Excluir conta:** uma confirmação explica que os dados pessoais serão apagados e o que acontece com os lançamentos que você fez em organizadores compartilhados. Para confirmar, é preciso digitar "EXCLUIR".
- **Acessibilidade:** h1 "Perfil"; uma lista de links; "Excluir minha conta" fica separado e por último na ordem de foco.

## Assumptions & Open Questions

- [assumption] Quando um membro sai ou é removido, os lançamentos que ele fez continuam no organizador, identificados pelo nome dele. Isso será confirmado nos requisitos.
- [assumption] Quando a pessoa exclui a conta, os lançamentos que ela fez em organizadores compartilhados ficam como "ex-membro", sem dados pessoais, para não alterar os totais dos outros. Isso precisa de confirmação nos requisitos, por causa da LGPD.
- [assumption] O centavo de arredondamento da divisão vai para o membro com a maior proporção.
