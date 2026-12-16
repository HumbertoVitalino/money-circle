# Requisitos: identidade visual própria do Orçabeto (direção Aconchego)

Fontes:
- a ideação aprovada: `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/approval-handoff/initiative-brief.md` e `decision-log.md` (D-01 a D-27);
- o mapa da camada visual: `aidlc/spaces/default/codekb/money-circle/` (`architecture.md`, `technology-stack.md`, `component-inventory.md`, `code-quality-assessment.md`);
- as respostas em `requirements-analysis-questions.md` (Q1 a Q8).

## Análise da intenção

- **Objetivo:** o Orçabeto deixa de parecer um app genérico feito por IA e ganha uma marca própria, que passa acolhimento, confiança e bom humor brasileiro, antes de subir para produção (intent-statement; scope-document, Restrições).
- **Tipo:** melhoria visual de um produto existente, que atinge o sistema inteiro: tokens, tipografia, marca, apresentação, todas as telas, emails e ativos. Nenhuma regra de negócio muda (scope-document, Fora do escopo). A única funcionalidade nova é o atalho de tema (decision-log D-17).
- **Complexidade:** padrão no código, porque os tokens já são centralizados. O volume é alto (todas as telas), e a parte subjetiva é grande: a qualidade da marca não se mede por teste automático.
- **Medida de sucesso do negócio**, fora do CI: pelo menos 5 das pessoas que testaram veem a nova versão em homologação, e a maioria não cita aparência genérica ou "de IA" e descreve o app com pelo menos uma das três sensações (scope-document, Critério de sucesso).

## Requisitos funcionais

### FR1. Fundação visual (tokens)

- **FR1.1** A paleta clara da direção Aconchego substitui a atual em `src/ui-kit/tokens.css`:
  - creme `#FBF5EC` como fundo;
  - tinta `#2B2320` como texto;
  - damasco `#E0733A` em preenchimentos e destaques;
  - damasco escuro `#A84A17` em texto de destaque;
  - areia `#EFE2CF` como superfície secundária.

  Os tokens semânticos (`--background`, `--foreground`, `--primary`, `--accent`, `--destructive`, `--chart-*` e os demais) passam a apontar para ela. Valores finais podem ser ajustados nos mockups refinados, respeitando o NFR1 (initiative-brief; decision-log D-23).
- **FR1.2** O tema escuro tem uma paleta própria, derivada da mesma família, com tons próprios de damasco para manter o contraste. Não é uma inversão automática do claro (decision-log D-16, D-26).
- **FR1.3** Nenhuma cor da identidade anterior permanece: grafite e coral, nem o esmeralda e dourado antigos. Nenhuma cor primária é roxa ou azul, e o azul aparece só nos olhos da gata (decision-log D-20, D-21).
- **FR1.4** Toda cor usada nas telas vem de um token. As cores fixas que existem hoje fora dos tokens passam a usar tokens ou valores tirados da mesma fonte única de cores:
  - `themeColor`;
  - os fundos `bg-black/40` dos diálogos;
  - o celular da apresentação;
  - o favicon;
  - a imagem de compartilhamento;
  - os emails.

  Fonte: `code-quality-assessment.md`, riscos da intenção 261214.
- **FR1.5** Existe uma escala nomeada de tamanhos de texto, entrelinhas, espaços e raios, como tokens do tema. Os componentes do UiKit usam a escala, e não tamanhos em pixel soltos (`architecture.md`, Improvement Opportunities).

### FR2. Tipografia

- **FR2.1** A fonte de títulos é a Shantell Sans, e a de texto e números é a Atkinson Hyperlegible. As duas são servidas pelo próprio site. Inter e Fraunces saem do projeto (initiative-brief; pesquisa Q5).
- **FR2.2** A Shantell Sans aparece:
  - na apresentação;
  - no logotipo;
  - nos títulos de cada tela do app;
  - nos momentos da marca: boas-vindas, estados vazios e páginas de erro.

  Textos, rótulos, botões, campos e **todos os valores em dinheiro** usam a Atkinson Hyperlegible (Q6).
- **FR2.3** Os valores em BRL usam algarismos de largura fixa, para que colunas de números se alinhem.

### FR3. Símbolo, logotipo e personagem

