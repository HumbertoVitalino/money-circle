# Mapeamento para o design system

Fontes:
- `mockups.md` e `interaction-spec.md` (deste estágio);
- `inception/requirements-analysis/requirements.md` (FR1, FR2, FR3, FR12);
- os tokens de hoje em `src/ui-kit/tokens.css`;
- o inventário em `aidlc/spaces/default/codekb/money-circle/component-inventory.md` (UiKit).

## Cores primitivas novas

As cores antigas (`--graphite-*`, `--coral-*`, `--gold-*`, `--ink-900`, `--ivory-100`) saem do projeto (FR1.3).

| Primitiva | Claro | Escuro | Observação |
|---|---|---|---|
| `--cream-50` | `#FBF5EC` | — | fundo do claro |
| `--paper-0` | `#FFFDF8` | — | card do claro |
| `--sand-200` | `#EFE2CF` | — | superfície 2 do claro |
| `--ink-900` (redefinido) | `#2B2320` | — | tinta |
| `--ink-600` | `#6B5A50` | — | texto suave do claro |
| `--apricot-500` | `#DB6B31` | — | damasco de preenchimento |
| `--apricot-700` | `#A84A17` | — | damasco para texto |
| `--sage-700` | `#3D7050` | — | entrada no claro |
| `--brick-700` | `#B42318` | — | erro no claro |
| `--night-950` | — | `#141414` | fundo do escuro |
| `--night-900` | — | `#1E1E1E` | card do escuro |
| `--night-800` | — | `#2A2A2A` | superfície 2 do escuro |
| `--warmwhite-50` | — | `#F5F2EE` | texto do escuro |
| `--stone-400` | — | `#A9A29C` | texto suave do escuro |
| `--apricot-400` | — | `#F08A50` | damasco do escuro |
| `--apricot-300` | — | `#F5A36F` | damasco para texto no escuro |
| `--sage-300` | — | `#8FC79E` | entrada no escuro |
| `--brick-300` | — | `#F2867A` | erro no escuro |
| `--ice-300` | `#A9D0E8` | `#A9D0E8` | só nos olhos da gatinha (FR1.1, R-12; clareado a partir da foto, no lugar de `#7FB7D9`); nenhum token semântico aponta para ela |

## Tokens semânticos (os nomes ficam; os valores mudam)

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--background` | cream-50 | night-950 | fundo da página |
| `--foreground` | ink-900 | warmwhite-50 | texto |
| `--card`, `--popover` | paper-0 | night-900 | cards, folhas |
| `--card-hero` | sand-200 | night-800 | card de destaque (saldo) |
| `--muted`, `--secondary` | sand-200 | night-800 | fundos de pílula, ícone de categoria |
| `--muted-foreground` | ink-600 | stone-400 | rótulos, datas |
| `--primary` | ink-900 | warmwhite-50 | botão de contorno e foco forte |
| `--accent` (renomeado do papel `cta`) | apricot-500 | apricot-400 | botão principal, (+), categoria escolhida, aba ativa |
| `--accent-foreground` | ink-900 | night-950 | texto sobre o damasco |
| `--accent-ink` (novo, no lugar de `--gold-ink`) | apricot-700 | apricot-300 | links e ações de texto |
| `--income` | sage-700 | sage-300 | entradas, com "+" |
| `--expense` | ink-900 | warmwhite-50 | saídas: cor do texto, sem vermelho |
| `--destructive` | brick-700 | brick-300 | erro, apagar, saldo negativo |
| `--border`, `--input` | `rgba(43,35,32,.12)` | `rgba(255,255,255,.1)` | divisórias e bordas de campo; a borda que identifica um campo usa 1,5 px |
| `--ring` | ink-900 | warmwhite-50 | foco de 3 px |
| `--chart-1` a `--chart-5` | `#C8602A`, `#4F8160`, `#9C7A4E`, `#6B5A50`, `#B5645A` | `#F08A50`, `#7FB58F`, `#C9A97F`, `#A9A29C`, `#E09A8F` | gráficos, sempre com o texto ao lado |
| `--overlay` (novo; troca os 15 `bg-black/40`) | `rgba(43,35,32,.35)` | `rgba(0,0,0,.6)` | fundo atrás de folhas e diálogos |
| `--shadow-card` | `none` | `none` | sem sombras; o tom do fundo separa os planos |

`--gold`, `--gold-foreground` e a variante `gold` do `Button` saem. O papel "uma ação premium por tela" passa a ser a variante `accent`, e a regra "um destaque por tela" fica na documentação do `Button`.

## Escala nomeada (FR1.5)

| Token | Valor | Onde |
|---|---|---|
| `--text-display` | `clamp(2.75rem, 6vw, 4rem)` / 1.05, Shantell 800 | título da apresentação |
| `--text-title` | 1.75rem / 1.1, Shantell 700 | título de cada tela (no lugar de `text-[40px]` em Fraunces) |
| `--text-section` | 1.1875rem / 1.25, Shantell 700 | títulos de bloco e de folha (folha: 1.375rem) |
| `--text-amount-hero` | 2.125rem / 1.05, Atkinson 700, tabular | saldo, total da fatura |
| `--text-body` | 1rem / 1.5, Atkinson 400 | texto |
| `--text-label` | 0.8125rem / 1.3, Atkinson 700 | rótulos |
| `--text-caption` | 0.8125rem / 1.4, Atkinson 400 | metadados |
| `--space-1..12` | 4, 8, 12, 16, 24, 32, 48 px | já existem e passam a ser usados |
| `--radius-field` | 14 px | campos |
| `--radius-card` | 20 px | cards |
| `--radius-sheet` | 28 px | folhas |
| `--radius-full` | 999 px | botões, pílulas, botão de tema |
| `--motion-enter` / `--motion-exit` / `--motion-quick` | 240 / 180 / 120 ms | `interaction-spec.md` |

