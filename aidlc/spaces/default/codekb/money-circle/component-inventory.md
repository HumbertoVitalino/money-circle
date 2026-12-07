# Inventário de componentes

Cada título de nível 3 abaixo é o nome exato do componente usado no bloco de escopo de `reverse-engineering-timestamp.md`.

## Componentes

### Platform

- **Local**: `src/platform/`
- **Responsabilidade**: infraestrutura transversal. `db/`: schema Drizzle de todas as tabelas, pool único (`client.ts`), caminho com a pessoa (`withPersonTransaction`), caminho sem pessoa (`withServerCall`, lista fechada de funções), erros (`SessionRevokedError`, `DatabaseUnavailableError`, `toDataAccessError`). `events/`: barramento em processo, eventos V1, registro de assinantes e catálogo AsyncAPI. `auth/`: identidade validada (`personId`, `sessionId`, email, nome) e cookies. `http/`: origem e cabeçalhos de segurança (CSP só `'self'`, exceção do `form-action` do Google). `rate-limit/`: limites de entrar, cadastrar, reenviar, convite e recuperação com chaves HMAC. `log/`: linha de log sem dados pessoais e métricas.
- **Depende de**: drizzle-orm, postgres.js, @supabase/ssr, zod; os módulos de domínio só para montar o registro de eventos.
- **Usado por**: todos os módulos e a camada web.

### SharedKernel

- **Local**: `src/shared-kernel/`
- **Responsabilidade**: `Money` em centavos inteiros (`MAX_TRANSACTION_CENTS`, `splitCents`, `splitProportionally` com `bigint`), `MonthRef`/`CivilDate` no fuso `America/Sao_Paulo`, `Result` e auxiliares (`ok`, `fail`, `notFound`, `validation`, `isUuid`), formatação BRL, leitura do valor digitado.
- **Depende de**: nada.
- **Usado por**: todos os módulos de domínio, a camada web e o UiKit.

### Account

- **Local**: `src/account/`
- **Responsabilidade**: perfil e ativação (`activate-person`), aceite versionado de política e termos (`policy-acceptance`, `legal/` com os textos `2026-12-v1`), sessão e inatividade (`session-meta`), tema, recuperação de senha e marcador de link usado, exclusão de conta tudo ou nada (`delete-account`, `redelete-accounts` para depois de uma restauração), **cartões da pessoa** (`manage-cards`, `card-repository`: nome de 1 a 40 caracteres, dia de fechamento 1 a 31, arquivar e restaurar, nunca apagar). Implementa `AccountPortV1`.
- **Tabelas**: `user_profile`, `policy_acceptance`, `account_deletion_log`, `recovery_link_use`, `card`.
- **Depende de**: Platform, SharedKernel.
- **Usado por**: Ledger (dia de fechamento do cartão), camada web; assina `AccountDeleted` ("Ledger (U4)") para apagar os cartões.

### Organizers

- **Local**: `src/organizers/`
- **Responsabilidade**: organizador pessoal e compartilhados, vínculos (papéis `owner`/`member`, estados `active`/`ended`), último organizador usado, ordem do seletor, convites (código aleatório com hash, 7 dias, cotas de envio, email por SMTP), membros, sair, remover, excluir organizador, passagem de posse. Implementa `OrganizersPortV1`. Reage a `AccountActivated` (cria o "Pessoal") e a `AccountDeleted` (apaga ou passa adiante cada organizador da pessoa e publica `OrganizerDeleted`/`MembershipEnded`).
- **Tabelas**: `organizer`, `membership`, `invitation`; `private.invite_quota`.
- **Depende de**: Platform, SharedKernel, `LedgerPortV1.countOrganizerTransactions`.
- **Usado por**: todos os módulos que exigem vínculo ativo.

### Categories

- **Local**: `src/categories/`
- **Responsabilidade**: categorias por organizador e tipo, lista padrão (10 de gasto e 5 de entrada), nomes únicos sem diferenciar maiúsculas e acentos, "Outras" fixa, arquivar e restaurar, ordem do registro rápido pelas 5 mais usadas. Implementa `CategoriesPortV1`. Reage a `OrganizerCreated` e `OrganizerDeleted`.
- **Tabelas**: `category`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, uso por categoria vindo do `LedgerPortV1.getCategoryUsage`.
- **Usado por**: Ledger, MonthlyOverview, camada web.