- **FR3.1** O símbolo é o rosto da gatinha branca flame point de olhos azuis, em traço solto, e o logotipo é "orçabeto" em minúsculas na Shantell Sans. Existe **um único arquivo-fonte do símbolo**, usado pelo `BrandLockup`, pelo favicon e ícone do app, pelo ícone da tela inicial do celular e pela imagem de compartilhamento. Hoje são quatro cópias (initiative-brief; `code-quality-assessment.md`).
- **FR3.2** O nome da gata não aparece escrito em lugar nenhum do produto: textos, `alt`, `aria-label`, `title`, metadados, emails ou nomes de arquivo servidos ao público. A gata aparece só como desenho, descrita de forma genérica, por exemplo "gatinha do Orçabeto" (decision-log D-24; regra do projeto em `project.md`, Forbidden).
- **FR3.3** A gata aparece:
  - no símbolo;
  - na apresentação;
  - nas boas-vindas;
  - nos estados vazios;
  - nas páginas de "não encontrado" e de erro.

  Ela **não aparece** em telas ou blocos que mostram valores em dinheiro com dados (decision-log D-14; Q4).
- **FR3.4** As ilustrações da gata (rosto, sentada e as variações dos estados vazios) são SVG próprios, no mesmo traço do símbolo, sem pacotes pagos (pesquisa Q4, Q5).

### FR4. Botão rápido de tema

- **FR4.1** O botão tem dois estados, claro e escuro. Ele mostra o tema em uso (sol ou lua), e um toque troca para o outro, sem recarregar a página (Q1; decision-log D-17).
- **FR4.2** Quando a escolha está em "Automático", o botão mostra o tema que o aparelho está usando naquele momento, e um toque grava o tema oposto como escolha explícita (Q1).
- **FR4.3** O botão aparece (Q2):
  - no topo de todas as telas do app;
  - na página de apresentação;
  - nas telas de entrar e de criar conta;
  - no Perfil, ao lado da escolha completa (Claro, Escuro, Automático), que continua existindo.
- **FR4.4** A escolha fica guardada neste aparelho pelo mesmo cookie de hoje e vale nas próximas visitas. A primeira pintura de qualquer página já sai no tema escolhido, sem piscar o outro (`architecture.md`, Interação 16).
- **FR4.5** A cor da barra do navegador (`themeColor`) segue o tema escolhido, e não só a preferência do aparelho (`architecture.md`, Improvement Opportunities).
- **FR4.6** O botão é acessível:
  - é um botão de verdade, alcançável pelo teclado;
  - tem nome acessível que diz a ação ("Usar tema escuro" ou "Usar tema claro");
  - tem área de toque de pelo menos 44 por 44 px;
  - tem foco visível.

### FR5. Página de apresentação

- **FR5.1** A página `/` é redesenhada na direção Aconchego, com a disciplina inspirada na Apple:
  - muito espaço;
  - uma cor de destaque por bloco;
  - hierarquia tipográfica forte;
  - o produto real como protagonista.

  Fonte: decision-log D-22, D-23.
- **FR5.2** A mensagem principal é ampla: organizar o dinheiro, sozinho ou junto. A divisão justa pela renda vem como destaque logo abaixo do primeiro bloco (Q3).
- **FR5.3** As capturas do produto na apresentação (`src/app/_landing/screens/`) são refeitas com a nova identidade, nos dois temas quando o bloco os mostrar (`code-quality-assessment.md`).
- **FR5.4** A apresentação tem desenho próprio para tela larga, a partir de 1024 px, e continua funcionando a partir de 360 px (Q7).
- **FR5.5** Os compromissos já publicados continuam na página:
  - "Grátis durante o lançamento";
  - os dados guardados no Brasil;
  - os links para os termos e a política de privacidade;
  - os botões de criar conta e de entrar, para as mesmas rotas de hoje.

  Fonte: intenções 261211 e 261213.
- **FR5.6** O texto do botão "Criar conta grátis" é corrigido, porque hoje falta espaço entre as palavras (`LandingPage.tsx` L109).

### FR6. Redesenho das telas do app