## Fontes (FR2)

| Família | Pesos | Uso | Como entra |
|---|---|---|---|
| Shantell Sans | 500, 700, 800 (ou variável com `wght` limitado a 500–800) | títulos, assinatura, momentos da marca | `next/font`, só alfabeto latino, `display: swap` |
| Atkinson Hyperlegible Next | 400, 700 | texto, rótulos, botões, valores | `next/font`, só alfabeto latino, `display: swap` |

O orçamento de fontes da primeira pintura é de até 120 KB em woff2, somando as duas famílias. É conferido no build pela soma dos arquivos de fonte (R-08, NFR3). Fraunces e Inter saem do `layout.tsx`.

## Componentes do UiKit

| Componente | Muda | Detalhe |
|---|---|---|
| `BrandLockup` | redesenho | rosto da gatinha (de `BrandMascot`) e "orçabeto" em minúsculas na Shantell |
| `BrandMascot` | novo | as seis poses, de um arquivo-fonte único (FR3.1); traços tirados da foto da gatinha: creme, orelhas, faixa do focinho e rabo caramelo com anéis, olhos azul-claros, nariz rosado |
| `Icon` | novo | o conjunto próprio de 28 ícones em SVG, `currentColor`, traço 1,75. Substitui o `lucide-react`, inclusive no `category-icon.tsx` (Q3 C, R-09) |
| `ThemeToggle` | novo | `interaction-spec.md` |
| `ThemeSelector` | visual | vira um seletor de três partes; lê a mesma escolha do `ThemeToggle` |
| `Sheet` | novo | folha comum; as 13 folhas passam a usá-la |
| `Button` | valores e variantes | `primary` passa a ser contorno na cor do texto; `cta` vira `accent` (damasco); saem `gold`; todos em pílula; `fab` em damasco |
| `AppShell` | escala | mesma coluna de 480 px; ganha o slot do topo com o botão de tema |
| `BottomNav` | redesenho | ícones próprios; o destino ativo ganha uma pílula de fundo e texto em negrito |
| `BalanceCard`, `PersonBalanceCard` | redesenho | `--card-hero`, valor com `--text-amount-hero`, entradas em `--income` com "+" |
| `TransactionRow` | redesenho | ícone próprio num quadrado de `--muted`, valor tabular |
| `MonthNav` | tipografia | mês na Shantell 17 px |
| `OrganizerTabs` | visual | sublinhado de 3 px em `--accent` |
| `CategoryBars`, `MonthlyBars` | cores | `--chart-*` novos; as listras de `MonthlyBars` viram barras cheias |
| `Toast` | movimento | entrada e saída de 200 ms |
| `States` (`EmptyState`, `ErrorState`, `LoadingRows`) | redesenho | gatinha no vazio, tom novo nos textos; esqueleto sem pulsar no movimento reduzido |
| `CookieNotice` | visual | cores e cantos novos |
| `TextField`, `AmountField` | visual | cantos de 14 px, borda de 1,5 px, foco de 2 px na cor do texto |
| `InvoiceSummary` | tipografia | total em `--text-amount-hero` (sai a Fraunces) |
| demais folhas e listas | via `Sheet` e tokens | sem desenho próprio |

## Ativos fora dos componentes (FR1.4, FR3.1, FR11)

| Ativo | Hoje | Novo |
|---|---|---|
| `src/app/icon.svg` | cópia da marca antiga | gerado do arquivo-fonte único, rosto sobre damasco |
| ícone da tela inicial | inexistente ou genérico | 180 e 512 px, rosto sobre damasco |
| `opengraph-image.tsx` | cores fixas antigas | 1200 × 630, creme, assinatura e gatinha deitadinha; cores do arquivo de tokens |
| `themeColor` | `#f5f4f2` e `#141416` | `#FBF5EC` e `#141414`, seguindo o tema escolhido (FR4.5) |
| emails (convite, `supabase/templates/`) | cores antigas | fundo areia, card papel, botão damasco, logotipo PNG de 2×, servido em `https://<origem>/email/logo.png` pelo próprio site; aplicados por `supabase config push` em cada ambiente, pelo fluxo de entrega (R-07) |
| avatar para redes | — | 1080 × 1080 PNG, rosto sobre damasco, em `docs/marca/kit/` |
| capa para redes | — | 1500 × 500 PNG, creme com assinatura e gatinha deitadinha, em `docs/marca/kit/` |
| `design-system/` | identidade esmeralda e dourada | substituído por `docs/marca/` (FR12.2) |

## Verificações automáticas novas (R-02)

- **Nome da gatinha:** um teste no CI varre `src/`, `public/`, `supabase/templates/` e `docs/marca/`, inclusive os nomes de arquivo, e falha se o nome aparecer. O nome é comparado sem diferenciar maiúsculas. A lista de termos proibidos fica numa variável do teste e não é escrita em nenhum texto do produto.
- **Cor fixa:**
  - uma regra de lint, ou um teste de varredura, falha quando aparecem cores fixas em `src/` fora de `tokens.css` e do arquivo de cores da marca;
  - entram na varredura `#rgb`, `#rrggbb`, `rgb(`, `bg-black/` e `bg-white/`;
  - a exceção é o SVG da gatinha, que usa o mesmo arquivo de cores.
