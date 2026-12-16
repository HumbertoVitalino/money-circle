# Varredura de código do desenvolvedor: money-circle (Orçabeto)

## Developer Code Scan Results

Varredura completa (reescaneamento total) do repositório na raiz `./`, no commit `51408f3f774574739fa487a3fad685da296e7473`, em 2026-12-05. Só leitura: nenhum teste, build ou programa do projeto foi executado.

### Scan Coverage

- **Analyzed deeply**:
  - `src/platform/db/` (schema Drizzle, os dois caminhos ao banco, erros, cliente do pool)
  - `src/platform/events/` (barramento em processo, catálogo de eventos V1, registro de assinantes)
  - `src/platform/auth/`, `src/platform/http/`, `src/platform/rate-limit/`, `src/platform/log/` (identidade, cookies, cabeçalhos de segurança, limitador, observabilidade)
  - `src/income-split/` (domínio, aplicação e infraestrutura da Divisão por renda)
  - `src/ledger/` (contrato, regras de lançamento, parcelas, recorrência, repositórios)
  - `src/organizers/` (contrato, papéis, convites, membros, reações a eventos)
  - `src/account/` (contrato, cartões, perfil, aceite de termos, exclusão de conta, sessão)
  - `src/categories/`, `src/monthly-overview/`, `src/shared-kernel/`
  - `src/app/_server/` (composição dos casos de uso por requisição)
  - `src/app/(app)/` (telas Início, Divisão, Resumo, Membros, Lançamentos, Perfil e subtelas; Server Actions e handlers)
  - `src/app/(auth)/`, `src/app/auth/`, `src/app/convite/`, `src/app/antes-de-comecar/`, `src/app/nova-senha/`, `src/app/api/saude/`
  - `src/ui-kit/contracts/`, `src/ui-kit/extension-registry.ts`, `src/ui-kit/registrations/`, `src/ui-kit/OrganizerTabs/`, `src/ui-kit/SplitMode/`, `src/ui-kit/SplitPanel/`, `src/ui-kit/IncomeDialog/`
  - `src/proxy.ts`
  - `supabase/migrations/` (todas as migrações geradas e as `*_security.sql` escritas à mão: RLS, privilégios por coluna, funções restritas, gatilhos, pg_cron)
  - `.github/workflows/` (`ci.yml`, `deliver.yml`, `auth-config.yml`) e `.github/pull_request_template.md`
  - Arquivos de configuração da raiz: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `eslint.config.mjs`, `drizzle.config.ts`, `playwright.config.ts`, `playwright.homologacao.config.ts`, `vercel.json`, `components.json`, `.prettierrc`, `.prettierignore`, `.gitattributes`, `.graphifyignore`, `.env.example`, `.mcp.json`, `README.md`
  - `scripts/` (cabeçalhos e propósito de cada script; `verify.mjs` inteiro)
- **Skimmed only**:
  - `src/ui-kit/` demais componentes (QuickAdd, OrganizerSwitcher, BalanceCard, MonthlyBars, CategoryBars, diálogos, estados): estrutura, props e cabeçalhos
  - `src/app/(app)/` componentes de tela grandes (`HomeScreen.tsx`, `EditScreen.tsx`, `MembersScreen.tsx`, `CategoriesScreen.tsx`, `CardsScreen.tsx`): cabeçalhos, imports e composição
  - `src/testing/` (dublês em memória e harnesses de teste)
  - `src/components/ui/`, `src/lib/` (gerados pelo CLI do shadcn/ui)
  - `src/account/legal/` (textos legais versionados em Markdown)
  - `tests/` (layout das suítes de integração por unidade e dos suportes)
  - `e2e/` (layout das suítes ponta a ponta por unidade e da conferência de homologação)
  - `docs/operacao/` (títulos e seções)
  - `supabase/config.jsonc`, `supabase/templates/`, `supabase/migrations/meta/` (snapshots gerados pelo drizzle-kit)
  - `design-system/` (protótipo do design system: README, tokens, previews HTML)
