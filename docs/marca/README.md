# Guia da marca do Orçabeto

Este guia registra a identidade **Aconchego** do Orçabeto, construída na intenção 261214. Ele descreve o que já está no produto e não cria regra nova: quando o guia e o código divergirem, vale o código, e o guia é corrigido.

A identidade anterior saiu do projeto. A pasta `design-system/` ficou só com um aviso que aponta para cá.

## Conceito e posicionamento

O Orçabeto ajuda qualquer pessoa a pôr o dinheiro em ordem, **sozinha ou junto**: registrar um gasto em segundos, ver quanto sobra no mês e, quando a casa é a dois, dividir as contas pela renda de cada um.

- **Sensações da marca:** acolhimento, confiança e bom humor brasileiro.
- **Diferença na categoria:** os organizadores falam de controle, e os apps de casal falam de "juntos" com um visual frio. O Orçabeto junta o calor feito à mão, a personalidade brasileira e uma personagem, a gatinha.
- **Direção Aconchego:** casa, papel e traço de caneta, com a disciplina inspirada na Apple: muito espaço, hierarquia forte, **uma cor de destaque por tela** e animação discreta. O produto real é o protagonista.
- **Frase da marca:** "Seu dinheiro em ordem. Sozinho ou junto."

## Tom de voz

Acolhedor com um sorriso, confiável e claro. Falamos com "você", em frases curtas, como um amigo organizado.

| Fazer | Não fazer |
| --- | --- |
| "Nada por aqui ainda." e "Que tal registrar o primeiro gasto?" | "Nenhum registro encontrado." |
| "Que bom ter você aqui!" | "Bem-vindo ao sistema." |
| "Essa página não existe." e "Vamos voltar para um caminho conhecido." | "Erro 404: recurso não localizado." |
| "Algo saiu do lugar." e "Não foi culpa sua. Tente de novo em instantes." | "Você causou um erro inesperado." |
| "Você recebeu um convite" | "Notificação de convite pendente" |
| "Grátis durante o lançamento" | "Grátis para sempre" |
| Bom humor leve, que não atrapalha a clareza | Trocadilhos de gato e gírias que confundem |
| Valores sempre escritos com o sinal e o formato do real (`R$ 1.234,56`) | Alarme com o gasto: saída não é erro |

Regras que não mudam:

- O tom vale para a apresentação, as boas-vindas, os estados vazios, as páginas de erro e os emails.
- Mensagens de erro de validação e textos legais não mudam de sentido por causa do tom.
- Valores em BRL são formatados com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.

## Paleta e tokens

As cores moram em dois arquivos que um teste mantém iguais: `src/ui-kit/tokens.css`, para as telas, e `src/ui-kit/brand/brand-colors.ts`, para o que não lê CSS (barra do navegador, ícones, imagem de compartilhamento, desenhos e emails). As telas usam sempre os tokens semânticos, nunca a cor direto.

### Primitivas

| Primitiva | Valor | Tema | Uso |
| --- | --- | --- | --- |
| `--cream-50` | `#fbf5ec` | claro | fundo da página |
| `--paper-0` | `#fffdf8` | claro | cards e folhas |
| `--sand-200` | `#efe2cf` | claro | superfície 2, card de destaque, fundo dos emails |
| `--ink-900` | `#2b2320` | claro | texto (tinta) |
| `--ink-600` | `#6b5a50` | claro | texto suave, rótulos e datas |
| `--ink-400` | `#8c7a6c` | claro | borda dos campos |
| `--apricot-500` | `#db6b31` | claro | damasco de preenchimento: a ação principal |
| `--apricot-700` | `#a84a17` | claro | damasco para texto: links e ações de texto |
| `--sage-700` | `#3d7050` | claro | entradas, com "+" |
| `--brick-700` | `#b42318` | claro | erro, apagar, saldo negativo |
| `--night-950` | `#141414` | escuro | fundo da página |
| `--night-900` | `#1e1e1e` | escuro | cards e folhas |
| `--night-800` | `#2a2a2a` | escuro | superfície 2 e card de destaque |
| `--warmwhite-50` | `#f5f2ee` | escuro | texto |
| `--stone-400` | `#a9a29c` | escuro | texto suave |
| `--stone-600` | `#7a746e` | escuro | borda dos campos |
| `--apricot-400` | `#f08a50` | escuro | damasco de preenchimento |
| `--apricot-300` | `#f5a36f` | escuro | damasco para texto |
| `--sage-300` | `#8fc79e` | escuro | entradas |
| `--brick-300` | `#f2867a` | escuro | erro |
| `--ice-300` | `#a9d0e8` | os dois | só os olhos da gatinha; nenhum token aponta para ela |

