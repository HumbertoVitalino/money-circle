# Domain Design — Perguntas

Estas perguntas definem os blocos de software (componentes) do produto, quem é dono de cada dado e como os blocos conversam. Nada aqui escolhe framework nem topologia de publicação; isso fica para etapas seguintes.

**Entradas:** `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`, `codekb/money-circle/architecture.md`, `codekb/money-circle/component-inventory.md`, `inception/practices-discovery/team-practices.md`.

Blocos candidatos que já aparecem nos requisitos: Conta (FR1, FR9), Organizadores e membros (FR6), Categorias (FR3), Lançamentos (FR2, FR4, FR5), Visão do mês (FR7), Divisão pela renda (FR8) e a interface (FR10, design system Orçabeto).

## Q1. [Arquitetura] Onde fica a lógica de negócio

Várias regras precisam morar em algum lugar: não duplicar um registro ao tocar duas vezes (FR2.7), calcular o mês e o valor das parcelas (FR5.3, FR5.4), calcular as cotas da divisão (FR8.5), enviar e aceitar convites (FR6.2, FR6.3) e excluir a conta deixando "ex-membro" (FR9.2). Em qualquer opção, o isolamento por Row Level Security continua em toda tabela (NFR3).

A. Numa camada de servidor da aplicação, que fala com o banco usando a sessão da própria pessoa, sempre sob Row Level Security; o navegador não fala direto com as tabelas. As regras ficam em TypeScript, testáveis, e o banco é a segunda barreira.
B. O navegador fala direto com o banco (Supabase com Row Level Security), e as regras ficam em funções e gatilhos do Postgres.
C. Misto: leituras direto do navegador com Row Level Security; escritas e regras pela camada de servidor.
X. Other (please specify)

[Answer]: X. Other: devemos utilizar algo mais proximo do DDD que conseguirmos, separando tudo que for de regra

## Q2. [Arquitetura] Recorrentes e parcelados: um bloco só ou blocos próprios

Editar um recorrente "este e os próximos" (FR4.3) e editar uma compra parcelada (FR5.7) mexem nos próprios lançamentos, e os totais do mês precisam enxergar tudo junto.

A. Um único bloco "Lançamentos" é dono do lançamento, da série recorrente e da compra parcelada, porque os três mudam juntos.
B. "Lançamentos" fica só com o lançamento avulso; um bloco "Agendamentos" é dono de recorrentes e parcelados e cria lançamentos em "Lançamentos".
C. Três blocos separados: Lançamentos, Recorrentes e Parcelamentos.
X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Como um recorrente aparece em cada mês

Um recorrente deve aparecer todo mês no mesmo dia, ou no último dia em meses mais curtos (FR4.2). A forma de gerar essas ocorrências afeta os totais do mês, a divisão, a exportação em CSV e a edição de "só este mês". (As parcelas, por serem de 2 a 24, seriam todas gravadas no momento do registro.)

A. Cada ocorrência vira um lançamento gravado, criado de forma idempotente quando um mês é aberto ou consultado pela primeira vez, e ligado à sua série. Totais, divisão e CSV leem os mesmos lançamentos, e "só este mês" edita uma linha.
B. Cada ocorrência é gravada por uma tarefa agendada que roda todo dia (exige um agendador, limitado nos planos gratuitos).
C. As ocorrências não são gravadas: são calculadas a partir da série na hora de mostrar, e só as exceções ("só este mês") são gravadas.
X. Other (please specify)

[Answer]: A

## Q4. [Arquitetura] Quem cuida dos cartões

O cartão é da pessoa, não do organizador, e pode ser usado em qualquer organizador (premissa de FR5.1). Ao excluir a conta, os cartões são apagados (FR9.2).

A. O bloco "Conta", junto com os dados da pessoa; "Lançamentos" só aponta para o cartão escolhido numa compra parcelada.
B. O bloco "Lançamentos", junto com as compras parceladas.
C. Um bloco próprio "Cartões".
X. Other (please specify)

[Answer]: A

## Q5. [Arquitetura] Quem cuida das categorias

Cada organizador começa com categorias padrão, e os membros criam, renomeiam e arquivam categorias (FR3.1 a FR3.3). O registro rápido mostra as 5 mais usadas pela pessoa naquele organizador (FR3.4).

A. Um bloco próprio "Categorias", dono da categoria de cada organizador; as 5 mais usadas são calculadas a partir dos lançamentos da pessoa.
B. O bloco "Organizadores", como parte da configuração do organizador.
C. O bloco "Lançamentos", junto com os lançamentos que usam a categoria.
X. Other (please specify)

[Answer]: A

## Q6. [Arquitetura] Quem calcula o resumo do mês

O saldo, as entradas e as saídas (FR7.1), os gastos por categoria com percentuais que somam 100% (FR7.2), os últimos 6 meses (FR7.3) e o saldo de cada organizador no seletor (FR6.7). O design system espera que o BalanceCard receba os totais já calculados.