- **Left out**:
  - `node_modules/` (dependências instaladas)
  - `.next/` (saída de build e cache do Next.js)
  - `coverage/` (saída de cobertura e relatórios do Playwright)
  - `.vercel/` (estado local da CLI da Vercel, ignorado pelo `.gitignore`)
  - `.env.local` e demais `.env*` exceto `.env.example` (ignorados; guardam segredos locais)
  - `graphify-out/` (grafo de conhecimento gerado)
  - `Orçabeto.zip` (arquivo não rastreado, fora do escopo por instrução)
  - `supabase/.temp/` e `supabase/.branches/` (estado local da CLI do Supabase, ignorados)
  - A instalação do AI-DLC (`.claude/`, `aidlc/`, o bloco gerenciado do `.gitignore`)

### Packages Found

Um único pacote npm (`money-circle`, privado, ESM, Node >= 24), organizado como um monólito modular por domínio dentro de `src/`:

- `src/platform` — infraestrutura — TypeScript — acesso ao banco (dois caminhos), barramento de eventos, identidade/cookies, cabeçalhos HTTP, limitador de tentativas, log e métricas
- `src/shared-kernel` — biblioteca — TypeScript — `Money` em centavos inteiros, `MonthRef`/`CivilDate` de São Paulo, `Result`, formatação BRL, divisão proporcional
- `src/account` — módulo de domínio — TypeScript — perfil, ativação, cartões, aceite de política/termos, sessão (`session_meta`), recuperação de senha, exclusão de conta, textos legais
- `src/organizers` — módulo de domínio — TypeScript — organizadores pessoal/compartilhado, vínculos (membership), convites por email, papéis, saída/remoção/exclusão
- `src/categories` — módulo de domínio — TypeScript — categorias padrão e próprias por organizador, ordem do registro rápido
- `src/ledger` — módulo de domínio — TypeScript — lançamentos, séries recorrentes, compras parceladas no cartão, marca de divisão (`split_mode`), totais e exportação
- `src/income-split` — módulo de domínio — TypeScript — renda mensal por vínculo, visibilidade/consentimento, divisão proporcional do mês, congelamento
- `src/monthly-overview` — módulo de domínio — TypeScript — saldo do mês (BalanceCard), resumo com barras por categoria e 6 meses, exportação CSV
- `src/app` — camada web — TypeScript/React — rotas do App Router, Server Actions, handlers, composição por requisição (`_server/`)
- `src/ui-kit` — biblioteca de UI — React — componentes do design system, contrato de pontos de extensão (contrato 8) e registros por unidade
- `src/testing` — dublês de teste — TypeScript — repositórios em memória e harnesses (excluídos da cobertura)
- `supabase/` — banco — SQL — migrações, configuração local e modelos de email do Auth
- `scripts/` — operação — Node/Bash — ambiente local, verificação, conferência/aplicação do Auth, backup, re-exclusão pós-restauração, conta demo local
- `tests/`, `e2e/` — testes — TypeScript — integração (Supabase local) e ponta a ponta (Playwright)

### Build System

- **Type**: npm + Next.js 16 (App Router, `next build`), TypeScript 6 em modo `strict` com `noUncheckedIndexedAccess`; drizzle-kit gera as migrações de tabela; Supabase CLI aplica as migrações.
- **Config Files**: `package.json`, `package-lock.json`, `tsconfig.json` (alias `@/*` → `src/*`), `next.config.ts`, `drizzle.config.ts` (schema `app`, saída em `supabase/migrations` com prefixo do Supabase), `vitest.config.ts` (projetos `unit` e `integration`, piso de 80% de linhas), `playwright.config.ts`, `playwright.homologacao.config.ts`, `eslint.config.mjs`, `.prettierrc`, `postcss.config.mjs`, `components.json`, `vercel.json` (região `gru1`, deploy por Git desligado), `supabase/config.jsonc` (Postgres 17).
- **Build Dependencies**: `src/app` → `src/app/_server` → módulos de domínio (`application` → `domain`, `infrastructure`) → `src/platform/db` → `postgres`/`drizzle-orm`. Os módulos se falam por contratos `*-port.v1.ts` e por eventos de `src/platform/events`. O ESLint proíbe importar `postgres` e `platform/db/client` fora de `person-transaction.ts` e `server-call.ts`.

### APIs Discovered

