# Mockups refinados: direção Aconchego

**Página visual para aprovação conjunta:** https://claude.ai/artifact/VRCZANWMks7CL8AKy23cSm. É um link privado, e o arquivo-fonte está em `mockups-aconchego.html`, nesta pasta.

Fontes:
- os esboços aprovados (`ideation/rough-mockups/wireframes.md`, `user-flow.md`, `direcoes-visuais.html`);
- os requisitos aprovados (`inception/requirements-analysis/requirements.md`, FR1 a FR13 e NFR1 a NFR9);
- as respostas em `refined-mockups-questions.md` (Q1 a Q6);
- o mapa das telas em `aidlc/spaces/default/codekb/money-circle/component-inventory.md` (Mapa visual das rotas).

## Decisões desta etapa

| Tema | Decisão | Origem |
|---|---|---|
| Tema escuro | Escuro neutro: fundo `#141414`, cards `#1E1E1E`, texto branco quente `#F5F2EE`, damasco claro `#F08A50` como único calor | Q1 B |
| Valores | Saídas na cor do texto; entradas em verde-sálvia com "+"; erros em vermelho-tijolo | Q2 A |
| Ícones | Conjunto próprio para tudo: navegação, ações e as 14 categorias padrão; traço de 1,75 px, pontas arredondadas | Q3 C |
| Gatinha | Calma no vazio e no erro (cochilando, rosto), brincalhona nas boas-vindas e no primeiro registro (com novelo), curiosa no "não encontrado" | Q4 C |
| Traço da gatinha | Redesenhada a partir de uma foto real, sem os laços e os brilhos da foto: rosto mais triangular, orelhas grandes com pontas caramelo, faixa caramelo da testa ao focinho, olhos azul-claros (`#A9D0E8`) com brilho, nariz rosado, rabo caramelo com anéis; nova pose "deitadinha", igual à da foto, na apresentação, na capa e na imagem de compartilhamento. A foto não entra no repositório nem no produto | pedido da pessoa em 2026-12-14 |
| Textos | Acolhedor com um sorriso, sem trocadilhos de gato | Q5 A |
| Aprovação | Link privado, fácil de abrir no celular | Q6 B |
| Damasco de preenchimento | `#DB6B31` no lugar de `#E0733A`, para chegar a 3:1 contra o fundo e a 4,5:1 com texto escuro por cima (ajuste previsto em FR1.1) | NFR1 |

## Grupos de telas e critério de pronto

Cada grupo é aprovado pelos dois sócios sobre esta página antes de ser construído (D-15). Na construção, um grupo só está pronto quando passa em todos os itens abaixo:

- usa só tokens, sem cor fixa;
- usa a escala de texto e espaço;
- passa no axe nos dois temas;
- os testes de ponta a ponta do grupo continuam verdes;
- tem o estado vazio com a gatinha, onde houver lista;
- o nome da gatinha não aparece em nenhum texto, `alt`, `aria-label` ou `title`.

| Grupo | Telas e estados | Mockup na página | Padrão aplicado |
|---|---|---|---|
| G1. Base da marca | símbolo, assinatura, favicon, ícone da tela inicial, imagem de compartilhamento, `themeColor`, botão de tema | Marca, Cores | — |
| G2. Apresentação | `/` no celular e no computador | Apresentação no celular; Apresentação no computador | — |
| G3. Conta e entrada | `/entrar`, `/criar-conta`, `/recuperar-senha`, `/nova-senha`, `/auth/recuperar`, `/convite`, `/antes-de-comecar`, `/boas-vindas`, termos e política | Entrar; Boas-vindas | formulário de Entrar; páginas legais com o título na letra à mão e texto na fonte de leitura |
| G4. Painel | `/painel` com todos os blocos (saldo, entradas, pendências, cartões, organizadores, categorias, gastos do mês, investimentos, VR/VA), carregando, erro de bloco | Painel | card de destaque em areia ou cinza; demais blocos em cards; esqueleto com o formato do conteúdo |
| G5. Lançamentos | `/inicio` (abas Lançamentos, Resumo, Divisão), `/painel/gastos`, `/pendencias`, `/membros`, `/lancamentos/[id]`, vazio, carregando, erro | Lançamentos com aviso; Estado vazio | lista agrupada por dia; abas com sublinhado damasco |
| G6. Cartões | `/cartoes`, `/cartoes/[id]/fatura`, vazio, erro | — | mesma lista e mesmo card; total da fatura em "valor grande" |
| G7. Perfil | `/perfil` e as subpáginas (rendimentos, categorias, recorrentes, privacidade), `/investimentos`, `/vr-va` | Perfil e tema | lista em card com setas; o Tema vira um seletor de três partes |
| G8. Folhas e diálogos | as 13 folhas com campos, as confirmações, o diálogo de texto legal, o aviso (toast), o aviso de cookies | Registro rápido | uma `Sheet` comum: alça, título na letra à mão, fechar, ação principal embaixo |
| G9. Erros | `not-found.tsx`, `global-error.tsx`, `error.tsx` por rota | Página não encontrada; Erro geral | — |
| G10. Emails e kit | convite, modelos do Auth, avatar, capa, imagem de compartilhamento | Email e kit | — |

`/admin` não tem grupo. Ele recebe os tokens e as fontes novos, sem redesenho (premissa dos requisitos).