### Ledger

- **Local**: `src/ledger/`
- **Responsabilidade**: lançamentos (gasto ou entrada) com idempotência, data, descrição, desfazer em 10 s, edição e exclusão por qualquer membro ativo; séries recorrentes (escritas pelo banco ao garantir o mês, "só este mês" ou "este e os próximos", encerrar); compras parceladas no cartão (2 a 24 parcelas, mês pela regra do fechamento, última parcela leva a diferença); marca `split_mode` (`split` por padrão em gasto de compartilhado, `individual` a pedido); lista paginada por cursor; totais do mês, por categoria, por mês, por organizador; soma dos gastos divididos; exportação. Implementa `LedgerPortV1`. Reage a `OrganizerDeleted`.
- **Tabelas**: `transaction`, `recurring_series`, `installment_purchase`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `CategoriesPortV1`, `AccountPortV1.getCardClosingDay`.
- **Usado por**: IncomeSplit (`ensureMonth`), MonthlyOverview, Organizers (contagem), camada web.

### IncomeSplit

- **Local**: `src/income-split/`
- **Responsabilidade**: renda mensal **por vínculo** num organizador compartilhado com 2 ou mais membros ativos (`requireSplit`), validação (valor positivo até o máximo, mês nunca futuro), sugestão do mês anterior, consentimento na primeira renda, visibilidade (`proportion` ou `amount`), aviso de dedução com exatamente 2 membros, estados do mês (`frozen`, `missing`, `no-split`, `complete`) e seus textos, faixa de renda pendente, retirada do consentimento. Reage a `MembershipEnded` (congela) e `OrganizerDeleted` (apaga). Não tem porta pública.
- **Tabelas**: `monthly_income`, `income_sharing_settings`, `split_snapshot`, `split_snapshot_share`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `LedgerPortV1.ensureMonth`, funções `app.month_split`, `app.freeze_split_on_exit`, `app.withdraw_income_consent`, `app.delete_organizer_income_split`.
- **Usado por**: telas da Divisão, faixa de renda pendente da Início.

### MonthlyOverview

- **Local**: `src/monthly-overview/`
- **Responsabilidade**: saldo do mês de um organizador (BalanceCard: entradas menos gastos dos lançamentos), resumo com barras por categoria e janela de 6 meses, navegação de mês, exportação CSV (com BOM, ordem fixa, nome de arquivo, nunca renda), saldos de vários organizadores para o seletor. Implementa `MonthlyOverviewPortV1`. Nunca lê o IncomeSplit (ADR-005).
- **Tabelas**: nenhuma própria (lê pelas portas).
- **Depende de**: `LedgerPortV1`, `CategoriesPortV1`, `OrganizersPortV1`.
- **Usado por**: Início, Resumo, seletor de organizador, exportação.

### Web App

- **Local**: `src/app/`, `src/proxy.ts`
- **Responsabilidade**: rotas do App Router, Server Actions finas e handlers testáveis (origem, zod, `observe`, mapeamento de `Result` para `ActionResult` com textos pt-BR), composição por requisição em `_server/` (`servicesFor`, `splitDepsFor`, `*-use-cases.ts`), telas Início, Resumo, Divisão, Membros, Edição, Perfil (Cartões, Categorias, Recorrentes, Privacidade), autenticação, convite, "Antes de começar", saúde. O `proxy` faz correlação, origem, sessão, inatividade e aceite.
- **Depende de**: todos os módulos de domínio, Platform, UiKit.
- **Usado por**: navegador.

### UiKit

