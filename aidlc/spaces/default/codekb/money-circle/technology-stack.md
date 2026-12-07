# Pilha de tecnologia

Versões conforme as faixas declaradas em `package.json` (o `package-lock.json` fixa as resolvidas).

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
| next | ^16.4.6 | App Router, Server Components, Server Actions, `proxy` (antigo `middleware`), cabeçalhos de segurança em `next.config.ts` |
| react, react-dom | ^19.3.1 | interface |
| drizzle-orm | ^0.45.4 | schema tipado do schema `app`, consultas, transações (`drizzle-orm/postgres-js`, `authUsers` de `drizzle-orm/supabase`) |
| postgres (postgres.js) | ^4.1.1 | pool de 1 conexão por instância, `prepare: false`, `max_pipeline: 1`, pooler em modo transação |
| @supabase/ssr | ^0.12.7 | cliente de Auth no servidor com cookies |
| @supabase/supabase-js | ^2.119.2 | Auth (`getClaims`, sessão, OTP) |
| zod | ^4.6.7 | validação na fronteira das ações e da resposta de `app.month_split` |
| nodemailer | ^10.6.1 | envio de convites por SMTP |
| tailwindcss, @tailwindcss/postcss | ^4.3.5 | estilos |
| tw-animate-css | ^1.4.0 | animações |
| radix-ui | ^1.8.1 | diálogos e primitivas acessíveis |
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

## Infraestrutura e serviços

| Serviço | Uso |
| --- | --- |
| Vercel | hospedagem das funções (`gru1`, São Paulo); deploy só pela CLI no `deliver.yml` (`git.deploymentEnabled: false`) |
| Supabase | PostgreSQL 17 e Auth, região `sa-east-1`; um projeto para homologação e outro para produção (plano gratuito); pooler em modo transação para a aplicação e em modo sessão para migrações e backup |
| pg_cron | tarefas diárias de limpeza (sessões ociosas, contas não ativadas, registro de exclusões, marcadores de link usado) |
| Brevo (SMTP) | emails de convite e do Auth |
| Google OAuth | "Entrar com Google" via Supabase Auth |
| GitHub Actions | CI, entrega e conferência semanal do Auth; gitleaks para segredos |

## Variáveis de ambiente (nomes, sem valores)

Lidas só no servidor (nenhuma com `NEXT_PUBLIC_`): `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `AUTH_ATTEMPT_HMAC_SECRET`, `APP_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM`, `HEALTH_CHECK_TOKEN`, `SESSION_META_SECRET`, `PRIVACY_CONTACT_EMAIL`. Segredos dos ambientes do GitHub: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `E2E_TEST_PASSWORD`, `HEALTH_CHECK_TOKEN`. Toda variável nova entra em `.env.example`, `scripts/local-env.mjs` (se o local precisar), na seção 3 de `docs/operacao/ambientes.md` e nos passos manuais da Vercel.

## Servidores MCP do projeto

`.mcp.json` declara `shadcn` (`npx shadcn@latest mcp`) e `supabase` (servidor HTTP oficial) para uso das ferramentas de desenvolvimento.
