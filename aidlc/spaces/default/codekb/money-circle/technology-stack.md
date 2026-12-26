# Pilha de tecnologia

Versões conforme as faixas declaradas em `package.json` (o `package-lock.json` fixa as resolvidas). Conferidas de novo em 2026-12-09 no commit `5a798c4` (intenção 261209-usability-quick-wins) e em 2026-12-11 no commit `faf3f4f` (intenção 261211-sales-landing-page): nenhuma dependência mudou desde a base anterior. Em 2026-12-14 (intenção 261214-brand-identity, commit `7a7a559`) o `package.json` não foi reaberto por inteiro; a varredura leu a fundo só a camada visual (`src/ui-kit/`, `src/app/`, `design-system/`), descrita nas seções "Tokens e temas", "Tipografia", "Marca e ativos", "Movimento e animações" e "Metadados e ativos públicos" abaixo. Em 2026-12-16 (intenção 261215-keyboard-and-date, commit `db1bd1d` com a árvore de trabalho) foram relidas só as linhas de versão de `next`, `react`, `radix-ui`, `tailwindcss`, `@playwright/test` e `vitest`, iguais às da tabela; o que mudou na camada visual está na nota de 2026-12-16 e em "Teclado virtual e viewport" abaixo. Em 2026-12-20 (intenção 261220-guided-onboarding, commit `5bd57e3`) foram relidas no `package.json` só as faixas de `next` (`^16.4.6`), `react` (`^19.3.1`), `@supabase/supabase-js` (`^2.119.2`), `@supabase/ssr` (`^0.12.7`), `drizzle-orm` (`^0.45.4`), `nodemailer` (`^10.6.1`), `radix-ui` (`^1.8.1`) e `zod` (`^4.6.7`). Não há biblioteca de tour, passos guiados ou mensagens (WhatsApp, SMS): o único canal de saída é o email por SMTP.

## Linguagens e runtime

| Item | Versão | Observação |
| --- | --- | --- |
| TypeScript | ^6.0.3 | `strict`, `noUncheckedIndexedAccess`, `isolatedModules`, alvo ES2022, alias `@/*` → `src/*` |
| Node.js | >= 24 (`engines`) | CI e entrega fixam Node 24; os scripts TS de operação rodam com `--experimental-transform-types` |
| SQL (PostgreSQL) | 17 (`supabase/config.jsonc`) | plpgsql nas funções restritas, gatilhos e tarefas |
| Bash | — | `scripts/backup.sh` |
| CSS | Tailwind CSS 4 | `src/app/globals.css`, `src/ui-kit/tokens.css`; sem `tailwind.config`: a configuração é feita no próprio CSS (`@import`, `@custom-variant`, `@theme inline`, `@utility`) |

## Frameworks e bibliotecas de produção

| Biblioteca | Versão | Uso |
| --- | --- | --- |
| next | ^16.4.6 | App Router, Server Components, Server Actions, `proxy` (antigo `middleware`), cabeçalhos de segurança em `next.config.ts`; `next/dynamic` para carregar o `QuickAdd` depois da primeira pintura; `next/font/google` para as fontes; desde a intenção 261211 (lido em 2026-12-14), `next/og` (`ImageResponse`) para a imagem de compartilhamento e `next/image` para as capturas da apresentação |
| react, react-dom | ^19.3.1 | interface |
| drizzle-orm | ^0.45.4 | schema tipado do schema `app`, consultas, transações (`drizzle-orm/postgres-js`, `authUsers` de `drizzle-orm/supabase`) |
| postgres (postgres.js) | ^4.1.1 | pool de 1 conexão por instância, `prepare: false`, `max_pipeline: 1`, pooler em modo transação |
| @supabase/ssr | ^0.12.7 | cliente de Auth no servidor com cookies |
| @supabase/supabase-js | ^2.119.2 | Auth (`getClaims`, sessão, OTP, `signUp`, `signInWithPassword`, `resend`, `resetPasswordForEmail`) |
| zod | ^4.6.7 | validação na fronteira das ações e da resposta de `app.month_split` |
| nodemailer | ^10.6.1 | envio de convites por SMTP |
| tailwindcss, @tailwindcss/postcss | ^4.3.5 | estilos |
| tw-animate-css | ^1.4.0 | animações; em 2026-12-14, só `animate-in`, `duration-700` e `slide-in-from-bottom-3` na abertura da apresentação, sempre com `motion-safe:` |
| radix-ui | ^1.8.1 | diálogos e primitivas acessíveis (`Dialog`, `AlertDialog`, `Collapsible`, `RadioGroup`) |
| lucide-react | ^1.83.0 | ícones |
| class-variance-authority | ^0.7.1 | variantes de componentes |
| cn | ^0.5.2 | junção de classes (reexportado em `src/lib/utils.ts`) |