- **Local**: `src/ui-kit/`, `src/components/ui/`, `src/lib/`
- **Responsabilidade**: componentes do design system Orçabeto (AppShell, Button, TextField, AmountField, BalanceCard, MonthNav, MonthlyBars, CategoryBars, TransactionRow, QuickAdd e seções, OrganizerSwitcher, OrganizerTabs, SplitModeSection, SplitPanel, IncomeDialog, PendingIncomeBanner, CardDialog, ConfirmDialog, DeleteAccountDialog, LegalDocumentDialog, PolicyAcceptance, ThemeSelector, Toast, States), tokens CSS, contrato de pontos de extensão (contrato 8) e registros por unidade (`registrations/u1.ts` a `u7.ts`, agregados em `extension-registry.ts`).
- **Depende de**: React, radix-ui, lucide-react, Tailwind, SharedKernel; tipos de alguns módulos.
- **Usado por**: Web App.

### Database

- **Local**: `supabase/migrations/`, `supabase/config.jsonc`, `supabase/templates/`
- **Responsabilidade**: schemas `app` (dados do produto) e `private` (limitador, métricas, cotas de convite, registro das tarefas), papel `app_server`, RLS ligada e forçada em toda tabela, privilégios por coluna, funções restritas, gatilhos, pg_cron (quatro tarefas diárias em UTC). Cada unidade tem uma migração gerada pelo drizzle-kit e uma `*_security.sql` escrita à mão. Postgres 17.
- **Depende de**: Supabase (Auth, `auth.users`, `auth.sessions`).
- **Usado por**: Platform (os dois caminhos), integração, `deliver.yml`.

### Testing Support

- **Local**: `src/testing/`, `src/platform/db/testing/`, `tests/`, `e2e/`
- **Responsabilidade**: dublês em memória de todos os repositórios e das funções SQL (`in-memory.ts`), harnesses por área (ativação, organizadores, lançamentos, divisão), Postgres falso para o caminho sem pessoa; suítes de integração por unidade contra o Supabase local (RLS, funções, concorrência, eventos, migrações, exclusão e restauração); suítes ponta a ponta por unidade (fluxos, acessibilidade com axe, teclado, desempenho) e a conferência de homologação.
- **Depende de**: Vitest, Testing Library, Playwright, Supabase local.
- **Usado por**: `npm run verify`, CI.

### Operations Scripts

- **Local**: `scripts/`, `docs/operacao/`
- **Responsabilidade**: `local-env.mjs` (`.env.local` e senha do `app_server` locais), `verify.mjs` (sete etapas de qualidade em ordem), `check-auth-config.mjs` e `apply-auth-config.mjs` (configuração do Auth pela Management API), `backup.sh` (backup criptografado da produção na máquina da pessoa), `ops-redelete.ts` (reexclui contas depois de uma restauração), `seed-demo.mjs` (conta demo só local, ainda não versionado), e os guias de operação.
- **Depende de**: Node 24, Supabase CLI, openssl, pg_dump.
- **Usado por**: pessoa operadora, CI e `deliver.yml`.

### CI/CD Pipelines

- **Local**: `.github/workflows/`, `.github/pull_request_template.md`, `vercel.json`
- **Responsabilidade**: `ci.yml` em todo PR para `develop` e `main` (auditoria de dependências de produção, Supabase local, `npm run verify`, gitleaks, variáveis privadas fora do pacote do navegador); `deliver.yml` em push para `develop` (homologação) e `main` (produção): migrar, publicar e conferir; `auth-config.yml` semanal para a deriva do Auth.
- **Depende de**: GitHub Actions, ambientes `homologacao` e `producao`, Vercel CLI, Supabase CLI.
- **Usado por**: fluxo de entrega (branch curta → `develop` → `main`).

## Matriz de dependências entre componentes de domínio

| De ↓ / Para → | Organizers | Categories | Ledger | Account | IncomeSplit | MonthlyOverview |
| --- | --- | --- | --- | --- | --- | --- |
| Organizers | — | evento | porta (contagem), evento | — | evento | — |
| Categories | porta | — | porta (uso) | — | — | — |
| Ledger | porta | porta | — | porta (cartão) | — | — |
| Account | evento | — | — | evento (cartões, para si) | — | — |
| IncomeSplit | porta | — | porta (`ensureMonth`) | — | — | — |
| MonthlyOverview | porta | porta | porta | — | nunca | — |

"evento" indica que o componente publica um evento que o outro assina.