- **FR6.1** Todas as telas que a pessoa usa ganham a nova composição: hierarquia, cards, cabeçalhos, listas, folhas, diálogos e avisos. Isso vale para o grupo `(app)`, as telas de entrar, criar conta e recuperar senha, boas-vindas, antes de começar e as páginas legais (scope-document E5; decision-log D-09).
- **FR6.2** Cada tela usa no máximo uma cor de destaque. Os valores em dinheiro ficam na fonte de leitura, sem destaque de cor além do que já indica sentido, como entrada e saída (decision-log D-22).
- **FR6.3** No computador, o app continua como uma coluna central, com largura máxima de 480 px como hoje, e ganha a nova identidade (Q7).
- **FR6.4** O que o app faz não muda: as mesmas telas, os mesmos dados, as mesmas regras e as mesmas mensagens de erro de validação. Só a composição e o tom das mensagens da marca mudam (FR7, FR13). Os testes ponta a ponta existentes continuam passando. Seletores podem mudar, mas os fluxos não (scope-document, Fora do escopo).
- **FR6.5** Uma folha inferior comum (`Sheet`) substitui as 13 cópias da mesma estrutura de folha. Assim o visual e a animação ficam num lugar só (`architecture.md`, Improvement Opportunities).

### FR7. Boas-vindas e estados vazios

- **FR7.1** A tela de boas-vindas e cada estado vazio mostram a gata e uma frase curta no tom da marca, com a ação principal daquele lugar (decision-log D-14).
- **FR7.2** Os estados vazios existentes trocam o texto atual pelo novo tom, mantendo a mesma ação (FR13).

### FR8. Páginas de erro com a marca

- **FR8.1** Existe uma página de "não encontrado" (`not-found.tsx`) com a gata, um texto no tom da marca e um caminho de volta: para o Painel se houver sessão, senão para a apresentação (Q4).
- **FR8.2** Existe uma página de erro geral (`global-error.tsx`) com a marca, a gata e a opção de tentar de novo, nos dois temas (Q4).

### FR9. Animações

- **FR9.1** As animações são feitas só com CSS, sem biblioteca nova (Q5):
  - a gata pisca e mexe o rabo na apresentação, nas boas-vindas e nos estados vazios;
  - folhas, diálogos e avisos entram e saem com suavidade;
  - os cards "assentam" ao abrir a tela;
  - a troca de tema faz uma transição curta de cor.
- **FR9.2** Com "reduzir movimento" ativo no aparelho, nenhuma dessas animações roda, e a troca de tema é instantânea (scope-document, Restrições).

### FR10. Emails com a nova marca

- **FR10.1** O email de convite e os modelos de conta do Auth (confirmar email, trocar senha e os demais em `supabase/templates/`) usam as novas cores, o logotipo e o tom de voz (Q8).
- **FR10.2** Os emails continuam legíveis em clientes de email comuns: cores em estilo inline, sem fontes externas, com a fonte de leitura do sistema como reserva.

### FR11. Kit para fora do produto

- **FR11.1** Existem, versionados no repositório (scope-document E8):
  - um avatar quadrado para redes sociais;
  - uma capa para redes sociais;
  - a imagem de compartilhamento da página, gerada pela rota de imagem de hoje com a nova identidade.

### FR12. Guia da marca

- **FR12.1** Um guia curto da marca, em `docs/marca/`, registra:
  - o conceito e o posicionamento;
  - o tom de voz, com exemplos de fazer e não fazer;
  - a paleta e os tokens dos dois temas;
  - a tipografia e onde cada fonte entra;
  - o símbolo e as regras da gata, incluindo a de não escrever o nome dela;
  - as animações e as regras de movimento.

  Fonte: scope-document E1, E2; intent-statement Q11.
- **FR12.2** A pasta `design-system/`, que descreve a identidade antiga, é substituída pelo guia ou marcada como obsoleta, para não reintroduzir as cores antigas (`code-quality-assessment.md`).

### FR13. Tom de voz

- **FR13.1** Os textos da apresentação, das boas-vindas, dos estados vazios, das páginas de erro e dos emails seguem o tom de voz do guia: acolhedor, confiável e com bom humor, sem gíria que atrapalhe a clareza (scope-document E1).
- **FR13.2** Mensagens de erro de validação e textos legais não mudam de sentido. Só os exemplos acima são reescritos (FR6.4).