## Ferramentas de desenvolvimento e teste

| Ferramenta | Versão | Uso |
| --- | --- | --- |
| drizzle-kit | ^0.31.11 | `npm run db:generate` gera as migrações de tabela em `supabase/migrations` |
| supabase (CLI) | ^3.4.0 | stack local em Docker, `db push` na entrega |
| vitest, @vitest/coverage-v8 | ^5.1.2 | projetos `unit` e `integration`, cobertura v8 com piso de 80% de linhas |
| @testing-library/react | ^16.3.3 | testes de componentes (com `@testing-library/dom` ^10.4.2, `user-event` ^14.6.13, `jest-dom` ^8.0.0) |
| jsdom | ^31.0.1 | ambiente dos `.test.tsx` |
| @playwright/test | ^1.65.1 | ponta a ponta em Chromium emulando Pixel 7, `pt-BR`, `America/Sao_Paulo`; `npm run shots:landing` (`playwright.screenshots.config.ts`) tira as capturas da apresentação |
| @axe-core/playwright | ^4.14.1 | acessibilidade (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, por `expectNoViolations` em `e2e/support/month-income.ts`) |
| eslint | ^9.39.5 | flat config com `eslint-config-next` ^16.4.6 e `typescript-eslint` ^8.74.0 |
| prettier | ^3.10.1 | aspas duplas, vírgula final, largura 100, LF |
| shadcn | ^4.23.1 | CLI de componentes (estilo `radix-nova`, base `neutral`, ícones lucide, `components.json`) e o CSS `shadcn/tailwind.css` importado por `globals.css` |
| @types/node, @types/react, @types/react-dom, @types/nodemailer | ^26.6.11, ^19.3.3, ^19.3.0, ^8.0.2 | tipos |
| Lighthouse CI (`npx` no `deliver.yml`) | — | `/painel` e a fatura só em desempenho (LCP até 3 s); `/` como visitante com desempenho, acessibilidade, boas práticas e SEO, nota mínima 0,9 cada (`lighthouserc.landing.json`) |

## Nota de 2026-12-16: a camada visual depois da U3 da intenção 261214

Lido em `src/app/layout.tsx`, `src/app/globals.css` e nas linhas de `src/ui-kit/tokens.css` que as folhas usam. As seções "Tokens e temas", "Tipografia" e "Movimento e animações" abaixo descrevem 2026-12-14 e valem, onde esta nota não diz outra coisa:

| Item | Estado em 2026-12-16 |
| --- | --- |
| Fontes | `next/font/google` com Shantell Sans (`--font-shantell`, títulos, "à mão") e Atkinson Hyperlegible Next (`--font-atkinson`, leitura, campos e todo valor em dinheiro), `latin`, `display: swap`; `scripts/check-font-budget.mjs` limita a soma dos arquivos pré-carregados a 120 KB (comentário de `layout.tsx` L15 a L18). `--font-sans` é a Atkinson e `--font-display` a Shantell (`globals.css` L23 a L25). Fraunces e Inter saíram |
| Escala de texto | nomeada, por utilidades `type-display`, `type-title`, `type-section`, `type-sheet`, `type-amount-hero`, `type-body`, `type-label` e `type-caption` (`globals.css` L76 a L124), que juntam família, tamanho, entrelinha e peso; chamam-se `type-*` porque o `cn` leria um `text-title` como cor |
| Raios | `--radius-field` 14 px (campos), `--radius-card` 20 px, `--radius-sheet` 28 px (`tokens.css` L108 a L110, `globals.css` L60 a L63) |
| Movimento | `--motion-enter` 240 ms, `--motion-exit` 180 ms (`tokens.css` L115 e L116), `--motion-quick`, `--motion-notice`, `--motion-settle`; classes `motion-sheet` (a folha sobe de `translateY(100%)` e desce), `motion-overlay`, `motion-notice`, `motion-settle`, `motion-press` (`globals.css` L176 a L273); com `prefers-reduced-motion: reduce`, nenhuma animação nem transição (`globals.css` L275 a L283) |
| Camadas | `--layer-bar` 30, `--layer-cookie-notice` 31, `--layer-fab` 32, `--layer-toast` 45, `--layer-sheet` 50 (`tokens.css` L129 a L133); o `Sheet` soma deslocamentos a `--layer-sheet` por nível de empilhamento |
| Novos tokens de cor usados pelas folhas | `--overlay` (`bg-overlay`, a sobreposição do `Sheet`, que as 13 folhas com campos usam; os outros diálogos não foram conferidos) e `--accent-ink` (`text-accent-ink`, "Mais opções" do registro rápido); valores não relidos |
| Mascote | `globals.css` importa `../ui-kit/BrandMascot/mascot.css` (não aberto) |
| Barra do navegador | `generateViewport()` (`layout.tsx` L46 a L60) lê o cookie de tema: em "Automático", `themeColor` por `prefers-color-scheme` com `THEME_BAR_COLORS`; em "Claro" ou "Escuro", uma cor só. A linha "Tema do aparelho" da tabela de tokens abaixo descreve 2026-12-14 |

