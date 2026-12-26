## Developer Code Scan Results

Varredura focada para a intenção `261211-sales-landing-page`, no commit `faf3f4fdbc4f740f2963d8c5a57573be17c7e88d` (2026-12-11), sobre a base de 2026-12-09 (commit `5a798c4`, desatualizada por 47 commits). O foco foi a superfície pública do produto (o que um visitante sem conta vê hoje), a casca visual e a política de segurança do navegador.

### Scan Coverage
- **Analyzed deeply**:
  - src/app/page.tsx
  - src/app/layout.tsx
  - src/app/globals.css
  - src/app/(auth)/
  - src/app/antes-de-comecar/
  - src/app/boas-vindas/
  - src/app/LegalPage.tsx
  - src/app/politica-de-privacidade/
  - src/app/termos-de-uso/
  - src/app/(app)/layout.tsx
  - src/app/(app)/PanelLink.tsx
  - src/app/(app)/painel/page.tsx
  - src/app/(app)/painel/PanelQuickAdd.tsx
  - src/app/(app)/painel/panel-month.ts
  - src/proxy.ts
  - next.config.ts
  - src/ui-kit/AppShell/
  - src/ui-kit/Button/
  - src/ui-kit/BottomNav/
  - src/ui-kit/TextField/
  - src/ui-kit/ViewportFit/
  - src/ui-kit/PolicyAcceptance/
  - src/ui-kit/tokens.css
  - design-system/
- **Skimmed only**:
  - src/platform/http/ (cabeçalhos de segurança e origem; nomes dos casos de teste)
  - src/platform/auth/identity.ts
  - src/account/legal/ (catálogo, termos `2026-12-v1`, política `2026-12-v2`)
  - src/app/(app)/messages.ts (só as exportações)
  - src/app/(app)/painel/ (resto: blocos, por trecho)
  - src/app/(app)/inicio/ (só a diferença desde `5a798c4`)
  - src/app/(app)/cartoes/ (sem mudança desde `5a798c4`)
  - src/app/(app)/recorded-toast.ts
  - src/app/(app)/investimentos/, src/app/(app)/vr-va/ (lista de arquivos, ações e a exigência de sessão)
  - src/savings/, src/benefits/ (cabeçalhos das portas)
  - src/ui-kit/ (resto: Toast pela diferença, States, LegalDocumentDialog, ThemeSelector, contrato 8)
  - .github/workflows/deliver.yml (por busca)
  - e2e/u1/privacy.spec.ts
  - vercel.json, package.json
  - supabase/migrations/ (só a lista)
  - src/proxy.test.ts, e2e/, tests/integration/ (só nomes e contagens)
- **Left out**:
  - node_modules/
  - .next/
  - coverage/
  - .vercel/
  - .env*
  - graphify-out/
  - .ux-review/
  - aidlc/
  - .claude/
  - Orçabeto.zip (não versionado, não é código)
  - melhorias.txt (não versionado, não é código)

### Packages Found
- money-circle (Orçabeto) — aplicação web única (monólito modular) — TypeScript — organizador financeiro pessoal e compartilhado, com módulos de domínio em `src/<modulo>/` (domain, application, infrastructure, contracts); desde 2026-12-09 entraram `src/savings/` (U6) e `src/benefits/` (U7)
- design-system/Orçabeto — protótipo estático de design (HTML, CSS, SVG) — não é servido pela aplicação; ainda na paleta verde e dourada anterior

### Build System
- **Type**: npm com Next.js 16 (App Router; `proxy.ts` no lugar do middleware)
- **Config Files**: `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.ts`, `playwright.config.ts`, `vercel.json`, `supabase/config.jsonc`
- **Build Dependencies**: `next.config.ts` → `src/platform/http/security-headers.ts` (CSP montada no build com `SUPABASE_URL`) e `outputFileTracingIncludes` dos textos legais `src/account/legal/**/*.md`; `src/app/layout.tsx` → `next/font/google` (Fraunces e Inter baixadas no build); nenhuma dependência mudou desde `5a798c4`

