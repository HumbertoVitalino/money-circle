# Requisitos: onboarding guiado

## Intenção

Fazer com que uma pessoa nova entenda o Orçabeto e consiga, sem ajuda, criar o organizador da casa, convidar a outra pessoa e saber o que falta para a conta ser dividida.

Quem testou em homologação travou nos quatro pontos do caminho (Q2 A, B, C, D):

1. criar o organizador, que hoje só se alcança por um botão escondido em Lançamentos;
2. convidar, que fica em outra tela e não é oferecido depois de criar;
3. ser convidado: a pessoa cai em "Entrar" sem ter conta e não vê uma confirmação de que entrou;
4. entender a divisão, que só aparece quando a segunda pessoa aceita e pede a renda sem explicar por quê.

As peças já existem no produto; falta o caminho que liga uma à outra. O "separador" do pedido é o organizador compartilhado (Q1 A).

Origem: o pedido inicial, o mapeamento do código (`inception/reverse-engineering/developer-scan.md`, citado abaixo como "scan") e as respostas em `requirements-analysis-questions.md`.

## Requisitos funcionais

### FR1: passos guiados para quem chega (Q3 A, Q4 A)

- **FR1.1** Depois de criar a conta e aceitar os textos legais, quem ainda não tem organizador compartilhado, nem renda, nem dispensou as boas-vindas vê os passos guiados no lugar da tela de boas-vindas de hoje. Essa condição decide só quem começa; quem já começou segue o FR1.6.
- **FR1.2** O primeiro passo pergunta "Como você vai usar?", com duas opções: "Com outra pessoa" e "Só para mim".
  - Dado "Com outra pessoa", então os passos seguintes são: criar o organizador (FR2), convidar (FR3) e informar a renda (FR1.4).
  - Dado "Só para mim", então o passo seguinte é informar a renda. Nenhuma tela fala de convite.
- **FR1.3** Cada tela trata de um assunto só, diz em que passo a pessoa está (por exemplo "Passo 2 de 4") e tem um único botão de destaque.
- **FR1.4** O passo da renda explica para que ela serve antes de pedi-la: para quem divide, "a conta é dividida na proporção do que cada um recebe", com um exemplo em números; para quem usa sozinho, "para ver quanto sobra no mês". A fonte de renda é informada ali mesmo, sem sair dos passos.
- **FR1.5** Todo passo pode ser pulado, e "Fazer depois" sai dos passos e leva ao Painel. Os passos não abrem sozinhos de novo depois disso.
- **FR1.6** Se a pessoa fecha o app no meio, ao voltar ela continua no primeiro passo que falta. O que já foi feito não é pedido de novo nem criado em dobro.
- **FR1.7** O último passo mostra o que foi feito e o que falta. Com um convite aberto, diz que a Divisão aparece quando a outra pessoa entrar.

### FR2: criar o organizador (Q1 A, Q2 A)

- **FR2.1** O passo explica o que é um organizador, em uma frase e com exemplos ("Casa", "Viagem"), antes de pedir o nome.
- **FR2.2** O campo do nome oferece "Casa" como sugestão de um toque, e aceita qualquer nome de 1 a 60 caracteres, como hoje.
- **FR2.3** Depois de criar um organizador, por qualquer caminho, o app oferece convidar alguém na mesma hora.
  - Dado o botão "Criar organizador" da lista em Lançamentos, quando a pessoa cria "Viagem", então ela vê a oferta de convite para "Viagem" e pode recusar.

### FR3: convidar por email e por link (Q5 A)

- **FR3.1** Quem convida informa o email da outra pessoa. Antes do envio, a tela diz o que vai acontecer: a pessoa recebe um email, precisa entrar com aquele mesmo email, e o convite vale por 7 dias.
- **FR3.2** Depois do envio, aparece "Compartilhar link", que abre o compartilhamento do próprio celular (WhatsApp e outros). Onde ele não existe, o botão copia o link e avisa que copiou.
- **FR3.3** O texto compartilhado diz quem convidou, para qual organizador e com qual email a pessoa deve entrar.
- **FR3.4** O convite continua valendo só para o email informado.
  - Dado um link repassado a outra pessoa, quando ela entra com outro email, então não entra no organizador nem vê nada dele.
- **FR3.5** Se o email falha, o convite continua valendo, e a tela oferece compartilhar o link.
- **FR3.6** O link só aparece na hora do envio. Para compartilhar depois, a pessoa reenvia o convite: sai um email novo com um link novo, que pode ser compartilhado, e a tela avisa que o link anterior deixa de valer.
- **FR3.7** As mudanças valem para os passos guiados e para a aba Membros. Os limites de envio de hoje continuam.

### FR4: o caminho de quem é convidado (Q2 C)

- **FR4.1** Quem abre o convite sem ter entrado vê uma tela própria, não a de "Entrar". Ela diz quem convidou, para qual organizador, o que é o Orçabeto em uma frase e que é preciso usar o mesmo email do convite. "Criar conta" e "Já tenho conta" ficam à vista.
- **FR4.2** O convite não se perde em nenhuma forma de entrar.
  - Dado um convite aberto, quando a pessoa entra com o Google pela primeira vez e aceita os textos legais, então ela entra no organizador.
  - Dado um convite aberto, quando a pessoa cria a conta por email e confirma, mesmo em outro aparelho, então ela entra no organizador.