## Teclado virtual e viewport (verificado em 2026-12-16, intenção 261215-keyboard-and-date)

Nota de 2026-12-20 (commit `d290546`): a tabela abaixo é anterior à correção. Hoje existe `--keyboard-inset` (a altura da página coberta pelo teclado, calculada com `visualViewport.offsetTop`), o evento `scroll` da `visualViewport` é ouvido, e `sheet-fit` é `bottom: var(--keyboard-inset, 0px)` com `max-height: var(--app-vh, 100dvh)`, sem rolagem própria (`globals.css` L134 a L138).

| Peça | Onde | O que faz |
| --- | --- | --- |
| `interactiveWidget: "resizes-content"` | `src/app/layout.tsx` L46 a L60 (`generateViewport`) | pede ao navegador que o teclado encolha a viewport de layout; o Chrome do Android respeita, o Safari do iOS ignora e deixa o teclado cobrir a página (comportamento dos navegadores, a confirmar no aparelho) |
| `--app-vh` | escrito por `src/ui-kit/ViewportFit/ViewportFit.tsx` L42 a L45 a partir de `window.visualViewport.height` | altura da área visível; não há variável para o deslocamento da área visível (`visualViewport.offsetTop`) nem para a altura do teclado |
| `sheet-fit` | `src/app/globals.css` L129 a L133 | `max-height: var(--app-vh, 100dvh)`, `overflow-y: auto`, `overscroll-behavior: contain` |
| `dvh` | `sheet-fit` (reserva), `AppShell` (`min-h-dvh`), `LegalDocumentDialog`, `OrganizerSwitcher` | `100dvh` não desconta o teclado em nenhum navegador |
| `env(safe-area-inset-bottom)` | rodapé do `Sheet` (`pb-[calc(1.5rem+env(safe-area-inset-bottom))]`), `BottomNav` | espaço da barra do sistema; não é o teclado |
| Não usado | — | `env(keyboard-inset-*)`, a API `VirtualKeyboard` (`navigator.virtualKeyboard.overlaysContent`) e o evento `scroll` da `visualViewport`; nenhum `position: sticky` dentro das folhas |

O fluxo e a hipótese estão em `architecture.md`, Interação 18; as decisões a pesar, em `code-quality-assessment.md` (Riscos para a intenção 261215-keyboard-and-date).

## Tokens e temas (verificado em 2026-12-14)

A identidade visual é a paleta "Grafite e coral" (intenção 261209-homologation-quick-wins), lida a fundo de novo em `src/ui-kit/tokens.css`, `src/app/globals.css` e `src/app/layout.tsx` no commit `7a7a559`; os valores são os mesmos de 2026-12-11. Os nomes semânticos são os do shadcn mais os do produto: `--primary` é o grafite; `--gold` e `--gold-ink` são o coral de destaque; as cores cruas da marca mantêm os nomes `gold-*`, `ivory-*` e `ink-*` que a marca e a variante `gold` do botão já liam, mas guardam coral e grafite (`tokens.css` L26 a L30). A versão de 2026-12-09 desta seção descrevia a paleta verde do protótipo `design-system/Orçabeto/`, que saiu do código.