- Server Actions (Next.js) — `src/app/(app)/*-actions.ts`, `src/app/(app)/perfil/**/actions.ts`, `src/app/(auth)/actions.ts`, `src/app/convite/actions.ts`, `src/app/antes-de-comecar/actions.ts`, `src/app/nova-senha/actions.ts`, `src/app/auth/recuperar/actions.ts` — cerca de 45 ações
- Route handlers HTTP — `src/app/api/saude/**` (3 GET), `src/app/auth/**` (confirmação, convite, Google, retorno, sair), `src/app/convite/[codigo]/route.ts`, `src/app/(app)/perfil/exportar/route.ts` (POST CSV) — 10 rotas
- Páginas (App Router) — `/inicio`, `/resumo`, `/divisao`, `/membros`, `/lancamentos/[id]`, `/perfil` e subpáginas (`cartoes`, `categorias`, `recorrentes`, `privacidade`), `/entrar`, `/criar-conta`, `/recuperar-senha`, `/auth/recuperar`, `/nova-senha`, `/convite`, `/antes-de-comecar`, `/termos-de-uso`, `/politica-de-privacidade` — cerca de 20
- Portas internas entre módulos — `src/*/contracts/*-port.v1.ts` — `OrganizersPortV1` (6 métodos), `LedgerPortV1` (11), `CategoriesPortV1` (3), `AccountPortV1` (3), `MonthlyOverviewPortV1` (1), `Result` (contrato 7)
- Eventos de domínio — `src/platform/events/events.v1.ts` e `catalog.asyncapi.yaml` — 5 eventos (`AccountActivated`, `OrganizerCreated`, `AccountDeleted`, `MembershipEnded`, `OrganizerDeleted`), 8 assinaturas
- Pontos de extensão de UI — `src/ui-kit/contracts/extension-points.v1.ts` — 5 (`ProfileItemV1`, `TransactionFormSectionV1`, `TransactionMarkV1`, `OrganizerTabV1`, `OrganizerSwitcherBalanceSlotV1`)
- Funções SQL restritas — `supabase/migrations/*_security.sql` — cerca de 25 funções `app.*` (SECURITY DEFINER, para `authenticated`) e cerca de 14 `private.*` (para `app_server` ou nenhum papel cliente)

### Frameworks & Libraries

- next — ^16.4.6 — framework web (App Router, Server Actions, `proxy`)
- react / react-dom — ^19.3.1 — UI
- typescript — ^6.0.3 — linguagem
- drizzle-orm — ^0.45.4 — ORM e consultas tipadas; drizzle-kit ^0.31.11 gera migrações
- postgres (postgres.js) — ^4.1.1 — driver do pool (1 conexão, sem prepared statements, pooler em modo transação)
- @supabase/ssr — ^0.12.7 e @supabase/supabase-js — ^2.119.2 — Auth (validação de token, cookies)
- zod — ^4.6.7 — validação na fronteira das ações e da resposta de `app.month_split`
- nodemailer — ^10.6.1 — email de convite por SMTP (Brevo)
- tailwindcss / @tailwindcss/postcss — ^4.3.5 — estilos; tw-animate-css ^1.4.0
- radix-ui — ^1.8.1 — diálogos e primitivas acessíveis
- lucide-react — ^1.83.0 — ícones
- class-variance-authority — ^0.7.1 e cn — ^0.5.2 — variantes e junção de classes (shadcn/ui)
- vitest — ^5.1.2 (@vitest/coverage-v8) — testes de unidade e integração
- @playwright/test — ^1.65.1 e @axe-core/playwright ^4.14.1 — ponta a ponta e acessibilidade
- @testing-library/react ^16.3.3, user-event ^14.6.13, jest-dom ^8.0.0, jsdom ^31.0.1 — testes de componentes
- eslint ^9.39.5 + eslint-config-next ^16.4.6 + typescript-eslint ^8.74.0 — lint
- prettier — ^3.10.1 — formatação
- supabase (CLI) — ^3.4.0 — banco local e migrações
- shadcn — ^4.23.1 — CLI de componentes

### Test Coverage