- **FR4.3** Depois de aceitar, uma tela confirma "Você entrou em [organizador]", diz quem já está lá, o que todos veem e o que continua só dela, e leva ao próximo passo: informar a renda.
- **FR4.4** Quem chega por convite não vê a pergunta "Como você vai usar?" nem os passos de criar e convidar.
- **FR4.5** Quem entrou com outro email vê para qual email o convite foi feito, como hoje, e pode sair e entrar com a outra conta ali mesmo. O convite continua aberto durante a troca.
- **FR4.6** O email do convite diz o que é o Orçabeto, que é preciso criar a conta se ainda não tiver uma, e com qual email.
- **FR4.7** Convite vencido, cancelado ou substituído continua com a mensagem própria, pedindo um novo a quem convidou.

### FR5: cartão "Primeiros passos" no Painel (Q3 A)

- **FR5.1** O cartão lista os passos do caminho escolhido, marca os feitos e leva a cada um dos que faltam com um toque.
- **FR5.2** Para quem divide, os passos são: criar o organizador, convidar, informar a renda e liberar a renda para a Divisão. O último só aparece quando a segunda pessoa entra. Para quem chegou por convite: informar a renda e liberar a renda para a Divisão. Para quem usa sozinho: informar a renda e registrar o primeiro gasto.
- **FR5.3** O passo do convite mostra a situação: "Convite enviado para [email], vale até dd/mm" ou "[nome] entrou". Sem convite válido, ele volta a ficar por fazer.
- **FR5.4** O cartão some sozinho quando tudo está feito, e pode ser dispensado antes. Dispensado, não volta, em nenhum aparelho.
- **FR5.5** Contas que já existem e já têm renda, organizador compartilhado ou tocaram em "Fazer depois" não veem os passos guiados. Veem o cartão só se ainda faltar algum passo.
- **FR5.6** Quem escolheu "Só para mim" acha no cartão um caminho para criar um organizador com outra pessoa, se mudar de ideia.

### FR6: entender a divisão (Q2 D)

- **FR6.1** Num organizador compartilhado em que a pessoa está sozinha, Lançamentos mostra um aviso: só ela está ali, a Divisão aparece quando a outra pessoa entrar, e um botão para convidar. Com convite aberto, o aviso mostra a situação do convite.
- **FR6.2** Enquanto falta algo de alguém, a Divisão diz de quem falta e o quê, e oferece à própria pessoa o botão para resolver a parte dela.
- **FR6.3** A explicação de como a conta é dividida é a mesma em todos os lugares: uma frase e um exemplo em números.
- **FR6.4** As telas deste caminho usam só a palavra "organizador" para o lugar compartilhado. "Espaço" sai dos textos em que significa a mesma coisa.

## Requisitos não funcionais

- **NFR1** Esforço, com a conta já criada e os textos legais aceitos:
  - de "Como você vai usar?" até o convite enviado, no máximo 4 toques e 2 campos (hoje são 7 toques e 2 campos a partir do Painel);
  - do convite aceito até ver o organizador, no máximo 1 toque.
- **NFR2** Segurança e privacidade:
  - o código do convite continua guardado só como hash, e nunca aparece em log;
  - o email convidado não aparece para quem abre o link sem ter entrado;
  - todo dado novo fica protegido por Row Level Security, na região de São Paulo;
  - o aceite da política e dos termos continua antes de qualquer passo.
- **NFR3** Acessibilidade: nenhuma violação do axe nas telas novas e alteradas, alvos de toque de pelo menos 44 × 44 px, e o título de cada passo anunciado pelo leitor de tela ao trocar de passo.
- **NFR4** Testes:
  - ponta a ponta: o caminho de quem convida e o de quem é convidado, do começo ao fim;
  - o convite perdido ao entrar com o Google é reproduzido num teste antes da correção;
  - a suíte inteira continua verde, com cobertura de linhas de pelo menos 80%.
- **NFR5** A conta fixa de homologação continua chegando ao Painel ao entrar, e os limites do Lighthouse do `deliver.yml` continuam passando.
- **NFR6** Validação com pessoas, em homologação, feita por você antes de a intenção ser dada como pronta: pelo menos 3 duplas novas fazem o caminho sem ajuda, e pelo menos 2 delas chegam às duas pessoas dentro do mesmo organizador.

## Restrições

- Textos em português do Brasil, no tom da identidade "Aconchego". A gatinha pode aparecer como desenho; o nome dela nunca é escrito.
- Migração só para a frente e compatível com a publicação anterior.
- Um módulo lê o outro só pela porta, e o banco só é acessado pelo servidor.
- A entrega segue o fluxo do time: branch curta a partir de `develop`, pull request com `ci` verde e merge feito por você.

## Suposições

- **Patrimônio não é um passo.** Ele continua em Perfil > Rendimentos e no cartão do saldo. Entrou aqui por decisão minha, para manter o caminho curto.
- **A escolha de uso e a dispensa do cartão ficam guardadas na conta**, para valer em qualquer aparelho. Isso pede uma migração pequena.
- **A política de privacidade não precisa de versão nova**, porque nenhum dado novo vai para terceiros: o link sai pelo compartilhamento do próprio celular. A construção confere isso no texto em vigor; uma versão nova faria todo mundo aceitar de novo.
- **O convite perdido com o Google é um erro real.** Foi achado por leitura; o NFR4 pede a prova antes da correção.
- **O consentimento da Divisão continua existindo**, com o texto de hoje, e continua sendo dado por cada pessoa.

## Fora do escopo

- Entrar por link sem informar um email (opção B da Q5).
- Trocar o nome "organizador" no app (opção B da Q1).
- Outros modos de dividir a conta além da proporção pela renda.
- Avisos por notificação ou email quando o convite é aceito ou vence. A situação aparece no cartão e em Membros.
- Novas medidas no painel administrativo.
- Mudanças na página de apresentação.

## Perguntas em aberto

Nenhuma.