| Camada | Onde | O que tem |
| --- | --- | --- |
| Cores cruas | `src/ui-kit/tokens.css`, `:root` (L16 a L30) | `--graphite-950` `#141416`, `--graphite-900` `#1c1c1e`, `--graphite-800` `#26262a`, `--graphite-700` `#2c2c31`; `--coral-700` `#a63e22`, `--coral-600` `#c2492a`, `--coral-400` `#ff8a65`, `--coral-200` `#ffb59d`, `--coral-100` `#fbe7e0`; da marca, iguais nos dois temas: `--gold-500` (= `--coral-400`), `--gold-300` (= `--coral-200`), `--ivory-100` `#f5f4f2`, `--ink-900` (= `--graphite-800`) |
| Tokens semânticos, claro | `src/ui-kit/tokens.css`, `:root` (L32 a L77) | `--background` `#f5f4f2`, `--foreground` `#1c1c1e`, `--card` `#ffffff`, `--card-foreground` (= foreground), `--card-hero` (= card), `--popover` `#ffffff`, `--primary` `#26262a`, `--primary-foreground` `#f5f4f2`, `--secondary` e `--muted` `#ebe9e5`, `--muted-foreground` `#5f5e5b`, `--accent` `#fbe7e0`, `--accent-foreground` `#a63e22`, `--destructive` `#b3261e`, `--border` `#e2dfda`, `--input` `#8a8782`, `--ring` (= `--primary`), `--gold` `#c2492a`, `--gold-foreground` `#ffffff`, `--gold-ink` `#a63e22`, `--income` `#2f5d8a`, `--expense` `#1c1c1e`, `--chart-1` `#3a3a40`, `--chart-2` `#c2492a`, `--chart-3` `#3e6f9e`, `--chart-4` `#a8742a`, `--chart-5` `#8a8782`, `--shadow-card` (duas sombras grafite a 6%); `--radius` 0,625rem; `--space-1` a `--space-12` (4 a 48 px) e `--radius-sm-ds`, `--radius-md-ds`, `--radius-lg-ds`, `--radius-full-ds` (6, 10, 16 e 999 px), que nenhum arquivo usa; `color-scheme: light` |
| Tokens semânticos, escuro | `src/ui-kit/tokens.css`, duas vezes: `@media (prefers-color-scheme: dark) { :root:not(.light) }` (L80 a L111) e `:root.dark` (L113 a L143) | `--background` `#141416`, `--foreground` `#f2f1ee`, `--card` e `--popover` `#1d1d20`, `--card-hero` `#2c2c31`, `--primary` `#f2f1ee`, `--primary-foreground` `#141416`, `--secondary` e `--muted` `#2c2c31`, `--muted-foreground` `#a5a39f`, `--accent` `#3a221b`, `--accent-foreground` `#ffb59d`, `--destructive` `#f2867d`, `--border` `#2e2e33`, `--input` `#77746f`, `--gold` `#ff8a65`, `--gold-foreground` `#1c1c1e`, `--gold-ink` `#ff9e80`, `--income` `#8db6de`, `--expense` `#f2f1ee`, `--chart-1` a `--chart-5` (`#d9d7d2`, `#ff8a65`, `#8db6de`, `#e0b25c`, `#8f8c87`), `--shadow-card` só uma sombra preta a 50%; `color-scheme: dark`; os dois blocos precisam ficar iguais (`tokens.test.ts` confere) |
| Ponte com o Tailwind | `src/app/globals.css` | `@import` de `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css` e `../ui-kit/tokens.css`; `@custom-variant dark` (classe `.dark` ou preferência do aparelho sem `.light`); `@theme inline` (L19 a L60) com `--color-*` de cada token (inclusive `card-hero`, `income`, `expense`, `gold`, `gold-foreground`, `gold-ink`, `chart-1..5`), fontes (`--font-sans` Inter, `--font-display` Fraunces, `--font-heading` = display, sem uso), raios `sm` 6 px, `md` 10 px, `lg` 16 px, `xl` `calc(var(--radius) * 1.4)` e `--shadow-card`; a utilidade `sheet-fit` (altura até `--app-vh`); `--bottom-nav-offset` = `--nav-bar-height` (4rem mais a área segura quando a página tem `[data-testid="bottom-nav"]`) mais `--cookie-notice-offset` (altura do aviso de cookies); na camada `base`, borda `border-border`, contorno `outline-ring/50`, `body` com `bg-background text-foreground` e foco visível de 2 px com `--ring`; animações e transições quase zeradas com `prefers-reduced-motion: reduce` |
| Tema do aparelho | `src/app/layout.tsx`, `src/account/domain/theme.ts` | cookie `theme` (`automatic`, padrão, `light`, `dark`; HTTP-only, um ano) vira a classe de `<html>` (`.light`, `.dark` ou nenhuma); `viewport.themeColor` com `#f5f4f2` (claro) e `#141416` (escuro) fixos, escolhidos só por `prefers-color-scheme`, não pelo cookie. O fluxo da troca está em `architecture.md`, Interação 16 |
| Fontes | `src/app/layout.tsx` | ver "Tipografia" abaixo |

