# Pilha de tecnologia

Versões conforme as faixas declaradas em `package.json` (o `package-lock.json` fixa as resolvidas). Conferidas de novo em 2026-12-09 no commit `5a798c4` (intenção 261209-usability-quick-wins) e em 2026-12-11 no commit `faf3f4f` (intenção 261211-sales-landing-page): nenhuma dependência mudou desde a base anterior.

## Linguagens e runtime

| Item | Versão | Observação |
| --- | --- | --- |
| TypeScript | ^6.0.3 | `strict`, `noUncheckedIndexedAccess`, `isolatedModules`, alvo ES2022, alias `@/*` → `src/*` |
| Node.js | >= 24 (`engines`) | CI e entrega fixam Node 24; os scripts TS de operação rodam com `--experimental-transform-types` |
| SQL (PostgreSQL) | 17 (`supabase/config.jsonc`) | plpgsql nas funções restritas, gatilhos e tarefas |
| Bash | — | `scripts/backup.sh` |
| CSS | Tailwind CSS 4 | `src/app/globals.css`, `src/ui-kit/tokens.css` |

## Frameworks e bibliotecas de produção

| Biblioteca | Versão | Uso |
| --- | --- | --- |
| next | ^16.4.6 | App Router, Server Components, Server Actions, `proxy` (antigo `middleware`), cabeçalhos de segurança em `next.config.ts`; `next/dynamic` para carregar o `QuickAdd` depois da primeira pintura; `next/font/google` para as fontes |
| react, react-dom | ^19.3.1 | interface |
| drizzle-orm | ^0.45.4 | schema tipado do schema `app`, consultas, transações (`drizzle-orm/postgres-js`, `authUsers` de `drizzle-orm/supabase`) |
| postgres (postgres.js) | ^4.1.1 | pool de 1 conexão por instância, `prepare: false`, `max_pipeline: 1`, pooler em modo transação |
| @supabase/ssr | ^0.12.7 | cliente de Auth no servidor com cookies |
| @supabase/supabase-js | ^2.119.2 | Auth (`getClaims`, sessão, OTP, `signUp`, `signInWithPassword`, `resend`, `resetPasswordForEmail`) |
| zod | ^4.6.7 | validação na fronteira das ações e da resposta de `app.month_split` |
| nodemailer | ^10.6.1 | envio de convites por SMTP |
| tailwindcss, @tailwindcss/postcss | ^4.3.5 | estilos |
| tw-animate-css | ^1.4.0 | animações |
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
| @playwright/test | ^1.65.1 | ponta a ponta em Chromium emulando Pixel 7, `pt-BR`, `America/Sao_Paulo` |
| @axe-core/playwright | ^4.14.1 | acessibilidade |
| eslint | ^9.39.5 | flat config com `eslint-config-next` ^16.4.6 e `typescript-eslint` ^8.74.0 |
| prettier | ^3.10.1 | aspas duplas, vírgula final, largura 100, LF |
| shadcn | ^4.23.1 | CLI de componentes (estilo `radix-nova`) |
| @types/node, @types/react, @types/react-dom, @types/nodemailer | ^26.6.11, ^19.3.3, ^19.3.0, ^8.0.2 | tipos |

## Tokens e temas (verificado em 2026-12-11)

A identidade visual é a paleta "Grafite e coral" (intenção 261209-homologation-quick-wins), lida a fundo em `src/ui-kit/tokens.css`, `src/app/globals.css` e `src/app/layout.tsx` no commit `faf3f4f`. Os nomes semânticos são os mesmos de antes: `--primary` é o grafite; `--gold` e `--gold-ink` são o coral de destaque; as cores cruas da marca mantêm os nomes que a marca e a variante `gold` do botão já liam. A versão anterior desta seção descrevia a paleta verde do protótipo `design-system/Orçabeto/`, que saiu do código.