- **Test Directories**: testes de unidade ao lado do código (`src/**/*.test.ts`, 126 arquivos; `src/**/*.test.tsx`, 36 arquivos com jsdom); `tests/integration/u1` a `u7` (cerca de 47 arquivos contra o Supabase local, inclusive RLS, funções, concorrência e eventos); `e2e/u1` a `u7` (cerca de 33 specs Playwright) e `e2e/homologacao/entrega.spec.ts`; `scripts/*.test.mjs` (node:test).
- **Test Frameworks**: Vitest (projetos `unit` e `integration`), Testing Library, Playwright com axe, node:test.
- **Coverage Config**: presente — `vitest.config.ts`, provedor v8, `src/**/*.{ts,tsx}`, exclui testes, `src/testing/**`, `src/platform/db/testing/**`, `src/components/ui/**`, `src/lib/utils.ts`; limiar de 80% de linhas.

### Code Quality Indicators

- **Linting**: ESLint 9 flat config em `eslint.config.mjs` (Next core-web-vitals + TypeScript, regra própria que restringe o pool), `--max-warnings=0`; Prettier em `.prettierrc`; `tsc --noEmit` em modo strict.
- **CI/CD**: `.github/workflows/ci.yml` (PR para `develop`/`main`: `npm audit` de produção, Supabase local, `npm run verify` com tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura, gitleaks, conferência de variáveis privadas fora do pacote do navegador); `.github/workflows/deliver.yml` (push em `develop`/`main`: migrar, publicar na Vercel com `--environment` explícito, conferir saúde, SMTP, Google, ponta a ponta e Lighthouse); `.github/workflows/auth-config.yml` (deriva semanal da configuração do Auth).
- **Documentation**: `README.md` curto em inglês; `docs/operacao/` (ambientes, backup, liberação, observabilidade, segredos, volta atrás) em português; comentários de cabeçalho em todos os arquivos, com rastreio a regras (BRx.y, FRx, NFRx.y) e às decisões de design. Nenhum TODO, FIXME, HACK, `eslint-disable` ou `@ts-ignore` encontrado no código escrito.

### Technical Debt Signals

- Regras de negócio duplicadas entre TypeScript e SQL: a divisão proporcional (`splitProportionally` em `src/shared-kernel/money.ts` e `app.month_split`/`app.freeze_split_on_exit` em `20261203200900_u6_income_split_security.sql`) e o cronograma de parcelas (`installmentSchedule` em `src/ledger/domain/installment-rules.ts` e `app.write_installments`). Testes conferem a equivalência, mas toda mudança precisa ser feita duas vezes.
- Dublês em memória extensos (`src/testing/in-memory.ts`, 1.495 linhas) que reimplementam o comportamento das funções SQL (inclusive `app.month_split`); qualquer mudança de esquema ou de função exige atualizá-los.
- Arquivos grandes de UI e repositório: `src/app/(app)/lancamentos/[id]/EditScreen.tsx` (580), `src/ui-kit/QuickAdd/QuickAdd.tsx` (562), `src/ledger/infrastructure/transaction-repository.ts` (527), `src/platform/db/schema.ts` (730), `src/app/(app)/membros/MembersScreen.tsx` (366), `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.tsx` (358).
- A composição `servicesFor` (`src/app/_server/use-cases.ts`) instancia todos os repositórios e portas a cada transação, mesmo quando o caso de uso usa poucos.
- Valores enumerados repetidos em vários lugares: `split_mode` (`'split' | 'individual'`) está em três `check` do banco, no tipo `SplitMode`, nos schemas zod das ações, no `SplitModeSection` e nas marcas da linha.
- Dois conceitos de "renda" desconectados: lançamentos `kind = 'income'` (categorias Salário, Freelance, Rendimentos…), que formam o saldo do BalanceCard, e `app.monthly_income`, informada à parte só para a Divisão.
- Script não rastreado `scripts/seed-demo.mjs` (conta demo só local); está fora do `.gitignore` e ainda não foi versionado.

## Handoff Summary