Uso nos componentes (contagem de 2026-12-14 nas classes de `src/ui-kit/` e `src/app/`, sem testes): quase tudo usa as classes semânticas (`text-muted-foreground` 182 vezes, `bg-card` 83, `border-border` 50, `text-destructive` 43, `text-foreground` 43, `bg-accent` 36, `shadow-card` 34, `text-primary` 27, `bg-muted` 21, `border-input` 18, `text-accent-foreground` 14, `bg-primary` 7, `bg-background` 6, `border-primary` 5) e `var(--chart-N)` nas barras (`chartColor` em `CategoryBars.tsx`, listras de `--chart-5` em `MonthlyBars.tsx`). Usos dos tokens do produto: `text-gold-ink` em `PersonBalanceCard.tsx` (saldo negativo), `painel/blocks.tsx`, `investimentos/SavingsDialogs.tsx` e `vr-va/BenefitsScreen.tsx`; `text-gold` no título da apresentação; `bg-gold` na barra do simulador da apresentação e na variante `cta` do `Button`; `bg-card-hero` no `BalanceCard` e no `PersonBalanceCard`; `text-expense` no `TransactionRow` e no `MonthlyBars`. `--income` não é usado por nenhum componente desde que os organizadores ficaram só com gastos.

Exceções que leem cores sem passar pelos tokens semânticos (2026-12-14):

| Onde | O que lê |
| --- | --- |
| `src/ui-kit/AppShell/AppShell.tsx` (`BrandLockup`) | `var(--ink-900)`, `var(--gold-500)`, `var(--ivory-100)`, iguais nos dois temas |
| `src/ui-kit/Button/Button.tsx` (variante `gold`) | `border-(--gold-500) bg-(--ink-900) text-(--gold-300)` |
| `src/app/_landing/LandingPage.tsx` L57 e L64 (`Phone`) | `bg-(--graphite-950)`, sombra `rgba(20,20,22,0.6)`, `ring-black/5` e `dark:ring-white/15` |
| `src/app/icon.svg` | `#26262a`, `#ff8a65`, `#f5f4f2` fixos |
| `src/app/opengraph-image.tsx` | `GRAPHITE` `#26262a`, `CORAL` `#ff8a65`, `IVORY` `#f5f4f2` e o disco `#1c1c1e` fixos (o `ImageResponse` não lê CSS) |
| `src/app/layout.tsx` (`viewport.themeColor`) | `#f5f4f2` e `#141416` |
| 15 sobreposições de diálogo (`QuickAdd`, `CardDialog`, `CardShareDialog`, `ConfirmDialog`, `IncomeSourceForm`, `LegalDocumentDialog`, `MonthIncomeDialog`, `OneOffIncomeForm`, `OrganizerSwitcher`, `StartingWealthForm`, `SavingsDialogs`, `EditScreen`, `InviteDialog`, `CategoryDialog`, `BenefitsDialogs`) | `bg-black/40` |
| Fora das pastas varridas (só as cores conferidas em 2026-12-14) | `src/organizers/infrastructure/invitation-mailer.ts` e `supabase/templates/confirmation.html`, `recovery.html`: `#f5f4f2`, `#1c1c1e`, `#5f5e5b`, `#c2492a`, `#ffffff`, títulos em Georgia e corpo em Inter, Segoe UI ou Arial. A nota de 2026-12-09 que dizia que esses três arquivos tinham verde fixo está superada: `tokens.test.ts` confere que nenhum dos verdes antigos sobra em `src/` nem nos dois modelos do Auth |

Nas telas lidas a fundo em 2026-12-09, os valores usam `formatBRL` e `formatSignedBRL` do SharedKernel (sinal de menos U+2212 para o que conta, sem sinal para o que não conta), e o botão principal do registro e o (+) usam a variante `cta` do `Button`.

## Tipografia (verificado em 2026-12-14)

