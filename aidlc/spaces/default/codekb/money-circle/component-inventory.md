# Inventário de Componentes — money-circle

Não há componentes de aplicação (serviços, módulos, rotas, tabelas). O inventário abaixo cobre o que existe: o design system Orçabeto, o ferramental shadcn e os arquivos de apoio. Os nomes dos títulos de nível 3 são os nomes canônicos dos componentes nesta base de conhecimento.

## Design system Orçabeto (`design-system/Orçabeto/`)

### Tokens

- **Arquivos**: `tokens.json` (fonte), `tokens.css` (gerado), `api/tokens.md` (gerado)
- **Responsabilidade**: definir cor (marca + semântica shadcn + `income`/`expense`/`gold-ink`, temas claro e escuro), tipografia (Fraunces, Inter, JetBrains Mono e 9 estilos), espaçamento em base 4, raio e sombra.
- **Depende de**: nada.
- **Usado por**: todas as prévias de `components/`; a aplicação futura (via `globals.css`).

### Logos

- **Arquivos**: `assets/Logos/orcabeto-mark.svg`, `orcabeto-mark-dark.svg`, `orcabeto-mark-mono.svg`, `assets/Logos/README.md`, `api/assets/Logos.md`
- **Responsabilidade**: o símbolo "moeda com ç" em três versões (claro, escuro, uma cor) e as regras de uso (lockup com Fraunces 600, respiro mínimo, tamanho mínimo de 20px).
- **Depende de**: valores de cor da paleta de marca (escritos diretamente nos SVGs).
- **Usado por**: `Cover` (motivo da moeda), aplicação futura (cabeçalho, favicon).

### Button

- **Arquivos**: `components/Button/README.md`, `components/Button/preview.html`, `api/components/Button.md`
- **Responsabilidade**: `Button` do shadcn com as cores do Orçabeto; regra de uma ação `primary` por tela; variante própria `gold` só para o premium; `destructive` contornado com confirmação por `AlertDialog`; altura de 40px.
- **Depende de**: Tokens; primitivo `Button` do shadcn (`buttonVariants`).
- **Usado por**: ações de todas as telas ("Registrar gasto", "Convidar alguém", "Excluir").

### BalanceCard

- **Arquivos**: `components/BalanceCard/README.md`, `components/BalanceCard/preview.html`, `api/components/BalanceCard.md`
- **Responsabilidade**: cartão de topo do organizador com nome (Fraunces), avatares dos membros (até 3 e "+N"), saldo do mês em `amount-xl`, entradas e saídas, e no máximo uma meta (barra `gold-500`).
- **Depende de**: Tokens; `Card` e `Avatar` do shadcn; totais do mês já calculados pelo consumidor.
- **Usado por**: tela do organizador (planejada).

### QuickAdd

- **Arquivos**: `components/QuickAdd/README.md`, `components/QuickAdd/preview.html`, `api/components/QuickAdd.md`
- **Responsabilidade**: registro em dois toques: valor com foco automático e teclado numérico, alternância Saída/Entrada (padrão Saída), chips das 5 categorias mais usadas e "Mais", data e organizador com padrão editável, toast "Gasto registrado." com "Desfazer".
- **Depende de**: Tokens; Button; `Drawer`/`Dialog`, `Tabs` ou `ToggleGroup` e `Sonner` do shadcn; lista de categorias e histórico de uso da pessoa; último organizador usado.
- **Usado por**: botão flutuante de registro (planejado).

### TransactionRow

- **Arquivos**: `components/TransactionRow/README.md`, `components/TransactionRow/preview.html`, `api/components/TransactionRow.md`
- **Responsabilidade**: linha de lançamento com ícone lucide da categoria, descrição, metadados (quando e quem registrou, autor só em organizadores compartilhados) e valor com sinal explícito; toque abre edição em `Sheet`.
- **Depende de**: Tokens; ícones lucide; `Sheet` do shadcn.
- **Usado por**: lista de lançamentos (planejada).

### Cover

- **Arquivos**: `components/Cover/preview.html` (sem README; ausente da lista `components` do `manifest.json`)
- **Responsabilidade**: capa/banner de 960×288 com o nome "Orçabeto" em Fraunces, o slogan e blocos de cor da marca com o motivo da moeda.
- **Depende de**: Tokens.
- **Usado por**: capa do próprio design system na ferramenta que o gerou; possível uso em landing.

### Manifesto do design system

- **Arquivos**: `manifest.json`
- **Responsabilidade**: declarar nome (`Orçabeto`), namespace (`Orcabeto`), arquivos, os quatro componentes com grupo e resumo, o grupo de assets `Logos` e o armazenamento dos SVGs (ids de blob e tamanhos).
- **Depende de**: Logos, Button, BalanceCard, QuickAdd, TransactionRow.
- **Usado por**: a ferramenta de design system que gera `api/`.

### Documentação gerada da API

- **Arquivos**: `api/tokens.md`, `api/assets/Logos.md`, `api/components/BalanceCard.md`, `api/components/Button.md`, `api/components/QuickAdd.md`, `api/components/TransactionRow.md`
- **Responsabilidade**: referência gerada ("do not edit") dos tokens e componentes para quem consome o design system por agente ou ferramenta.
- **Depende de**: Manifesto do design system; Tokens; READMEs dos componentes.
- **Usado por**: agentes e ferramentas de design.

## Ferramental e apoio (raiz)

### Ferramental shadcn

- **Arquivos**: `package.json`, `package-lock.json`, `.mcp.json`
- **Responsabilidade**: instalar o CLI `shadcn` 4.23.1 (devDependency) e registrar o servidor MCP `shadcn` (`npx shadcn@latest mcp`) para assistentes de IA.
- **Depende de**: Node `>=20.18.1`; registro npm; 226 pacotes transitivos (ver `dependencies.md`).
- **Usado por**: a pessoa e seus assistentes de IA ao iniciar a aplicação e adicionar componentes shadcn/ui.

### README do projeto

- **Arquivos**: `README.md`
- **Responsabilidade**: descrever o produto (em inglês) e o experimento de desenvolvimento com AI-DLC e Claude Code.
- **Depende de**: nada.
- **Usado por**: quem visita o repositório.

### Arquivo Orçabeto.zip

- **Arquivos**: `Orçabeto.zip`
- **Responsabilidade**: cópia compactada dos 23 arquivos de `design-system/Orçabeto/` (mesmos tamanhos, datados de 2026-11-26 23:45).
- **Depende de**: nada (duplicata).
- **Usado por**: nada no repositório; provavelmente o pacote exportado da ferramenta de design.
