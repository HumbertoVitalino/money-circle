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
- **Responsabilidade**: lançamentos **só de gasto** desde a U1 de 261206 (`validateKind`), com idempotência, data (até 12 meses à frente, `validateOccurredOn`, `DATE_WINDOW_MONTHS`), descrição, desfazer em 10 s, edição e exclusão por qualquer membro ativo; séries recorrentes (escritas pelo banco ao garantir o mês, "só este mês" ou "este e os próximos", encerrar); compras parceladas no cartão (2 a 24 parcelas, valor digitado e guardado como **total**, mês pela regra do fechamento, última parcela leva a diferença; `installment-rules.ts`); "de quem é" (`ownership`: `split`, `author`, `member`, com confirmação `pending`/`confirmed`/`refused` decidida pelo banco; `ownership.ts`, `ownership-kinds.ts`, `change-ownership.ts`, `answer-confirmation.ts`, `decide-refused.ts`), que substituiu a marca `split_mode`; lista paginada por cursor; totais do mês, por categoria, por mês, por organizador (fora pendentes e recusados); entradas da cota da pessoa (`getMyShareInputs`), gastos do mês da pessoa, listas de pendentes e recusados; primeiro e último mês com lançamento (`getTransactionMonthRange`); exportação. Implementa `LedgerPortV2` (o V1 sem renda). Reage a `OrganizerDeleted` e `MembershipEnded`.
- **Tabelas**: `transaction`, `recurring_series`, `installment_purchase` (com as colunas de "de quem é").
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `CategoriesPortV1`, `AccountPortV1.getCardClosingDay`.
- **Usado por**: IncomeSplit (`ensureMonth`), MonthlyOverview, Organizers (contagem), camada web.

### IncomeSplit

- **Local**: `src/income-split/`
- **Responsabilidade**: renda mensal **por vínculo** num organizador compartilhado com 2 ou mais membros ativos (`requireSplit`), validação (valor positivo até o máximo, mês nunca futuro), sugestão do mês anterior, consentimento na primeira renda, visibilidade (`proportion` ou `amount`), aviso de dedução com exatamente 2 membros, estados do mês (`frozen`, `missing`, `no-split`, `complete`) e seus textos, faixa de renda pendente, retirada do consentimento. Reage a `MembershipEnded` (congela) e `OrganizerDeleted` (apaga). Não tem porta pública.
- **Tabelas**: `monthly_income`, `income_sharing_settings`, `split_snapshot`, `split_snapshot_share`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `LedgerPortV1.ensureMonth`, funções `app.month_split`, `app.freeze_split_on_exit`, `app.withdraw_income_consent`, `app.delete_organizer_income_split`.
- **Usado por**: telas da Divisão, faixa de renda pendente da Início.
- **Nota de 2026-12-09**: não varrido a fundo nesta execução. A tabela `monthly_income` não existe mais no schema (a renda passou para o PersonalIncome); o IncomeSplit agora oferece uma porta usada pelo PersonalBalance (`getMyShares`, `listWaitingSplits`) e continua recusando mês futuro (`income.futureMonth` em `read-split.ts`). A faixa de renda pendente da Início saiu.

### MonthlyOverview

- **Local**: `src/monthly-overview/`
- **Responsabilidade**: resumo do mês de um organizador (desde a U4 de 261206, só "Saídas do mês", nunca entradas menos gastos), resumo com barras por categoria e janela de 6 meses, regra do mês do endereço (`resolveMonth`: mês ausente, malformado ou futuro vira o mês atual) e da seta "próximo" (`nextMonth`, hoje só usada nos testes), exportação CSV (com BOM, ordem fixa, nome de arquivo, nunca renda), totais de vários organizadores para o seletor e o topo (`getMonthExpenseTotals` com `outsideTotalCents`). Implementa `MonthlyOverviewPortV2` (o V1 fica sem uso até ser removido). Nunca lê o IncomeSplit (ADR-005).
- **Tabelas**: nenhuma própria (lê pelas portas).
- **Depende de**: `LedgerPortV2`, `CategoriesPortV1`, `OrganizersPortV1`.
- **Usado por**: Início, Resumo, Divisão (`resolveMonth`), seletor de organizador, topo do organizador, exportação.

### PersonalBalance

- **Local**: `src/personal-balance/`
- **Responsabilidade** (U4 de 261206): patrimônio inicial da pessoa (0 a R$ 99.999.999,99; mês de início fixado na primeira gravação), saldo do mês da pessoa (abertura, rendas, minha parte dos gastos, fechamento, com itens parciais enquanto uma Divisão espera), quebra por organizador e por categoria, linhas de gastos do mês, "Minha parte" de um organizador, boas-vindas adiadas. Guarda os meses passados já calculados (ADR-012, nunca o mês atual) e invalida por marca de mudança. Recusa mês futuro (`checkPanelMonth`, `checkBalanceMonth`: `month.invalid`). Implementa `PersonalBalancePortV1`, sempre só da pessoa (BR8.1). Reage a `AccountDeleted`.
- **Tabelas**: `starting_wealth`, `balance_month_summary`, `balance_month_organizer`, `balance_dirty_log` (lidas e escritas por funções restritas, por exemplo `app.set_my_starting_wealth`, `app.my_balance_summary`, `app.save_my_balance_summary`).
- **Depende de**: `LedgerPortV2` (`getMyShareInputs`, `listMyMonthExpenses`), porta do IncomeSplit (`getMyShares`, `listWaitingSplits`), porta do PersonalIncome (rendas do mês), `OrganizersPortV1`.
- **Usado por**: Painel, "Gastos do mês", Pendências, topo do organizador na Início e no Resumo, Perfil > Rendimentos (patrimônio).

### PersonalIncome