| Item | Estado hoje |
| --- | --- |
| Famílias | `next/font/google` em `src/app/layout.tsx`: Fraunces (pesos 500 e 600, `--font-fraunces`) e Inter (variável, `--font-inter`), subconjunto `latin`, `display: swap`, baixadas no build e servidas pela aplicação (NFR7.3), o que a CSP `font-src 'self'` exige; as duas variáveis vão na classe de `<html>` |
| Papéis | `--font-sans` (Inter, depois `system-ui`, `-apple-system`, "Segoe UI") é a fonte de `html` e de toda a interface; `--font-display` (Fraunces, depois Georgia e "Times New Roman") vale pela classe `font-display`, usada em 22 arquivos: o nome "Orçabeto" do `BrandLockup`, os títulos de tela, o mês do `MonthNav`, o total do `InvoiceSummary`, o `OrganizerSwitcher`, o `LegalText` e toda a apresentação; `--font-heading` existe e nada usa |
| Escala | não há escala nomeada: cada componente escreve o tamanho e a entrelinha em pixels arbitrários. Os mais repetidos: `text-[15px] leading-[22px]` (21 vezes, texto corrente), `font-display text-[40px] leading-[46px] font-semibold tracking-tight` (13 vezes, título de tela do grupo `(app)`), `text-[13px] leading-[18px]` (12 vezes, rótulos), `font-display text-[32px] …` (5 variações), `text-[28px] leading-[34px]` (nome do `BrandLockup`), `text-[24px] leading-[32px]` (valor do `BalanceCard`), `text-[44px] leading-[48px]` (saldo do `PersonBalanceCard`). A apresentação usa `clamp()` próprios para títulos de 2,25 a 5,25 rem |
| Algarismos | `tabular-nums` nos valores (listas, cartões de saldo, simulador, painel administrativo) |
| Regras do protótipo | o `design-system/Orçabeto/README.md` pede Fraunces nunca abaixo de 24 px nem em botões; o código segue isso em geral, mas a apresentação usa Fraunces de `text-xl` (20 px) nas perguntas e no título "Ainda com dúvidas?" |

## Marca e ativos (verificado em 2026-12-14)

| Item | Estado hoje |
| --- | --- |
| Símbolo | uma moeda com um "ç": disco, aro fino, um "c" e a cedilha, em `viewBox 0 0 64 64`. O mesmo desenho existe em quatro cópias: `BrandLockup` (`src/ui-kit/AppShell/AppShell.tsx` L20 a L38, cores pelos tokens crus), `src/app/icon.svg` (favicon, cores fixas), `src/app/opengraph-image.tsx` L30 a L48 (disco `#1c1c1e`, cores fixas) e os três SVG do protótipo (`design-system/Orçabeto/assets/Logos/orcabeto-mark.svg`, `-dark.svg`, `-mono.svg`, ainda esmeralda e dourado: disco `#0F5A47`, aro e cedilha `#C9A24B`, letra `#F8F5EE`), que não são servidos |
| Assinatura (`BrandLockup`) | símbolo `size-10` com `aria-hidden` e o nome "Orçabeto" em texto, `font-display text-[28px] leading-[34px] font-semibold tracking-tight`; usada no Painel, no layout `(auth)`, em "Antes de começar", na recuperação de senha, nas boas-vindas, no convite, nas páginas legais, em "Criar nova senha" e duas vezes na apresentação (cabeçalho e rodapé, com o tamanho trocado por seletores `[&_span]` e `[&_svg]`) |
| Frase da marca | "Seu dinheiro, em ordem. Sozinho ou junto." no layout `(auth)`, na `description` do layout raiz e no `README` do protótipo |
| Ilustrações | nenhuma no código; a apresentação mostra quatro capturas reais (`src/app/_landing/screens/painel.png`, `registro-rapido.png`, `divisao.png`, `fatura.png`, 1082 x 2202 px cada), importadas por `screens.ts` e servidas por `next/image` dentro de um celular desenhado em CSS (`Phone`); são tiradas por `npm run shots:landing` (`e2e/screenshots/landing-screens.spec.ts`) com um casal fictício e mostram a identidade atual |
| Ícones | só lucide-react (traço), por exemplo `LayoutDashboard`, `ReceiptText`, `CreditCard` e `User` no `BottomNav`, e os ícones de categoria de `TransactionRow/category-icon.tsx` (traço 1,75, `aria-hidden`, nunca emoji) |
| Mascote | não há mascote no código; a regra do projeto (aprendida em 2026-12-14) proíbe escrever o nome da gata mascote em textos do produto, que aparece só como desenho |