- **Intent-relevant finding**: a renda hoje é por vínculo e por organizador, não por pessoa. `app.monthly_income` tem chave única `(membership_id, month)` e chave estrangeira composta `(organizer_id, membership_id)` para `app.membership` (`src/platform/db/schema.ts` L602-636); o consentimento e a visibilidade ficam em `app.income_sharing_settings` com chave primária `membership_id` (L643-669). A RLS dessas tabelas exige `membership.person_id = auth.uid()` e `status = 'active'` (`20261203200900_u6_income_split_security.sql` L38-163), e só existe divisão em organizador compartilhado com 2 ou mais membros ativos (`requireSplit` em `src/income-split/application/deps.ts`; `hasSplit` em `src/ui-kit/registrations/u6.ts`). O único leitor das rendas dos outros é `app.month_split` (SECURITY DEFINER, L446-564), que nunca devolve a renda escondida. Patrimônio, saldo de conta, investimentos e VR/VA não existem em nenhum lugar do código ou do banco. O cartão (`app.card`) é só da pessoa, a RLS lê só `person_id = auth.uid()` (`20261203025700_u4_ledger_security.sql` L90-103), e serve só para decidir o mês das parcelas pelo dia de fechamento; não há fatura, pagamento de fatura, vencimento nem repasse. A marca `split_mode` aceita apenas `split` ou `individual` (check em três tabelas) e não registra de quem é o gasto nem pede confirmação.
- **Risks / follow-up**:
  1. A RLS hoje tem três chaves: (a) por organizador via `app.is_active_member(organizer_id)` em `organizer`, `membership`, `category`, `transaction`, `recurring_series`, `installment_purchase`, `invitation`, `split_snapshot`; (b) por pessoa via `person_id = auth.uid()` em `user_profile`, `card`, `policy_acceptance`; (c) por vínculo próprio ativo em `monthly_income` e `income_sharing_settings`. Uma renda por pessoa cabe no padrão (b), como `card`, mas `app.month_split` e `app.freeze_split_on_exit` teriam de passar a ler a renda da pessoa pelo `membership.person_id`.
  2. Ordem de saída: `app.end_membership` zera `person_id` do vínculo (U3 L303-309) antes de `MembershipEnded` chegar a `app.freeze_split_on_exit`, que congela lendo `monthly_income` por `membership_id` e depois apaga a renda do vínculo (U6 L581-710). Com renda por pessoa, o congelamento não acharia mais a pessoa depois do `end_membership`, e apagar a renda passaria a destruir dado que é da pessoa, não do organizador. Essa ordem precisa ser redesenhada.
  3. O consentimento (`CONSENT_TEXT` em `src/income-split/domain/income.ts`: "…só para calcular a divisão deste organizador") e a base legal são por organizador; levar a renda ao nível da pessoa muda a finalidade declarada e provavelmente exige nova versão dos textos legais (`src/account/legal/`), o que manda toda conta de volta para "Antes de começar".
  4. Cartão compartilhado esbarra em `card_select` (só o dono lê), na política `installment_purchase_insert` (exige cartão ativo do próprio autor com o mesmo dia de fechamento) e no gatilho `app.check_purchase_card_change` (só o dono do cartão novo troca). `installment_purchase.card_id` cai para `null` quando o dono exclui a conta (`on delete set null`), e `app.delete_my_cards_on_account_deletion` apaga os cartões na exclusão.
  5. Novos modos de "de quem é o gasto" exigem migração dos `check` em `transaction`, `recurring_series` e `installment_purchase`, de `private.split_expense_total`, `app.ensure_series_month` e `app.write_installments` (que copiam a marca), do tipo `SplitMode`, dos schemas zod, de `SplitModeSection`, da marca `split` e dos dublês em memória.
  6. O painel geral pode reaproveitar `LedgerPortV1.getMonthTotalsByOrganizer` e `MonthlyOverviewPortV1.getMonthBalances`, que já leem vários organizadores numa consulta agrupada com checagem de vínculo; a tela Início hoje é sempre de um organizador (o último usado, `getLastUsedOrganizer`).
  7. Toda migração nova roda sozinha no merge, em homologação e depois em produção, sobre dados reais; tabela nova precisa de RLS ligada e forçada (`.github/pull_request_template.md`). O CSV de exportação promete nunca levar dado de renda (`listTransactionsForExport`, FR9.1).