### APIs Discovered
- Server Actions públicas de conta — `src/app/(auth)/actions.ts`, `src/app/(auth)/recuperar-senha/actions.ts` — 4 (`signUp`, `signIn`, `resendConfirmation`, `requestRecovery`), com `useActionState` e `AuthFormState`
- Server Actions de "Antes de começar" — `src/app/antes-de-comecar/actions.ts` — 2 (`acceptPolicyAction`, `giveUpSignupAction`)
- Server Action nova do Painel — `src/app/(app)/ledger-actions.ts` — `panelRecordContextAction` (contexto do (+) do Painel)
- Server Actions de investimentos e VR/VA — `src/app/(app)/investimentos/actions.ts`, `src/app/(app)/vr-va/actions.ts` — 9 e 8 (só listadas)
- Páginas públicas — `src/app/` — `/` (só redireciona), `/entrar`, `/criar-conta`, `/recuperar-senha`, `/termos-de-uso`, `/politica-de-privacidade`, `/convite`, `/auth/*`
- Nenhuma rota ou ação pública que receba dados de visitante além do cadastro (sem lista de espera, contato ou captação)

### Frameworks & Libraries
- next — ^16.4.6 — App Router, Server Actions, `proxy`
- react, react-dom — ^19.3.1 — interface
- typescript — ^6.0.3 — `strict` com `noUncheckedIndexedAccess`
- tailwindcss — ^4.3.5 — estilos com `@theme inline` sobre os tokens de `src/ui-kit/tokens.css`
- radix-ui — ^1.8.1 — diálogos, grupo de opções
- @supabase/ssr — ^0.12.7 — sessão e `getClaims` no `proxy`
- drizzle-orm — ^0.45.4 — acesso ao banco
- zod — ^4.6.7 — validação nas bordas
- vitest — ^5.1.2 — unidade, componentes e integração
- @playwright/test — ^1.65.1 — ponta a ponta com axe

### Test Coverage
- **Test Directories**: `src/**/*.test.ts` (141 arquivos), `src/**/*.test.tsx` (61), `tests/integration/` (168 arquivos, de `u1` a `u7-benefits`), `e2e/` (70 specs, inclusive `u6-savings`, `u7-benefits`, `usability` e `homologacao`), `scripts/*.test.mjs`
- **Test Frameworks**: Vitest (Node e jsdom com Testing Library), Playwright (Chromium emulando Pixel 7, `pt-BR`, axe), node:test nos scripts
- **Coverage Config**: present (`vitest.config.ts`, provedor v8, piso de 80% de linhas)
- Na área da intenção: `src/proxy.test.ts`, `src/platform/http/security-headers.test.ts`, `src/account/legal/catalog.test.ts`, `seed-versions.test.ts`, os testes dos formulários de `(auth)`, `WelcomeScreen.test.tsx`, `BottomNav.test.tsx` e `PanelQuickAdd.test.tsx` existem. `src/app/page.tsx`, `src/app/layout.tsx`, `LegalPage.tsx`, as duas páginas legais, `AppShell`, `Button` e `TextField` não têm teste ao lado; as páginas legais só têm a conferência de `deliver.yml` (200 sem sessão)

### Code Quality Indicators
- **Linting**: ESLint 9 (`eslint.config.mjs`, `--max-warnings=0`, regra própria contra acesso ao banco fora dos dois caminhos), Prettier 3 (`.prettierrc`), TypeScript `strict`; nenhum `eslint-disable`, `@ts-ignore`, TODO ou FIXME nas pastas lidas
- **CI/CD**: `.github/workflows/ci.yml` (`npm run verify`, auditoria, gitleaks), `deliver.yml` (migrar, publicar na Vercel, conferir saúde, textos legais, retorno do Google, ponta a ponta e Lighthouse de `/painel` e da fatura), `auth-config.yml`, `indicators.yml`
- **Documentation**: `README.md` curto; `docs/operacao/` completo; comentários de cabeçalho com o "porquê" e o rastreio a BR/FR/NFR em quase todo arquivo