Nota de 2026-12-16: `design-system/` agora só tem o `README.md` ("design-system (obsoleto)"), que manda ler `docs/marca/` e lembra que o conteúdo antigo está no histórico do Git; as linhas desta seção que citam `design-system/Orçabeto/` descrevem 2026-12-14. A frase da marca no `generateMetadata` do layout raiz é agora "Seu dinheiro em ordem. Sozinho ou junto." (sem a vírgula). Há uma pasta `src/ui-kit/BrandMascot/` (não aberta).

## Movimento e animações (verificado em 2026-12-14)

| Onde | O que se move |
| --- | --- |
| Apresentação, abertura (`LandingPage.tsx` L125) | `motion-safe:animate-in motion-safe:duration-700 motion-safe:slide-in-from-bottom-3` (tw-animate-css): o texto sobe ao carregar |
| Apresentação, cabeçalho (`LandingHeader.tsx`) | `transition-colors duration-300` ao ganhar fundo e linha depois de rolar 8 px |
| Apresentação, perguntas | o traço vertical do "+" encolhe com `transition-transform duration-300` quando o `<details>` abre |
| Simulador da apresentação | `transition-[box-shadow]` no foco dos campos |
| Seções que abrem (`Collapsible`) | a seta gira 180° com `motion-safe:transition-transform` em `IncomeSourceList`, `CardsScreen`, `SavingsScreen`, `CategoriesScreen` e `BenefitsScreen` |
| Carregamento | blocos `animate-pulse` com `motion-reduce:animate-none` em `States` (`LoadingRows`), `PersonBalanceCard`, nos `loading.tsx` e nas páginas com `Suspense` |
| Botões | `transition-colors` em todas as variantes do `Button`; `BlockErrorBoundary` também |
| Folhas, diálogos, toast, aviso de cookies, troca de tema, troca de tela | nenhuma animação: aparecem e somem de uma vez (nenhum `data-[state=open]:animate-*` nas folhas do Radix) |
| Movimento reduzido | `globals.css` L105 a L113 reduz toda animação e transição a 0,01 ms com `prefers-reduced-motion: reduce`; os ponta a ponta de acessibilidade emulam `reducedMotion: "reduce"` |

Nota de 2026-12-16: a linha "Folhas, diálogos, toast…" está superada; ver a nota de 2026-12-16 acima (`motion-sheet` e as outras classes de movimento).

## Metadados e ativos públicos (verificado em 2026-12-14)

A versão de 2026-12-11 desta tabela dizia que não havia favicon, Open Graph, `robots` nem `sitemap`; a intenção 261211-sales-landing-page acrescentou todos, lidos agora.

| Item | Estado hoje |
| --- | --- |
| Título e descrição padrão | `generateMetadata` do layout raiz: "Orçabeto" e "Seu dinheiro, em ordem. Sozinho ou junto.", com `metadataBase` de `APP_ORIGIN` (omitido se a variável faltar ou for inválida, `siteOrigin`); cada página troca só o `title` ("Tela · Orçabeto"); `/admin` também pede `robots: { index: false, follow: false }` |
| Idioma | `<html lang="pt-BR">` |
| Raiz `/` | `title` absoluto e `description` de `LANDING_META`, `canonical` `/`, Open Graph (`website`, `pt_BR`, `siteName` "Orçabeto") e Twitter `summary_large_image` |
| Favicon | `src/app/icon.svg` (só SVG; não há `favicon.ico`, `apple-icon.*` nem `manifest`) |
| Imagem de compartilhamento | `src/app/opengraph-image.tsx`, 1200 x 630, PNG gerado por `next/og` com a marca, o título e `ogTagline` em grafite e coral, usando só a fonte embutida do `next/og` |
| `robots`, `sitemap` | `src/app/robots.ts` e `sitemap.ts`, dinâmicos: produção indexa só as cinco páginas públicas (`PUBLIC_PAGES` de `src/app/_landing/public-routes.ts`); homologação e local pedem que nada seja indexado (`VERCEL_ENV`) |
| Imagens | as quatro capturas da apresentação, servidas pela aplicação por `next/image`; não existe pasta `public/`; a CSP aceita só `img-src 'self' data:` |
| Renderização | toda página é dinâmica (o layout raiz lê `cookies()` para o tema e para o aviso de cookies; `/`, `robots` e `sitemap` também são `force-dynamic`), servida pelas funções da Vercel em `gru1` |
| Cabeçalhos | `next.config.ts`: `poweredByHeader: false`, `reactStrictMode: true`, os cabeçalhos de segurança em todo caminho (`/:path*`) e `outputFileTracingIncludes` dos textos legais; `vercel.json`: `framework: nextjs`, `regions: ["gru1"]`, `git.deploymentEnabled: false` |