### Tokens semânticos

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `--background` | `cream-50` | `night-950` | fundo da página |
| `--foreground` | `ink-900` | `warmwhite-50` | texto |
| `--card`, `--popover` | `paper-0` | `night-900` | cards e folhas |
| `--card-hero` | `sand-200` | `night-800` | card de destaque (saldo) |
| `--muted`, `--secondary` | `sand-200` | `night-800` | pílulas, ícone de categoria, avisos |
| `--muted-foreground` | `ink-600` | `stone-400` | rótulos e datas |
| `--primary` | `ink-900` | `warmwhite-50` | botão de contorno e foco forte |
| `--accent` | `apricot-500` | `apricot-400` | o único destaque da tela: ação principal, (+), aba ativa |
| `--accent-foreground` | `ink-900` | `night-950` | texto sobre o damasco |
| `--accent-ink` | `apricot-700` | `apricot-300` | links e ações de texto |
| `--income` | `sage-700` | `sage-300` | entradas, sempre com "+" |
| `--expense` | `ink-900` | `warmwhite-50` | saídas, na cor do texto |
| `--destructive` | `brick-700` | `brick-300` | erro, apagar, saldo negativo |
| `--input` | `ink-400` | `stone-600` | borda que identifica um campo |
| `--ring` | `ink-900` | `warmwhite-50` | foco de 3 px |
| `--chart-1` a `--chart-5` | cinco tons quentes | cinco tons claros | gráficos, sempre com nome e valor em texto |
| `--overlay` | tinta a 35% | preto a 60% | fundo atrás de folhas e diálogos |

Regras da paleta:

- **Uma cor de destaque por tela.** O damasco de preenchimento é a ação principal, nunca um fundo calmo.
- **O damasco de texto nunca fica sobre a areia**, porque ali o contraste fica abaixo de 4,5:1.
- **Sem sombras:** o tom do fundo separa os planos.
- **Contraste:** texto com pelo menos 4,5:1 e formas com pelo menos 3:1, nos dois temas (`src/ui-kit/tokens.test.ts`).
- **O azul é só dos olhos da gatinha.** Nenhuma cor primária é roxa ou azul.
- O tema escuro é uma paleta própria, e não a inversão do claro.

## Tipografia

| Família | Pesos em uso | Onde entra |
| --- | --- | --- |
| Shantell Sans (variável) | 700 nos títulos, 800 na apresentação e no logotipo | títulos de cada tela, apresentação, logotipo e momentos da marca (boas-vindas, estados vazios, erros) |
| Atkinson Hyperlegible Next (variável) | 400 no texto, 700 em rótulos e destaques | textos, rótulos, botões, campos e **todos os valores em dinheiro**, com algarismos de largura fixa |

- As duas famílias são servidas pelo próprio site, por `next/font`, só com o alfabeto latino e sem bloquear o texto. O build confere o orçamento de 120 KB de fontes (`scripts/check-font-budget.mjs`).
- Dinheiro nunca vai na letra à mão.
- A escala tem nome: `--text-display`, `--text-title`, `--text-section`, `--text-sheet`, `--text-amount-hero`, `--text-body`, `--text-label` e `--text-caption`, usados pelas classes `type-*`.
- Os emails usam a fonte de leitura de cada sistema; a Shantell aparece neles só dentro da imagem do logotipo.
- **Licenças:** as duas famílias têm a SIL Open Font License. Os arquivos ficam em `fontes/`: [OFL da Shantell Sans](fontes/OFL-Shantell-Sans.txt) e [OFL da Atkinson Hyperlegible Next](fontes/OFL-Atkinson-Hyperlegible-Next.txt). O arquivo [ShantellSans-ExtraBold.ttf](fontes/ShantellSans-ExtraBold.ttf) é usado só para desenhar imagens no servidor e nunca vai para o navegador.

## A gatinha

O símbolo é o rosto de uma gatinha branca flame point, de olhos azul-claros, em traço solto: orelhas grandes com pontas caramelo, faixa caramelo da testa ao focinho, nariz rosado e rabo caramelo com anéis. O logotipo é "orçabeto", em minúsculas, na Shantell Sans, ao lado do rosto.

**Regra do nome:** o nome da gatinha nunca é escrito, em lugar nenhum: textos, `alt`, `aria-label`, `title`, metadados, emails, documentos da marca ou nomes de arquivo. Ela aparece só como desenho. Quando precisar de uma descrição, use "a gatinha do Orçabeto". Um teste do CI (`src/ui-kit/brand/brand-rules.test.ts`) varre `src/`, `supabase/templates/` e `docs/marca/`, e também a pasta pública do site quando ela existir, inclusive os nomes de arquivo, e falha se o nome aparecer.

Onde ela aparece: no símbolo, na apresentação, nas boas-vindas, nos estados vazios e nas páginas de "não encontrado" e de erro. Ela **não aparece** em telas ou blocos que mostram valores em dinheiro com dados.

Todas as poses saem de um arquivo-fonte único, `src/ui-kit/brand/mascot-art.ts`, desenhado pelo componente `BrandMascot`. Os desenhos são decorativos (`aria-hidden`).