| Camada | Onde | O que tem |
| --- | --- | --- |
| Cores cruas | `src/ui-kit/tokens.css`, `:root` | `--graphite-950` `#141416`, `--graphite-900` `#1c1c1e`, `--graphite-800` `#26262a`, `--graphite-700` `#2c2c31`; `--coral-700` `#a63e22`, `--coral-600` `#c2492a`, `--coral-400` `#ff8a65`, `--coral-200` `#ffb59d`, `--coral-100` `#fbe7e0`; da marca, iguais nos dois temas: `--gold-500` (= `--coral-400`), `--gold-300` (= `--coral-200`), `--ivory-100` `#f5f4f2`, `--ink-900` (= `--graphite-800`) |
| Tokens semânticos, claro | `src/ui-kit/tokens.css`, `:root` | `--background` `#f5f4f2`, `--foreground` `#1c1c1e`, `--card` `#ffffff`, `--card-hero` (= card), `--popover`, `--primary` `#26262a`, `--primary-foreground` `#f5f4f2`, `--secondary` e `--muted` `#ebe9e5`, `--muted-foreground` `#5f5e5b`, `--accent` `#fbe7e0`, `--accent-foreground` `#a63e22`, `--destructive` `#b3261e`, `--border` `#e2dfda`, `--input` `#8a8782`, `--ring` (= `--primary`), `--gold` `#c2492a`, `--gold-foreground` `#ffffff`, `--gold-ink` `#a63e22`, `--income` `#2f5d8a`, `--expense`, `--chart-1..5`, `--shadow-card`; espaços (`--space-1` a `--space-12`) e raios (`--radius` 0,625rem e `--radius-*-ds`) |
| Tokens semânticos, escuro | `src/ui-kit/tokens.css`, duas vezes: `@media (prefers-color-scheme: dark) { :root:not(.light) }` e `:root.dark` | `--background` `#141416`, `--foreground` `#f2f1ee`, `--card` `#1d1d20`, `--card-hero` `#2c2c31`, `--primary` `#f2f1ee`, `--accent` `#3a221b`, `--accent-foreground` `#ffb59d`, `--gold` `#ff8a65`, `--gold-foreground` `#1c1c1e`, `--gold-ink` `#ff9e80` e os demais; os dois blocos precisam ficar iguais (`tokens.test.ts` confere) |
| Ponte com o Tailwind | `src/app/globals.css` | `@import` de `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css` e dos tokens; `@custom-variant dark` (classe `.dark` ou preferência do aparelho sem `.light`); `@theme inline` com `--color-*` (inclusive `card-hero`, `income`, `expense`, `gold`, `gold-foreground`, `gold-ink`), fontes (`--font-sans` Inter, `--font-display` e `--font-heading` Fraunces), raios `sm` 6 px, `md` 10 px, `lg` 16 px e sombra; a utilidade `sheet-fit`; `--bottom-nav-offset` (0, ou 4rem mais a área segura quando há `[data-testid="bottom-nav"]` na página); foco visível de 2 px com `--ring`; animações quase zeradas com `prefers-reduced-motion` |
| Tema do aparelho | `src/app/layout.tsx`, `src/account/domain/theme.ts` | cookie `theme` (`automatic`, `light`, `dark`) vira a classe de `<html>`; `viewport.themeColor` com `#f5f4f2` (claro) e `#141416` (escuro) fixos |
| Fontes | `src/app/layout.tsx` | `next/font/google`: Fraunces (500, 600) e Inter, subconjunto `latin`, `display: swap`, baixadas no build e servidas pela aplicação (NFR7.3), o que a CSP `font-src 'self'` exige |

Uso nos componentes: quase tudo usa as classes semânticas (`text-destructive` 34 vezes, `bg-accent` 33, `text-primary` 27, `text-accent-foreground` 13, `bg-primary` 6, `border-primary` 4; contagem de 2026-12-09) e `var(--chart-N)` nas barras. Exceções que leem cores de marca diretamente: `AppShell.tsx` (`BrandLockup`: disco `--ink-900`, aro e cedilha `--gold-500`, letra `--ivory-100`), `Button.tsx` (variante `gold`: `--gold-500`, `--ink-900`, `--gold-300`) e `PersonBalanceCard.tsx` (`text-gold-ink` para saldo negativo). A chamada de ação usa a variante `cta` do `Button` (`bg-gold text-gold-foreground`). `--income` não é mais usado por nenhum componente desde que os organizadores ficaram só com gastos. Fora das pastas varridas, com verde fixo na contagem de 2026-12-09 (não revarrido): `src/organizers/infrastructure/invitation-mailer.ts` (HTML do convite) e `supabase/templates/confirmation.html`, `recovery.html`.