Nota de 2026-12-16: a lista de pastas de `src/app/` mostra também `apple-icon.tsx`, `icon1.tsx`, `not-found.tsx` e `global-error.tsx` (não abertos); a linha "Favicon" acima descreve 2026-12-14.

## Restrições do navegador para a camada visual (verificado em 2026-12-14)

A CSP de `src/platform/http/security-headers.ts` (lida por cima) limita o que uma identidade nova pode trazer: `style-src 'self' 'unsafe-inline'` (estilos inline e atributos `style` funcionam), `img-src 'self' data:` (imagens e SVG só da própria aplicação ou embutidos), `font-src 'self'` (fontes só por `next/font` ou arquivo servido pela aplicação; nada de `<link>` ao Google Fonts, como fazem as prévias do protótipo), `connect-src 'self'` (nenhuma animação ou ilustração buscada de outro domínio, por exemplo um arquivo Lottie remoto) e `script-src 'self' 'unsafe-inline'`. O `matcher` do `proxy` deixa de fora `_next/static`, `_next/image`, `favicon.ico` e arquivos `svg`, `png`, `jpg`, `jpeg`, `webp`, `ico`, `woff` e `woff2`. Detalhe das diretivas em `architecture.md`, "Superfície pública e CSP".

## Infraestrutura e serviços

| Serviço | Uso |
| --- | --- |
| Vercel | hospedagem das funções (`gru1`, São Paulo); deploy só pela CLI no `deliver.yml` (`git.deploymentEnabled: false`) |
| Supabase | PostgreSQL 17 e Auth, região `sa-east-1`; um projeto para homologação e outro para produção (plano gratuito); pooler em modo transação para a aplicação e em modo sessão para migrações e backup |
| pg_cron | tarefas diárias de limpeza (sessões ociosas, contas não ativadas, registro de exclusões, marcadores de link usado) |
| Brevo (SMTP) | emails de convite e do Auth |
| Google OAuth | "Entrar com Google" via Supabase Auth |
| GitHub Actions | CI, entrega e conferência semanal do Auth; gitleaks para segredos; alerta diário de indicadores da produção (`indicators.yml`, desde a intenção 261206) |

## Variáveis de ambiente (nomes, sem valores)

Lidas só no servidor (nenhuma com `NEXT_PUBLIC_`): `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `AUTH_ATTEMPT_HMAC_SECRET`, `APP_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM`, `HEALTH_CHECK_TOKEN`, `SESSION_META_SECRET`, `PRIVACY_CONTACT_EMAIL`. Segredos dos ambientes do GitHub: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `E2E_TEST_PASSWORD`, `HEALTH_CHECK_TOKEN`. Toda variável nova entra em `.env.example`, `scripts/local-env.mjs` (se o local precisar), na seção 3 de `docs/operacao/ambientes.md` e nos passos manuais da Vercel. Nas pastas lidas em 2026-12-11: `APP_ORIGIN` é lida por `src/platform/http/origin.ts` (falta dela lança `ServerConfigurationError`), `SUPABASE_URL` por `next.config.ts` no build (CSP) e `SESSION_META_SECRET` pelo `proxy`. Verificado em 2026-12-13: `.env.example` não tem nenhuma variável de administrador ou operador; `DATABASE_URL` é lida só por `src/platform/db/client.ts`; `PRIVACY_CONTACT_EMAIL` é o email de contato mostrado na apresentação e em "Privacidade e dados"; o fluxo `indicators.yml` usa ainda as variáveis `SUPABASE_PROJECT_REF` e `SUPABASE_POOLER_HOST` do ambiente `producao` do GitHub e monta `INDICATORS_DB_URL` (dono do banco) só durante a execução. Verificado em 2026-12-14: `APP_ORIGIN` também dá o `metadataBase` do layout raiz e as URLs de `robots.txt` e `sitemap.xml`, e `VERCEL_ENV` (posta pela própria Vercel) decide se o `robots` deixa indexar; a camada visual não lê nenhuma outra variável. Verificado em 2026-12-16: a folha, o `ViewportFit` e os campos de data não leem nenhuma variável de ambiente.

## Servidores MCP do projeto

`.mcp.json` declara `shadcn` (`npx shadcn@latest mcp`) e `supabase` (servidor HTTP oficial) para uso das ferramentas de desenvolvimento.
