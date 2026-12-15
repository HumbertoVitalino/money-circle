# Varredura de código do desenvolvedor: money-circle (intenção 261214-brand-identity)

Varredura FOCADA na camada visual, no commit `7a7a5599cc4a740f6bf1beb18f6110371859ea7a` (2026-12-14), profundidade Standard. A intenção dá ao Orçabeto uma identidade própria (tokens claro e escuro, tipografia, logo, ilustrações e animações), uma página de apresentação nova, o redesenho de todas as telas e um atalho de tema sol/lua, sem mudar regra de negócio. Nada do projeto foi executado (nenhum teste, build ou programa).

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/ui-kit/` (tokens.css e tokens.test.ts; AppShell e BrandLockup, Button, BottomNav e destinations, ThemeSelector e teste, CookieNotice, Toast, States, TextField, ViewportFit, `TransactionRow/category-icon.tsx`, CategoryBars, MonthlyBars, BalanceCard, cabeçalhos de PersonBalanceCard, MonthNav e OrganizerTabs; classes de todas as folhas e diálogos; contagem de testes por componente)
  - `src/app/` (layout raiz, `globals.css`, `icon.svg`, `opengraph-image.tsx`, `page.tsx`, `robots.ts`, `sitemap.ts`, layouts `(app)` e `(auth)`, `LegalPage.tsx`, Perfil com `AccountItems.tsx`, `account-actions.ts` e `handleSetTheme`, cabeçalho do Painel, `admin/page.tsx` e as classes do `AdminPanel`, `inicio/error.tsx` e `loading.tsx`, mapa de todas as rotas `page`/`layout`/`loading`/`error`; `_landing/` inteiro: `LandingPage.tsx`, `LandingHeader.tsx`, `SplitSimulator.tsx` nas classes, `screens.ts` e as quatro capturas PNG, `root-destination.ts`, `public-routes.ts` no topo, nomes dos casos de `LandingPage.test.tsx` e `SplitSimulator.test.tsx`)
  - `design-system/` (`Orçabeto/README.md`, `manifest.json`, topo de `tokens.css` e de `api/tokens.md`, `assets/Logos/README.md` e `orcabeto-mark.svg`, `components/Cover/preview.html`, links de fonte das cinco prévias)
- **Skimmed only**:
  - `src/account/domain/theme.ts` (inteiro, curto) e o uso de `src/account/domain/cookie-consent.ts` pelo layout e pelo aviso
  - `src/proxy.ts` (`PROTECTED_PREFIXES` e `matcher`)
  - `src/platform/http/security-headers.ts` (diretivas) e `next.config.ts`
  - `components.json` (shadcn `radix-nova`, base `neutral`, ícones lucide)
  - `src/organizers/infrastructure/invitation-mailer.ts` e `supabase/templates/*.html` (só as cores e fontes fixas)
  - `e2e/u7/a11y-keyboard.spec.ts` (trecho do tema), `e2e/landing/landing.spec.ts` (trecho do axe), `e2e/support/month-income.ts` (`expectNoViolations`), lista de `e2e/` e `e2e/screenshots/landing-screens.spec.ts` (topo)
  - `.github/workflows/deliver.yml` (passos do Lighthouse) e `lighthouserc.landing.json`
  - `playwright.config.ts` e `package.json` (só as linhas de `shots:landing` e `testIgnore`)
- **Left out**:
  - `node_modules/`
  - `.next/`
  - `coverage/`
  - `graphify-out/`
  - `.ux-review/`
  - `.vercel/`
  - a instalação do AI-DLC (`.claude/`, `aidlc/`, partes marcadas de `AGENTS.md` e `.gitignore`)
  - arquivos não versionados da pessoa (`Orçabeto.zip`, `melhorias.txt`, `scripts/seed-demo.mjs`)

### Packages Found
- money-circle — aplicação web (monólito modular) — TypeScript — organizador financeiro Orçabeto; nesta varredura, só a camada visual: `src/ui-kit/` (40 pastas de componentes, mais `contracts/` e `registrations/`; 94 arquivos, 7.904 linhas sem testes), `src/app/` (256 arquivos, 20.976 linhas sem testes) e o protótipo `design-system/Orçabeto/` (23 arquivos, não servido)

### Build System
- **Type**: npm + Next.js 16 (App Router) + Tailwind CSS 4 pelo PostCSS
- **Config Files**: `package.json`, `next.config.ts`, `components.json` (shadcn), `src/app/globals.css` (configuração do Tailwind 4 por CSS: `@import`, `@custom-variant dark`, `@theme inline`, `@utility sheet-fit`), `playwright.config.ts`, `playwright.screenshots.config.ts`, `lighthouserc.landing.json`
- **Build Dependencies**: `src/ui-kit/tokens.css` → `src/app/globals.css` (`@import` e `@theme inline`) → classes semânticas do Tailwind nos componentes; `next/font/google` (Fraunces, Inter) → variáveis `--font-fraunces` e `--font-inter` em `<html>` → `--font-display` e `--font-sans`; `src/account/domain/theme.ts` → `src/app/layout.tsx` (classe em `<html>`) e `ThemeSelector`; `next/og` → `src/app/opengraph-image.tsx`; `next/image` → capturas do `_landing/screens/`

### APIs Discovered
- Server Action — `src/app/(app)/perfil/account-actions.ts` — `setThemeAction` (grava o cookie `theme` HTTP-only por `handleSetTheme`; só exige mesma origem, não exige identidade) e `revalidatePath("/", "layout")`
- Rotas de metadados do App Router — `src/app/icon.svg`, `src/app/opengraph-image.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts` — 4
- Páginas — `src/app/**/page.tsx` — 32 páginas (inclusive `/admin` e `/perfil/cartoes`, que só redireciona); nenhum `not-found.tsx` nem `global-error.tsx`

### Frameworks & Libraries
- next — ^16.4.6 — App Router, `next/font/google`, `next/og`, `next/image`, `next/dynamic`
- react — ^19.3.1 — interface
- tailwindcss, @tailwindcss/postcss — ^4.3.5 — estilos por classes semânticas ligadas aos tokens
- tw-animate-css — ^1.4.0 — utilitárias `animate-in` e `slide-in-from-*` (só na abertura da apresentação)
- shadcn (CSS `shadcn/tailwind.css` e CLI) — ^4.23.1 — base do Tailwind e geração de componentes (estilo `radix-nova`)
- radix-ui — ^1.8.1 — `Dialog`, `AlertDialog`, `RadioGroup` (tema), `Collapsible`
- lucide-react — ^1.83.0 — todos os ícones (navegação, categorias, ações)
- class-variance-authority — ^0.7.1 — variantes do `Button`

### Test Coverage
- **Test Directories**: `src/ui-kit/**` (31 `.test.tsx` e 3 `.test.ts`, inclusive `tokens.test.ts`), `src/app/**` (34 `.test.tsx` e 26 `.test.ts`), `e2e/landing/`, `e2e/u7/a11y-keyboard.spec.ts` (tema), 44 specs com `expectNoViolations` (axe nos dois temas), `e2e/screenshots/landing-screens.spec.ts` (gera as capturas, fora do `npm run verify`)
- **Test Frameworks**: Vitest com Testing Library e jsdom; Playwright com @axe-core/playwright (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`); Lighthouse CI na entrega
- **Coverage Config**: presente (`vitest.config.ts`, piso de 80% de linhas; não reaberto nesta varredura)

### Code Quality Indicators
- **Linting**: ESLint e Prettier na raiz (não reabertos); nenhuma regra de lint impede cor fixa ou classe de cor crua
- **CI/CD**: `ci.yml` (testes e axe), `deliver.yml` (Lighthouse de `/painel` e da fatura só desempenho, LCP até 3 s; Lighthouse de `/` como visitante com desempenho, acessibilidade, boas práticas e SEO, cada um com nota mínima 0,9)
- **Documentation**: cabeçalho de cada componente cita a regra (FR, NFR, BR) e a intenção; `design-system/Orçabeto/README.md` documenta a identidade anterior (esmeralda, ouro e marfim), não a atual

### Technical Debt Signals
- Paleta repetida fora de `tokens.css` em valores fixos: `src/app/icon.svg` (4 cores), `src/app/opengraph-image.tsx` (`GRAPHITE`, `CORAL`, `IVORY`, mais `#1c1c1e` no disco), `src/app/layout.tsx` (`themeColor` `#f5f4f2` e `#141416`), `src/app/_landing/LandingPage.tsx` L57 (`rgba(20,20,22,0.6)` na sombra do celular) e, fora da camada lida, o HTML do convite e os dois modelos de email do Auth
- O desenho da marca existe em quatro cópias: `BrandLockup` (`src/ui-kit/AppShell/AppShell.tsx` L20 a L38), `src/app/icon.svg`, `src/app/opengraph-image.tsx` L30 a L48 e os três SVG do `design-system/` (estes ainda verdes e dourados)
- Tokens de marca lidos crus em três lugares: `BrandLockup` (`--ink-900`, `--gold-500`, `--ivory-100`), variante `gold` do `Button` (`--ink-900`, `--gold-500`, `--gold-300`) e o celular da apresentação (`bg-(--graphite-950)`); os nomes `gold-*` e `ink-*` guardam o coral e o grafite (`tokens.css` L26 a L30)
- Tema escuro declarado duas vezes em `tokens.css` (L80 a L111 e L113 a L143); `tokens.test.ts` só garante que os dois blocos fiquem iguais
- Tipografia sem escala nomeada: tamanhos em pixels arbitrários por classe (`text-[15px] leading-[22px]` 21 vezes, `font-display text-[40px] leading-[46px]` 13 vezes como título de tela, `text-[13px] leading-[18px]` 12 vezes); `--font-heading` é declarado e não é usado
- 13 folhas copiam a mesma linha de classes (`sheet-fit fixed inset-x-0 bottom-0 … md:top-1/2 …`) com `z-50`, `z-[70]` ou `z-[90]` escolhidos à mão; 15 sobreposições usam `bg-black/40` fixo; nenhuma folha ou diálogo tem animação de entrada ou saída
- `viewport.themeColor` segue só `prefers-color-scheme`: com "Escuro" escolhido num aparelho claro, a barra do navegador fica clara
- Sem `not-found.tsx` nem `global-error.tsx`: o 404 (inclusive o de `/admin` para quem não é administrador) usa a página padrão do Next.js, sem marca nem tema
- Componentes sem teste ao lado: `AppShell`, `Button` (testado em `States.test.tsx`), `CardDialog`, `CardList`, `InvoiceItems`, `InvoiceRecordForm`, `InvoiceSummary`, `OrganizerTabs`, `TextField`
- Nome acessível do botão do cabeçalho da apresentação: "Criar conta" e `<span>grátis</span>` sem espaço de texto entre eles (`LandingPage.tsx` L109); o espaço visual vem do `gap-1`

## Handoff Summary
- **Intent-relevant finding**: toda a cor da interface passa por um único arquivo (`src/ui-kit/tokens.css`, com `:root`, o escuro do aparelho em `@media (prefers-color-scheme: dark) :root:not(.light)` e o escuro escolhido em `:root.dark`), exposto ao Tailwind por `@theme inline` em `src/app/globals.css` L19 a L60; trocar os valores muda quase toda a aplicação de uma vez, e `src/ui-kit/tokens.test.ts` confere os valores exatos (L93 a L115) e o contraste de 23 pares de texto (4,5:1) e 7 pares de não texto (3:1) nos dois temas. O tema vem do cookie HTTP-only `theme` (`automatic`, `light`, `dark`; `src/account/domain/theme.ts`), lido pelo layout raiz, que põe `.light` ou `.dark` em `<html>` antes da primeira pintura (`src/app/layout.tsx` L56 a L63); só o Perfil troca o tema (`ThemeSelector`, três opções em `RadioGroup`, aplicado na hora em `<html>` e gravado por `setThemeAction`). As fontes são Fraunces (500, 600) e Inter por `next/font/google`, servidas pela própria aplicação (`layout.tsx` L14 a L25), como a CSP `font-src 'self'` exige.
- **Risks / follow-up**: (1) testes que fixam a identidade atual: `tokens.test.ts` (valores "Grafite e coral" e o nome do `describe`), `States.test.tsx` L62 a L71 (`bg-primary`, `bg-(--ink-900)`, `bg-gold`), `LandingPage.test.tsx` L70, L132 e L219 (`text-gold`, `bg-foreground`, `bg-background`), `benefits-block.test.tsx` L72 (`text-gold-ink`), `TransactionRow.test.tsx` L102 (`text-expense`), `e2e/u7/a11y-keyboard.spec.ts` L139 a L161 (as três opções do tema, setas e cookie), o axe em 44 specs nos dois temas e o Lighthouse de `/` com nota mínima 0,9 em quatro categorias; (2) um atalho sol/lua de dois estados precisa decidir o que fazer com "Automático" (hoje padrão, sem classe em `<html>`) e ler o tema resolvido no navegador; o cookie é HTTP-only, então a troca continua passando por uma Server Action, que hoje está em `src/app/(app)/perfil/account-actions.ts` e já funciona sem sessão; (3) a CSP só aceita a própria origem (`img-src 'self' data:`, `font-src 'self'`, `style-src 'self' 'unsafe-inline'`): fontes novas por `next/font`, ilustrações e animações (SVG, PNG, Lottie) servidas pela aplicação, nada de serviço externo; (4) a regra do projeto proíbe escrever o nome da gata mascote nos textos do produto (só desenho), o que vale para `alt`, `aria-label` e títulos de ilustração; (5) as capturas da apresentação (`src/app/_landing/screens/*.png`, 1082 x 2202) mostram a identidade atual e precisam ser refeitas por `npm run shots:landing` depois do redesenho; (6) `prefers-reduced-motion` é tratado de forma global em `globals.css` L105 a L113 e por `motion-safe`/`motion-reduce` nas classes; animações novas precisam respeitar isso; (7) o protótipo `design-system/Orçabeto/` ainda descreve a identidade esmeralda e dourada e carrega fontes do Google por `<link>`; não é servido, mas é a única documentação de marca do repositório.