- **Local**: `src/personal-income/`
- **Responsabilidade** (U1 e U2 de 261206, só percorrido nesta execução): fontes de renda da pessoa com valor padrão por mês, início e fim, ajustes de um mês e entradas avulsas; mês de início nunca futuro (`validateStartMonth`). Reage a `AccountDeleted`.
- **Tabelas**: `income_source`, `income_source_amount`, `income_source_adjustment`, `income_one_off`.
- **Depende de**: Platform, SharedKernel.
- **Usado por**: Perfil > Rendimentos, Painel (entradas do mês), PersonalBalance.

### Web App

- **Local**: `src/app/`, `src/proxy.ts`
- **Responsabilidade**: rotas do App Router, Server Actions finas e handlers testáveis (origem, zod, `observe`, mapeamento de `Result` para `ActionResult` com textos pt-BR), composição por requisição em `_server/` (`servicesFor`, `splitDepsFor`, `*-use-cases.ts`), telas Painel, Gastos do mês, Pendências, Boas-vindas (U4 de 261206), Início, Resumo, Divisão, Membros, Edição, Perfil (Rendimentos com patrimônio, Cartões, Categorias, Recorrentes, Privacidade), autenticação, convite, "Antes de começar", saúde. O layout raiz (`src/app/layout.tsx`) carrega Fraunces e Inter por `next/font`, define o `viewport` (largura do aparelho, `themeColor` claro e escuro, sem `interactiveWidget`) e aplica o tema do cookie em `<html>`; `src/app/globals.css` importa Tailwind e os tokens. Seis telas leem o mês de `?mes=YYYY-MM` e limitam ao mês atual (ver `architecture.md`, Interação 8). O `proxy` faz correlação, origem, sessão, inatividade e aceite.
- **Depende de**: todos os módulos de domínio, Platform, UiKit.
- **Usado por**: navegador.

### UiKit

- **Local**: `src/ui-kit/`, `src/components/ui/`, `src/lib/`
- **Responsabilidade**: componentes do design system Orçabeto, conferidos em 2026-12-09 (AppShell e BrandLockup, Button, TextField, AmountField, BalanceCard, PersonBalanceCard, MonthNav, MonthlyBars, CategoryBars, TransactionRow, QuickAdd e seções, OwnershipChoice, OrganizerSwitcher, OrganizerTabs, SplitPanel e SplitConsent, MyShareList, PendingList, IncomeSourceForm, IncomeSourceList, MonthIncomeDialog, OneOffIncomeForm, StartingWealthForm, CardDialog, ConfirmDialog, DeleteAccountDialog, LegalDocumentDialog, PolicyAcceptance, ThemeSelector, Toast, States, BlockErrorBoundary; `IncomeDialog`, `PendingIncomeBanner` e `SplitModeSection` saíram com a intenção 261206), tokens CSS (`tokens.css`), contrato de pontos de extensão (contrato 8) e registros por unidade (`registrations/u1.ts` a `u7.ts`, agregados em `extension-registry.ts`). `src/components/ui/button.tsx` (shadcn) não é importado por ninguém.
- **Diálogos e folhas** (Radix `Dialog`/`AlertDialog`), posição no celular e campos:

  | Componente | Posição no celular | Altura e rolagem | Campos |
  | --- | --- | --- | --- |
  | `QuickAdd` | folha `fixed inset-x-0 bottom-0`, z 40/50 | `max-h-[100dvh] overflow-y-auto` | valor (`AmountField`, `inputMode="decimal"`), data, organizador, descrição, cartão e parcelas |
  | `IncomeSourceForm` | folha, z 60/70 | `max-h-[100dvh] overflow-y-auto` | 3 |
  | `OneOffIncomeForm` | folha, z 80/90 (sobre o `MonthIncomeDialog`) | `max-h-[100dvh] overflow-y-auto` | 3 |
  | `StartingWealthForm` | folha, z 60/70 | `max-h-[100dvh] overflow-y-auto` | 1 |
  | `MonthIncomeDialog` | folha, z 60/70 | `max-h-[90dvh]`, corpo rolável e rodapé `sticky` | valores por fonte (`autoFocus` em um campo) |
  | `CardDialog` | folha, z 60/70 (sobre o `QuickAdd`) | sem limite nem rolagem | 2 |
  | `OrganizerSwitcher` (criar organizador) | folha, z 40/50 | sem limite nem rolagem | 1 |
  | `InviteDialog` (`src/app/(app)/membros/`) | folha, z 40/50 | sem limite nem rolagem | 1 (email) |
  | `CategoryDialog` (`src/app/(app)/perfil/categorias/`) | folha, z 40/50 | sem limite nem rolagem | 1 |
  | `ConfirmDialog` (com `DeleteAccountDialog`) | centralizado `top-1/2 -translate-y-1/2` | sem limite | 1 (`TextField` "EXCLUIR") |
  | `LegalDocumentDialog`, diálogo de escopo do `EditScreen` | centralizado | `max-h-[calc(100dvh-48px)]` no legal | nenhum |

  Nenhum deles trata o teclado virtual; o fluxo e a hipótese estão em `architecture.md`, Interação 7.
- **Navegação de mês**: `MonthNav` mostra o mês e as setas; "Mês anterior" sem limite, "Próximo mês" com `aria-disabled` a partir de `currentMonth` (o mês atual de São Paulo). É o mesmo componente na Início, Resumo, Divisão, Painel e Rendimentos.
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

Desde a intenção 261206: PersonalBalance usa por porta o Ledger, o IncomeSplit, o PersonalIncome e o Organizers, e assina `AccountDeleted`, como o PersonalIncome; o MonthlyOverview e o Ledger falam pelas portas V2. Ninguém depende do PersonalBalance além da camada web.