### Technical Debt Signals
- A raiz só redireciona: `src/app/page.tsx` L5 e L6 (`redirect("/painel")`); o visitante sem sessão passa por `/` → `/painel` → `/entrar`
- Toda página é dinâmica, inclusive as públicas: `src/app/layout.tsx` L46 lê `cookies()` para o tema; o `proxy` tenta ler a identidade em toda página fora de `/api/`
- `PROTECTED_PREFIXES` (`src/proxy.ts` L47 a L59) não traz `/cartoes` nem `/investimentos`: as páginas exigem sessão sozinhas (`investimentos/page.tsx` L33 e L34; `cartoes/[cardId]/fatura/page.tsx` L46 e L47), mas o aceite das versões atuais não é exigido ali, nem nas Server Actions delas (`app-handlers.ts` L139 depende do cabeçalho que o `proxy` só põe nos prefixos protegidos)
- Metadados e ativos mínimos: `metadata` só com título e descrição; sem favicon, ícones, Open Graph, `robots`, `sitemap`, `manifest` e sem pasta `public/`
- Tema escuro declarado duas vezes em `src/ui-kit/tokens.css` e repetido em `themeColor` do layout raiz
- Protótipo e logos em `design-system/Orçabeto/` na paleta anterior (`orcabeto-mark.svg`: `#0F5A47`, `#C9A24B`), diferente do `BrandLockup` em grafite e coral
- `scripts/seed-demo.mjs` continua fora do controle de versão

## Handoff Summary
- **Intent-relevant finding**: não existe página de apresentação nem nenhum conceito de venda no produto. `/` só chama `redirect("/painel")` (`src/app/page.tsx` L5 e L6), e o `proxy` manda quem não tem sessão de `/painel` para `/entrar` (`src/proxy.ts` L47 a L59 e L129); a única porta de entrada para visitantes é `/entrar` e `/criar-conta`, dentro do `AppShell` de até 480 px (`src/ui-kit/AppShell/AppShell.tsx` L8) com o `BrandLockup` e a frase "Seu dinheiro, em ordem. Sozinho ou junto.". Não há plano, preço, assinatura, teste grátis, cobrança, lista de espera nem captação de interesse em `src/`, e os termos em vigor dizem que o serviço é oferecido "como está, sem custo" (`src/account/legal/terms/2026-12-v1.md` L14).
- **Risks / follow-up**:
  - CSP só com a própria origem (`src/platform/http/security-headers.ts` L35 a L43: `default-src`, `script-src`, `img-src 'self' data:`, `connect-src 'self'`; `form-action` só para a própria origem, o Supabase e o Google): fontes, imagens e scripts de terceiros, análise de visitas, vídeo, chat e checkout ficam bloqueados até uma exceção explícita, só na diretiva necessária e com teste; `e2e/u1/privacy.spec.ts` também confere que não há pedido a outro domínio.
  - Cobrar exige uma versão nova dos termos (e da política, se houver dado de pagamento); uma versão nova manda toda conta de volta a "Antes de começar" e exige atualizar a semente de homologação (`scripts/seed-reference-versions.mjs`, conferida por `seed-versions.test.ts`).
  - A política `2026-12-v2` lista só Supabase, Vercel, Brevo e Google como quem recebe dados (L65 a L73) e promete "Não vendemos dados, não mostramos anúncios" (L56); qualquer serviço novo que receba dados de visitantes precisa de uma versão nova da política e respeitar a regra de hospedar os dados dos usuários em São Paulo.
  - Mudar `/` muda o caminho de quem já usa o produto; nenhum spec de `e2e/` abre `/` pelo caminho literal, mas `src/proxy.test.ts` não foi aberto.
  - Uma página no layout raiz fica dinâmica e passa pelo `proxy` a cada pedido; a apresentação precisa de casca própria (o `AppShell` é só para celular) e o `BottomNav` só aparece no grupo `(app)`.
  - `LegalPage` sempre oferece "Voltar para Entrar"; o Lighthouse da entrega não mede páginas públicas; a apresentação deve partir dos tokens "Grafite e coral" e do `BrandLockup`, não do protótipo verde.
  - Fora do escopo direto, mas a registrar: `/cartoes` e `/investimentos` sem exigência de aceite no `proxy`.