## Requisitos não funcionais

- **NFR1. Contraste:** cada par de texto e fundo dos dois temas tem contraste de pelo menos 4,5:1. Texto grande e elementos que não são texto têm pelo menos 3:1. O `tokens.test.ts` é atualizado para a nova paleta e confere todos os pares (`code-quality-assessment.md`).
- **NFR2. Acessibilidade automática:** os testes ponta a ponta com axe, hoje 44 cenários, passam sem violações nos dois temas onde já rodam nos dois. As páginas novas (não encontrado, erro) e o botão de tema entram nesses testes.
- **NFR3. Desempenho:** a apresentação mantém a nota mínima de desempenho de 0,9 no Lighthouse da entrega de homologação (`lighthouserc.landing.json`). As fontes:
  - são no máximo duas famílias, em woff2;
  - são reduzidas ao alfabeto latino;
  - não bloqueiam o texto (`font-display: swap` ou equivalente do `next/font`).
- **NFR4. Movimento reduzido:** um teste ponta a ponta com "reduzir movimento" emulado confere que as animações da FR9 não rodam.
- **NFR5. Segurança:** a política de segurança de conteúdo não ganha nenhuma origem externa. Fontes, imagens e animações vêm do próprio site, e o `security-headers.test.ts` passa sem mudar as diretivas.
- **NFR6. Qualidade:**
  - `npm run verify` passa: tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura;
  - o piso de 80% de cobertura de linhas se mantém;
  - os testes que fixavam a identidade antiga são atualizados para a nova, e não apagados: classes de cor, valores de tokens e o teclado do tema (regras do time, Testing Posture).
- **NFR7. Telas:** o app e a apresentação funcionam de 360 px a 1440 px de largura sem rolagem horizontal. Isso é conferido no Pixel 7 dos testes e numa largura de computador para a apresentação.
- **NFR8. Licenças:** fontes e ícones têm licença aberta para uso comercial, como a SIL Open Font License, e os arquivos de licença ficam no repositório junto com as fontes.
- **NFR9. Sem piscar:** ao abrir qualquer página com um tema escolhido, a primeira pintura já está nesse tema. Um teste ponta a ponta confere a classe do tema em `<html>` antes da hidratação.

## Restrições

- **Hospedagem e dados:** nada muda na hospedagem nem nos dados. Vercel `gru1` e Supabase `sa-east-1` (regras do projeto).
- **Banco:** nenhuma migração de banco é esperada. Se alguma surgir, segue a regra de RLS em toda tabela e a regra das duas entregas (regras do time).
- **Produção:** a produção espera esta frente, e nada sobe antes da aprovação em homologação (decision-log D-10).
- **Recursos de fora:** nenhum recurso pago, nenhum serviço externo e nenhuma contratação (decision-log D-07).
- **Ordem de entrega:**
  1. base da marca e botão de tema, publicados em homologação, que é a fatia fina;
  2. apresentação;
  3. telas;
  4. emails e kit.

  Fonte: decision-log D-13.

## Premissas

- A tela `/admin` é interna e só para administradores. Ela recebe os novos tokens e fontes automaticamente, sem redesenho próprio, porque não é vista por quem usa o app.
- `next/font` baixa as fontes do Google na hora do build e as serve pelo próprio site. Isso atende à política de segurança. Se o build não puder acessar a internet, as fontes entram como arquivos locais.
- Os valores exatos da paleta podem mudar um pouco nos mockups refinados para cumprir o NFR1. A família de cores e o caráter, creme, tinta e damasco, ficam.

## Fora do escopo

- Funcionalidades e regras de negócio novas, exceto o botão de tema (decision-log D-12, D-17).
- Registro da marca no INPI e domínio próprio (decision-log D-12).
- Troca do nome "Orçabeto" (decision-log D-04).
- Menu lateral ou desenho de tela larga para o app; só a apresentação ganha (Q7).
- Animação ilustrada grande com biblioteca (Q5).
- Redesenho próprio da tela `/admin` (premissa acima).

## Perguntas em aberto

- A rodada de retorno com quem testou é feita por vocês, fora do sistema, depois da publicação das telas em homologação. Combinar quando e como registrar o resultado fica para a publicação.
