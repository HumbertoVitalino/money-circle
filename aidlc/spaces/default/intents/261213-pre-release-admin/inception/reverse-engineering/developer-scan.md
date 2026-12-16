# Varredura de código do desenvolvedor (intenção 261213-pre-release-admin)

Varredura FOCADA, feita em 2026-12-13 no commit `1272e9c5ca721c94806272e15d0dee42e775bc05`, só leitura (nenhum teste, build ou programa do projeto foi executado). O agente desenvolvedor trabalhou sozinho: fez a varredura e a síntese dos nove artefatos.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/proxy.ts`
  - `src/app/(app)/perfil/page.tsx`
  - `src/app/(app)/perfil/AccountItems.tsx`
  - `src/app/(app)/cartoes/page.tsx`
  - `src/app/(app)/investimentos/page.tsx`
  - `src/app/_landing/landing-content.ts`
  - `src/account/legal/catalog.ts`
  - `src/account/domain/session-meta.ts`
  - `src/platform/db/client.ts`
  - `src/platform/db/person-transaction.ts`
  - `src/platform/db/server-call.ts`
  - `scripts/check-daily-indicators.mjs`
  - `.github/workflows/indicators.yml`
  - `supabase/migrations/20261128211632_u1_tables.sql`
  - `supabase/migrations/20261128211700_u1_security.sql`
  - `supabase/migrations/20261129205737_u3_organizers.sql`
  - `supabase/migrations/20261204011236_u7_account.sql`
  - `supabase/migrations/20261204011300_u7_account_security.sql`
- **Skimmed only**:
  - `src/app/(app)/perfil/` (subpastas `cartoes/`, `categorias/`, `exportar/`, `privacidade/`, `recorrentes/`, `rendimentos/`, só pelos nomes)
  - `src/app/(app)/cartoes/` (`[cardId]/fatura/`, `CardsScreen.tsx`, ações, só pelos nomes)
  - `src/app/(app)/investimentos/` (tela e ações, só pelos nomes)
  - `src/app/(app)/layout.tsx`
  - `src/app/_landing/` (`LandingPage.tsx` e o teste, por busca de texto)
  - `src/app/_server/request.ts`, `src/app/_server/account-use-cases.ts`
  - `src/app/api/saude/`
  - `src/account/` (restante: `application/activate-person.ts`, `domain/policy-acceptance.ts`, `infrastructure/`, pelos nomes e cabeçalhos)
  - `src/platform/` (restante: `auth/`, `events/`, `http/`, `log/`, `rate-limit/`, pelos nomes e cabeçalhos)
  - `src/ui-kit/extension-registry.ts`, `src/ui-kit/registrations/`
  - `supabase/migrations/20261129205800_u3_organizers_security.sql` (`create_shared_organizer`, `accept_invitation`, `invite_quota`)
  - `supabase/migrations/20261209091739_u5_shared_cards.sql` (tabela `card_share`)
  - `supabase/migrations/` (restante: nomes das tabelas e funções por busca)
  - `scripts/check-daily-indicators.test.mjs`, `scripts/ops-redelete.ts`, `scripts/local-env.mjs`
  - `eslint.config.mjs`, `.env.example` (só os nomes das variáveis), `.github/workflows/ci.yml` (linha do `node --test`)
- **Left out**:
  - `node_modules/`
  - `.next/`
  - `coverage/`
  - `.vercel/`
  - `.env*` (valores)
  - `graphify-out/`
  - `.ux-review/`
  - `Orçabeto.zip`
  - `melhorias.txt`
  - `.claude/`, `aidlc/` e as seções marcadas do AI-DLC em `AGENTS.md` (instalação do AI-DLC)

### Packages Found
- `money-circle` (raiz) — aplicação web — TypeScript — único pacote npm; nenhuma mudança desde a varredura de 2026-12-11 nas áreas lidas.

### Build System
- **Type**: npm + Next.js 16 (sem mudança).
- **Config Files**: `package.json`, `eslint.config.mjs`, `vitest.config.ts`, `.github/workflows/ci.yml`, `.github/workflows/indicators.yml`.
- **Build Dependencies**: os testes dos scripts (`scripts/*.test.mjs`, inclusive `check-daily-indicators.test.mjs`) rodam por `node --test` no `ci.yml` (L54), fora do `npm run verify` e fora da cobertura do Vitest (`src/**` só).

### APIs Discovered
- Proxy do Next.js — `src/proxy.ts` — 10 prefixos com sessão e aceite, 2 caminhos só com sessão.
- Páginas — `/cartoes` (e `/cartoes/[cardId]/fatura`) e `/investimentos` — exigem sessão na própria página, sem aceite nem inatividade pelo proxy.
- Funções SQL — `private.*` para `app_server` (lista fechada em `server-call.ts`) e `app.*` para `authenticated`; quatro tarefas `pg_cron`.
- Nenhuma rota, papel ou tela de administração.

### Frameworks & Libraries
- next 16, postgres.js, drizzle-orm, @supabase/ssr — versões em `technology-stack.md` (sem mudança).
- `postgres` também usado pelo script de indicadores (`npm ci --omit=dev` no fluxo).

### Test Coverage
- **Test Directories**: `src/proxy.test.ts` (já cobre `/vr-va` sem sessão, L173 a L177), `src/app/_landing/LandingPage.test.tsx` (usa os textos de `landing-content.ts`), `scripts/check-daily-indicators.test.mjs` (`node:test`, banco dublê), `tests/integration/u7/server.test.ts` (`proxyGet`).
- **Test Frameworks**: Vitest, Testing Library, Playwright, `node:test`.
- **Coverage Config**: presente (`vitest.config.ts`, 80% de linhas em `src/**`).

### Code Quality Indicators
- **Linting**: `eslint.config.mjs`; `no-restricted-imports` proíbe importar `platform/db/client` fora de `person-transaction.ts` e `server-call.ts` (L7, L20, L34).
- **CI/CD**: `indicators.yml` (diário às 11:00 UTC e manual, só em `main`, ambiente `producao`).
- **Documentation**: cabeçalhos de arquivo com as regras (BR21.4, BR21.12, NFR13.x); `docs/operacao/observabilidade.md` descreve o alerta diário.

### Technical Debt Signals
- **Prefixos protegidos incompletos** (`src/proxy.ts` L47 a L59): faltam `/cartoes` e `/investimentos`. As páginas conferem só a identidade (`cartoes/page.tsx` L35 e L36; `investimentos/page.tsx` L33 e L34). Consequências: sem redirecionamento para "Antes de começar" com aceite pendente; sem a expiração por 30 dias de inatividade do cookie `session_meta` (BR21.12) nesses caminhos; as Server Actions postadas a partir dessas telas não recebem `x-acceptance-pending`, então `app-handlers.ts` L139 não recusa. O que ainda protege: `getIdentity` (token válido), `private.assert_live_session` em toda transação da pessoa e a tarefa diária `private.revoke_idle_sessions` (06:15 UTC, apaga sessões sem renovação há 30 dias).
- **Prefixos espalhados**: cada unidade nova precisa lembrar de mexer em `PROTECTED_PREFIXES`; a U5 (cartões) e a U6 (investimentos) da intenção 261206 não mexeram, a U7 (`/vr-va`) mexeu.
- **Indicadores leem como dono do banco**: o fluxo monta `postgres.<ref>` com `SUPABASE_DB_PASSWORD` (pooler, modo sessão, `sslmode=require`); papel com acesso total, não um papel só de leitura de agregados.
- **Histórico apagado nas tabelas vivas**: o convite aceito é apagado (`accept_invitation`); `end_membership` zera `person_id`; a exclusão de conta apaga `policy_acceptance`, `user_profile` e `auth.users`; contas não ativadas somem depois de 7 dias (`cleanup_unactivated_users`). Contar o funil "a partir de hoje" nas tabelas vivas perde passado.

## Handoff Summary
- **Intent-relevant finding**: (A) CONFIRMADO: `/cartoes` e `/investimentos` não estão em `PROTECTED_PREFIXES` (`src/proxy.ts` L47 a L59); a correção é acrescentar os dois prefixos (cobre `/cartoes/[cardId]/fatura` por `matches`, L86 a L88) e um teste no padrão de `/vr-va` em `src/proxy.test.ts`. (B) Não há nenhum papel, tela, variável ou tabela de administrador hoje (busca por `admin`, `operator`, `operador`, `ADMIN_` em `src/`, `supabase/migrations/`, `scripts/`, `.env.example` e fluxos); o operador só existe fora da aplicação, como dono do banco em scripts na máquina da pessoa (`ops-redelete.ts`, `backup.sh`) ou no CI (`indicators.yml`). O servidor fala com o banco só como `app_server` (sem privilégio em tabela) por dois caminhos: transação da pessoa (RLS) e `withServerCall` (lista fechada de funções `private.*`). Um painel de números agregados cabe no segundo caminho como função `private.*` nova, mas exige decidir quem é o administrador. (C) Funil: cadastros em `auth.users.created_at` (antes da ativação) e `app.user_profile.created_at`/`activated_at`; aceites em `app.policy_acceptance` (`accepted_at`, `channel` `signup-form` ou `before-you-start`); organizadores compartilhados em `app.organizer` (`kind = 'shared'`, `created_at`); convites aceitos não ficam registrados (a linha é apagada) e só aparecem como `app.membership` com `role = 'member'` e `joined_at`; primeiro gasto em `app.transaction` (`kind = 'expense'`, `created_at`, autor por `author_membership_id` → `membership.person_id`). O alerta diário atual só lê `private.request_metric` (erros e p95), roda só em `main` e falha com código 1, o que faz o GitHub mandar email. (D) Textos da apresentação em `src/app/_landing/landing-content.ts`: "Grátis" em `LANDING_META` (L11, L13, L15), `LANDING_CTA` (L19, L22) e `LANDING_FAQ` "custo" (L185); "Brasil" em `LANDING_META` e `LANDING_PRIVACY` "brasil" (L160 e L161) e `LANDING_FAQ` "seguranca" (L191). (E) O Perfil desenha os itens de `profileItems()` (`src/ui-kit/extension-registry.ts`); um item novo com `href` `mailto:` cai no ramo `Link` genérico (`perfil/page.tsx` L77 a L86), registrado num arquivo `src/ui-kit/registrations/*.ts` com `order` livre (por exemplo entre 70 e 80).
- **Risks / follow-up**: (1) o e-mail de contato hoje vem de `PRIVACY_CONTACT_EMAIL` (página da apresentação e "Privacidade e dados"); fixar `contato@orcabeto.com.br` no código ou reusar a variável é decisão de requisito. (2) Contagem diária agregada exige papel com leitura de `auth.users` e de tabelas sob RLS forçada: só o dono do banco ou uma função `SECURITY DEFINER` nova; gravar o agregado do dia numa tabela `private.*` (padrão de `private.job_run_log` com `pg_cron`) preserva o histórico que as tabelas vivas perdem. (3) Toda tabela nova precisa de RLS ligada e forçada (regra do projeto) e de uma migração que só vai para a frente. (4) O `indicators.yml` só roda em `main` e na produção; nada mede homologação. (5) `LandingPage.test.tsx` depende dos textos atuais; mudar a frase "Grátis" para "Grátis durante o lançamento" mexe também no FAQ "Quanto custa?" que cita os termos de uso em vigor ("sem custo"), e o texto dos termos não muda nesta intenção sem versão nova. (6) A documentação anterior dizia que `/api/saude/config` não exigia token; a rota lê `HEALTH_CHECK_TOKEN` (`src/app/api/saude/config/route.ts` L10).