## As telas

### Apresentação (celular e computador)
- **Topo:** assinatura pequena, botão de tema, "Entrar" e "Criar conta grátis". No celular ficam só a assinatura e o tema; as duas ações descem para o primeiro bloco.
- **Primeiro bloco:** título "Seu dinheiro em ordem. Sozinho ou junto.", texto de apoio, as duas ações e as duas garantias ("Grátis durante o lançamento", "Dados guardados no Brasil"). A gatinha deitadinha mexe o rabo. No computador ela fica numa mancha de areia à direita, ocupando cerca de 40% da largura.
- **Divisão justa** (FR5.2): faixa em areia com o simulador, com renda, conta e a parte de cada um, mais o rótulo "Exemplo".
- **Recursos:** três colunas com ícones próprios.
- **Perguntas frequentes e rodapé:** mantêm os textos de hoje, com os links legais.
- **Capturas do produto:** são refeitas com a nova identidade (FR5.3).
- **Correção** (FR5.6): o espaço em "Criar conta grátis".

### Entrar e criar conta
- **Topo:** botão de tema no canto direito.
- **Assinatura:** o rosto da gatinha com 72 px, o nome e a frase da marca.
- **Campos:** rótulo em cima, e o campo com foco ganha a borda de 2 px na cor do texto.
- **Botões:** "Entrar" é o preenchido em damasco; "Entrar com Google" tem contorno; "Esqueci minha senha" é texto em damasco escuro.

### Boas-vindas
A gatinha sentada brinca com um novelo, e o novelo rola. O título é "Que bom ter você aqui!", com o texto de hoje. Embaixo, "Configurar rendimentos" (preenchido) e "Fazer depois" (texto).

### Painel
- **Topo:** assinatura pequena, botão de tema e o atalho redondo do Perfil, com a inicial.
- **Mês:** fica abaixo do topo, com o nome do mês na letra à mão.
- **Card de destaque:** em areia (cinza no escuro), com "Sobra do mês" no tamanho "valor grande", entradas em sálvia com "+" e as saídas.
- **Gráficos:** os blocos de categoria usam as 5 cores de gráfico, sempre com nome e valor em texto.
- **Gatinha:** não aparece no Painel.
- **Botão (+):** é o único elemento em damasco na tela.

### Lançamentos
- **Título da tela:** "Lançamentos", na letra à mão com 28 px.
- **Seletor de organizador:** em pílula.
- **Abas:** com sublinhado damasco.
- **Lista:** agrupada por dia, com ícone próprio de categoria num quadrado de areia.
- **Aviso** (toast): fica em tom invertido, com "Desfazer" sublinhado.

### Registro rápido
- **Animação:** a folha sobe em 240 ms.
- **Topo da folha:** alça, título "Novo gasto" e fechar.
- **Valor e categorias:** o valor fica grande. As categorias são pílulas com ícone, e a escolhida fica em damasco.
- **Detalhes:** a linha "Hoje · Casa" abre data e organizador, e "Mais opções" é um link de texto.
- **Ação:** "Registrar" ocupa a largura toda.

### Estado vazio
A gatinha cochila, respirando devagar, com os "z" subindo. O título é "Nada por aqui ainda.", seguido de "Que tal registrar o primeiro gasto?" e do botão "Registrar gasto". Cada lista vazia troca só a frase e a ação; a gatinha é a mesma.

### Perfil e tema
- **Topo:** os dados da pessoa ficam num card.
- **Itens:** a lista vai num card, com setas.
- **Tema:** vira um seletor de três partes (Claro, Escuro, Automático) e acompanha o botão de sol e lua na hora (FR4.3).
- **Sair:** fica num botão de contorno.

### Página não encontrada
- **Desenho e textos:** a gatinha sentada, de cabeça inclinada, com um "?". O título é "Essa página não existe." e o texto, "Talvez ela tenha mudado de lugar. Vamos voltar para um caminho conhecido."
- **Volta:** quem tem sessão volta pelo botão "Voltar para o Painel"; o visitante volta pelo "Ir para o início", que leva à apresentação.
- **Status:** responde com 404 e não diz se a rota existe. Por isso o 404 de `/admin` para quem não é administrador fica igual ao de qualquer rota, e o e2e de `/admin` continua valendo.

### Erro geral
O rosto da gatinha, o título "Algo saiu do lugar.", o texto "Não foi culpa sua. Tente de novo em instantes." e o botão "Tentar de novo".

Esta página substitui o layout raiz, então:
- tem o próprio `<html>` e os próprios estilos;
- o tema segue `prefers-color-scheme`;
- usa a fonte do sistema como mínimo aceitável.

## Comportamento por largura

| Largura | Apresentação | App |
|---|---|---|
| 360 a 767 px | uma coluna; ações no primeiro bloco | coluna única com 18 px nas laterais |
| 768 a 1023 px | uma coluna mais larga; simulador ao lado do texto | coluna central de até 480 px |
| a partir de 1024 px | duas colunas, gatinha grande, recursos em três colunas | coluna central de até 480 px (FR6.3) |

## Aprovação conjunta

Os dois sócios aprovam esta página antes da construção (D-15). Uma mudança pedida por um deles depois da aprovação volta para esta página antes do código.