A. Um bloco de leitura próprio, "Visão do mês", sem dados próprios, que calcula os totais a partir dos lançamentos por consultas agregadas no banco; as regras de arredondamento ficam num só lugar.
B. O próprio bloco "Lançamentos".
C. A interface, somando os lançamentos que já carregou.
X. Other (please specify)

[Answer]: A

## Q7. [Arquitetura] Como o lançamento guarda quem o registrou

Cada lançamento mostra quem o registrou (FR2.5). Quando alguém sai, é removido ou exclui a conta, os lançamentos continuam no organizador como "ex-membro", sem dados pessoais, e os totais não mudam (FR6.5, FR9.2).

A. O lançamento aponta para a participação da pessoa no organizador, não para a pessoa. Ao sair, ser removida ou excluir a conta, a participação vira "ex-membro" e perde o vínculo com a pessoa; os lançamentos não precisam ser alterados.
B. O lançamento aponta para a pessoa; ao sair ou excluir a conta, os lançamentos dela são reescritos com um marcador "ex-membro".
C. O lançamento guarda uma cópia do nome de quem registrou; ao sair, esse nome é apagado de cada lançamento.
X. Other (please specify)

[Answer]: A

## Q8. [Segurança] Quem pode ler a renda e onde a divisão é calculada

Cada membro escolhe se os outros veem o valor da sua renda ou só a proporção, e o padrão é "só a proporção" (FR8.3). A divisão precisa das rendas de todos para calcular as cotas (FR8.5). Em Q1 você pediu o mais próximo possível de DDD, com toda regra separada; aqui isso esbarra na privacidade: para a regra da divisão morar no domínio em TypeScript, o servidor precisa ler as rendas escondidas.

A. A regra da divisão fica no domínio, em TypeScript. A renda fica numa tabela que só o próprio membro lê (Row Level Security); para calcular, o servidor usa um único acesso restrito que lê as rendas do organizador só para a divisão e devolve apenas proporções, "informada" ou "falta", cotas e o valor de quem escolheu mostrar. A renda escondida nunca chega ao navegador.
B. A divisão é calculada no banco por uma função que devolve só proporções, "informada" ou "falta" e as cotas; nem o servidor da aplicação nem o navegador recebem a renda escondida, mas essa regra fica fora do domínio em TypeScript.
C. Os membros podem ler a renda uns dos outros no banco, e a interface esconde o valor conforme a escolha.
X. Other (please specify)

[Answer]: A

## Q9. [Design] Como organizar os componentes de interface

O design system Orçabeto já especifica Button, BalanceCard, QuickAdd e TransactionRow. As telas novas incluem o seletor de organizador, a aba Membros, a aba Divisão e o Perfil.

A. Uma camada de interface comum com os padrões do Orçabeto (os quatro existentes e os novos, como o seletor de organizador), que não conhece regras de negócio, e as telas organizadas por área (Entrar, Registrar, Acompanhar, Organizar, Dividir, Perfil), cada área usando o bloco de domínio correspondente.
B. Um único bloco de interface com todas as telas e componentes.
C. Cada bloco de domínio tem a sua própria interface, sem uma camada comum.
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1: o mais próximo possível de DDD. Cada bloco é um contexto delimitado com domínio em TypeScript puro (sem Supabase nem framework), casos de uso e adaptadores para o banco, rodando no servidor da aplicação. O Row Level Security continua em toda tabela como controle de acesso.
- Q2: um único bloco Lançamentos é dono do lançamento, da série recorrente e da compra parcelada.
- Q3: cada ocorrência de recorrente é gravada como lançamento, sem duplicar, quando o mês é aberto pela primeira vez; as parcelas são todas gravadas no registro.
- Q4: os cartões ficam no bloco Conta, junto com os dados da pessoa.
- Q5: um bloco próprio Categorias, dono das categorias de cada organizador; as 5 mais usadas vêm dos lançamentos.
- Q6: um bloco de leitura Visão do mês, sem dados próprios, calcula saldo, categorias, 6 meses e o saldo do seletor.
- Q7: o lançamento aponta para a participação no organizador; ao sair ou excluir a conta, a participação vira "ex-membro".
- Q8: a regra da divisão fica no domínio; a renda só é lida pelo dono, e um único acesso restrito lê as rendas para calcular e devolve só proporções, cotas e o valor de quem escolheu mostrar.
- Q9: uma camada comum de interface com os padrões do Orçabeto, sem regras, e telas por área, cada uma usando o seu bloco.
- Proposto sem pergunta: a exportação CSV fica no bloco Visão do mês (só leitura); convites e o espaço pessoal criado no primeiro acesso ficam em Organizadores; a exclusão de conta é conduzida por Conta, que pede a Organizadores e Divisão para apagar ou anonimizar o que é deles; dinheiro em centavos e o mês no fuso de Brasília ficam num núcleo compartilhado usado por todos.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