| Pose | Desenho | Onde | Animação |
| --- | --- | --- | --- |
| `face` | ![](kit/poses/face.svg) | símbolo, logotipo, erro geral | pisca |
| `lying` | ![](kit/poses/lying.svg) | apresentação, capa, imagem de compartilhamento | pisca e mexe o rabo |
| `sitting` | ![](kit/poses/sitting.svg) | base das poses das boas-vindas e do "não encontrado" | pisca e mexe o rabo |
| `playing` | ![](kit/poses/playing.svg) | boas-vindas e primeiro registro | pisca, mexe o rabo, o novelo rola |
| `sleeping` | ![](kit/poses/sleeping.svg) | todos os estados vazios | respira, os "z" sobem |
| `curious` | ![](kit/poses/curious.svg) | "não encontrado" | pisca, cabeça inclinada |

Os SVG de `kit/poses/` são gerados do desenho por `node scripts/brand-kit.mjs`; um teste falha se o desenho mudar sem rodar o script de novo.

## Ícones

São 28 ícones próprios, em `src/ui-kit/Icon/`: grade de 24 × 24, um traço só, de 1,75, pontas arredondadas, na cor do texto (`currentColor`). São sempre decorativos: o nome do botão, do link ou da categoria fica escrito ao lado ou no `aria-label`.

- **Navegação e ações:** `dashboard`, `transactions`, `cards`, `profile`, `plus`, `back`, `forward`, `expand`, `done`, `close`, `options`, `sun` e `moon`.
- **Categorias:** `food`, `groceries`, `transport`, `housing`, `health`, `leisure`, `education`, `bills`, `shopping`, `salary`, `freelance`, `income`, `gifts` e `other`.
- **Marca:** `paw`.

## Movimento

O movimento é só CSS, curto e discreto. Nada na interface passa de 300 ms, e só se animam `transform`, `opacity` e, na troca de tema, as cores.

| Movimento | Duração | Token |
| --- | --- | --- |
| Folha ou diálogo entra | 240 ms, desacelerando | `--motion-enter` |
| Folha ou diálogo sai | 180 ms | `--motion-exit` |
| Aviso aparece e some | 200 ms, sobe 8 px | `--motion-notice` |
| Cards assentam ao abrir a tela | 220 ms, até 5 cards, 40 ms entre eles | `--motion-settle`, `--motion-settle-step` |
| Troca de tema | 200 ms, só as cores | `--motion-theme` |
| Toque em botão | 120 ms, encolhe 3% | `--motion-quick` |
| Gatinha pisca, mexe o rabo, respira, novelo rola | em ciclo, de 2,4 s a 5 s | `src/ui-kit/BrandMascot/mascot.css` |

- **Reduzir movimento:** com a preferência do aparelho ligada, nenhuma animação roda e a troca de tema é instantânea. Testes de ponta a ponta conferem os dois casos.
- A gatinha só se mexe nos momentos da marca: apresentação, boas-vindas e estados vazios.

## Emails

O convite (`src/organizers/infrastructure/invitation-mailer.ts`) e os modelos do Auth (`supabase/templates/confirmation.html` e `supabase/templates/recovery.html`) têm o mesmo desenho:

- fundo areia, card papel e botão damasco em pílula, com texto escuro;
- só cores da paleta, em estilo inline, numa tabela simples, sem folha de estilo e sem fonte de fora;
- o logotipo é uma imagem PNG em 2× (360 × 96, mostrada com 180 × 48), servida pelo próprio site em `/email/logo.png` (`src/app/email/logo.png/route.tsx`), com fundo papel opaco para continuar legível quando o cliente de email escurece a mensagem;
- os textos no tom da marca, com o assunto de sempre.

O convite é publicado com o app. Os modelos do Auth chegam a cada ambiente por `scripts/apply-auth-config.mjs` (veja `docs/operacao/ambientes.md`, seção 2). A conferência mínima é no Gmail da web e do celular, nos temas claro e escuro do cliente.

## Kit para redes

Gerado por `node scripts/brand-kit.mjs`, do mesmo desenho e da mesma paleta:

| Peça | Tamanho | Arquivo |
| --- | --- | --- |
| Avatar: o rosto sobre o damasco | 1080 × 1080 | [kit/avatar.png](kit/avatar.png) |
| Capa: creme, assinatura, frase da marca e a gatinha deitadinha | 1500 × 500 | [kit/capa.png](kit/capa.png) |

![Avatar do Orçabeto: o rosto da gatinha sobre o damasco](kit/avatar.png)

![Capa do Orçabeto: a assinatura, a frase da marca e a gatinha deitadinha](kit/capa.png)

Outras peças da marca, geradas pelo próprio app:

- **Imagem de compartilhamento:** 1200 × 630, a mesma composição da capa, em `src/app/opengraph-image.tsx`.
- **Ícones do app:** `src/app/icon.svg` (gerado por `node scripts/brand-icon.mjs`), `src/app/icon1.tsx` e `src/app/apple-icon.tsx`, com o rosto sobre o damasco.