Nas telas lidas a fundo em 2026-12-09, os valores usam `formatBRL` e `formatSignedBRL` do SharedKernel (sinal de menos U+2212 para o que conta, sem sinal para o que não conta), e o botão principal do registro e o (+) usam a variante `cta` do `Button`.

## Metadados e ativos públicos (verificado em 2026-12-11)

| Item | Estado hoje |
| --- | --- |
| Título e descrição padrão | `metadata` do layout raiz: "Orçabeto" e "Seu dinheiro, em ordem. Sozinho ou junto."; cada página pública troca só o `title` |
| Idioma | `<html lang="pt-BR">` |
| Open Graph, Twitter, `metadataBase`, `canonical` | não existem |
| Favicon e ícones (`favicon.ico`, `icon.*`, `apple-icon.*`) | não existem; não há pasta `public/` |
| `robots`, `sitemap`, `manifest` | não existem |
| Marca | SVG embutido no `BrandLockup` (`src/ui-kit/AppShell/AppShell.tsx`); os arquivos `orcabeto-mark.svg`, `orcabeto-mark-dark.svg` e `orcabeto-mark-mono.svg` ficam em `design-system/Orçabeto/assets/Logos/` e não são servidos pela aplicação; ainda estão na paleta verde anterior (`orcabeto-mark.svg`: disco `#0F5A47`, aro `#C9A24B`, letra `#F8F5EE`; conferido em 2026-12-11), diferente do `BrandLockup` em grafite e coral |
| Imagens | nenhuma imagem de produto ou de apresentação no código servido; a CSP aceita só `img-src 'self' data:` |
| Renderização | toda página é dinâmica (o layout raiz lê `cookies()`), servida pelas funções da Vercel em `gru1` |
| Cabeçalhos | `next.config.ts`: `poweredByHeader: false`, `reactStrictMode: true`, os cabeçalhos de segurança em todo caminho (`/:path*`) e `outputFileTracingIncludes` dos textos legais; `vercel.json`: `framework: nextjs`, `regions: ["gru1"]`, `git.deploymentEnabled: false` |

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

Lidas só no servidor (nenhuma com `NEXT_PUBLIC_`): `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `AUTH_ATTEMPT_HMAC_SECRET`, `APP_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM`, `HEALTH_CHECK_TOKEN`, `SESSION_META_SECRET`, `PRIVACY_CONTACT_EMAIL`. Segredos dos ambientes do GitHub: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `E2E_TEST_PASSWORD`, `HEALTH_CHECK_TOKEN`. Toda variável nova entra em `.env.example`, `scripts/local-env.mjs` (se o local precisar), na seção 3 de `docs/operacao/ambientes.md` e nos passos manuais da Vercel. Nas pastas lidas em 2026-12-11: `APP_ORIGIN` é lida por `src/platform/http/origin.ts` (falta dela lança `ServerConfigurationError`), `SUPABASE_URL` por `next.config.ts` no build (CSP) e `SESSION_META_SECRET` pelo `proxy`. Verificado em 2026-12-13: `.env.example` não tem nenhuma variável de administrador ou operador; `DATABASE_URL` é lida só por `src/platform/db/client.ts`; `PRIVACY_CONTACT_EMAIL` é o email de contato mostrado na apresentação e em "Privacidade e dados"; o fluxo `indicators.yml` usa ainda as variáveis `SUPABASE_PROJECT_REF` e `SUPABASE_POOLER_HOST` do ambiente `producao` do GitHub e monta `INDICATORS_DB_URL` (dono do banco) só durante a execução.

## Servidores MCP do projeto

`.mcp.json` declara `shadcn` (`npx shadcn@latest mcp`) e `supabase` (servidor HTTP oficial) para uso das ferramentas de desenvolvimento.
