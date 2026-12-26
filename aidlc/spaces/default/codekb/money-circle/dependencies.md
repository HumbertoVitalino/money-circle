# Dependências

## Dependências externas de produção

As versões estão em `technology-stack.md`; aqui fica o papel de cada uma e o ponto do código em que entra.

| Pacote | Entra por | Observação |
| --- | --- | --- |
| next | toda a camada `src/app`, `src/proxy.ts`, `next.config.ts` | a versão 16 renomeou `middleware` para `proxy` |
| react, react-dom | `src/app`, `src/ui-kit` | componentes de cliente marcados com `"use client"` |
| drizzle-orm | `src/platform/db/schema.ts`, `client.ts`, repositórios | só os repositórios e os dois caminhos tocam o banco |
| postgres | `src/platform/db/client.ts` | ESLint proíbe importar fora de `person-transaction.ts` e `server-call.ts` |
| @supabase/ssr, @supabase/supabase-js | `src/platform/auth/*`, fluxos de `src/app/(auth)` e `src/app/auth` | o navegador não fala com o Supabase |
| zod | handlers de `src/app`, `src/income-split/infrastructure/split-repository.ts` | validação de entrada e da resposta jsonb |
| nodemailer | `src/organizers/infrastructure/invitation-mailer.ts`, `src/app/api/saude/email` | SMTP com tempo limite de envio |
| radix-ui, lucide-react, tailwindcss, tw-animate-css, class-variance-authority, cn | `src/ui-kit`, `src/components/ui`, `src/lib/utils.ts` | apresentação |

A CI roda `npm audit --omit=dev --audit-level=high`: vulnerabilidade alta ou crítica em dependência de produção bloqueia o merge.

## Dependências de plataforma

- **Supabase Auth**: `auth.users` (só `app.user_profile` pode referenciá-la; a migração U7 confere isso no catálogo), `auth.sessions` (sessão viva conferida em cada transação), `auth.identities`. Configuração versionada em `supabase/config.jsonc` e aplicada nos ambientes por `scripts/apply-auth-config.mjs`.
- **Funções do Postgres do Supabase**: `auth.uid()` lê os claims locais da transação; `pg_cron` no schema `extensions`.
- **Vercel**: região `gru1`; variáveis de ambiente por ambiente (Preview e Production).
- **Brevo**: SMTP com cota diária; convites limitados a 100 por dia na aplicação inteira (`private.take_invite_quota`).
- **Google Fonts, só no build** (verificado em 2026-12-11): `next/font/google` baixa Fraunces e Inter durante `next build`; em execução, o navegador só pede as fontes à própria aplicação. Nota de 2026-12-16: as famílias baixadas agora são Shantell Sans e Atkinson Hyperlegible Next.
- **Serviços de navegador de terceiros** (2026-12-11): nenhum. A CSP de `src/platform/http/security-headers.ts` só aceita a própria origem (com a exceção do `form-action` do Google e do Supabase do ambiente); qualquer serviço externo novo numa página (análise de visitas, pagamento, captação, vídeo, chat) passa a depender de uma mudança nessa política, só na diretiva necessária e com teste (ver `architecture.md`, "Superfície pública e CSP").
- **Navegador do celular** (2026-12-16): o comportamento do teclado virtual depende do navegador (`interactive-widget`, `visualViewport`, o seletor nativo de `<input type="date">`); a aplicação não usa biblioteca de terceiros para folha, teclado ou data. Ver `technology-stack.md`, "Teclado virtual e viewport".

## Dependências internas entre módulos

```mermaid
flowchart LR
  App["src/app"] --> Server["src/app/_server"]
  Server --> Account
  Server --> Organizers
  Server --> Categories
  Server --> Ledger
  Server --> IncomeSplit["income-split"]
  Server --> Overview["monthly-overview"]
  Server --> PB["personal-balance"]
  Server --> PI["personal-income"]
  Server --> Cards["cards"]
  PB --> Ledger
  PB --> IncomeSplit
  PB --> PI
  PB --> Organizers
  UiKit -.->|so domain e contracts| Ledger
  UiKit -.->|so domain e contracts| Cards
  Ledger --> Organizers
  Ledger --> Categories
  Ledger --> Cards
  Cards -.->|regra do fechamento| Ledger
  Categories --> Organizers
  IncomeSplit --> Organizers
  IncomeSplit --> Ledger
  Overview --> Ledger
  Overview --> Categories
  Overview --> Organizers
  Organizers --> Ledger
  Account --> Platform
  Organizers --> Platform
  Categories --> Platform
  Ledger --> Platform
  IncomeSplit --> Platform
  Cards --> Platform
  Platform --> SK["shared-kernel"]
  App --> UiKit["ui-kit"]
  UiKit --> SK
```

<!-- Text fallback: src/app chama _server, que monta Account, Organizers, Categories, Ledger, IncomeSplit, MonthlyOverview, PersonalBalance, PersonalIncome e Cards; PersonalBalance usa Ledger, IncomeSplit, PersonalIncome e Organizers; Ledger usa Organizers, Categories e Cards; Cards usa só uma função pura do Ledger; Categories, IncomeSplit e MonthlyOverview usam Organizers e Ledger conforme o desenho; os módulos usam Platform, que usa o SharedKernel; src/app usa o UiKit, que usa o SharedKernel e só domain e contracts de Ledger e Cards. Savings e Benefits (U6 e U7 de 261206) não estão no desenho. -->

Texto alternativo: `src/app` chama a composição `_server`, que monta Account, Organizers, Categories, Ledger, IncomeSplit e MonthlyOverview. Ledger depende das portas de Organizers, Categories e Account; Categories depende de Organizers; IncomeSplit depende de Organizers e Ledger; MonthlyOverview depende de Ledger, Categories e Organizers; Organizers usa a contagem de lançamentos do Ledger. Todos usam Platform, que usa o SharedKernel; a UI usa o UiKit. Desde a intenção 261206, a composição também monta PersonalBalance e PersonalIncome; o PersonalBalance usa as portas do Ledger, do IncomeSplit, do PersonalIncome e do Organizers. O UiKit importa, além do SharedKernel, só funções puras e tipos de outros módulos (linha pontilhada): `@/ledger/domain` (5 importações, por exemplo `ownership` no `QuickAdd`), `@/income-split/domain` (3), `@/account/legal` e `@/account/domain`, `@/personal-income/contracts` e `@/organizers/domain`; a Início importa `installment-rules` para a prévia das parcelas. Desde a U5 de 261206 (verificado em 2026-12-09): a composição monta o Cards; o Ledger pede a ele o dia de fechamento (em vez do Account); o Cards importa `firstInstallmentMonth` do domínio do Ledger (linha pontilhada, só função pura); o UiKit importa `@/cards/domain/invoice-month` no `QuickAdd` (prévia "Entra na fatura de [mês]") e os tipos de `@/cards/contracts/cards-port.v1` no `CardList` e no `InvoiceSummary`. Nota de 2026-12-11: as U6 e U7 de 261206 acrescentaram os módulos `src/savings/` (`SavingsPortV1`) e `src/benefits/` (`BenefitsPortV1`), lidos pela camada web (`/investimentos`, `/vr-va`, blocos do Painel, "Pago com" do `QuickAdd` pelo `PaidWithField`); as dependências deles com os outros módulos só foram percorridas, não desenhadas.

Regras de dependência observadas:

- Um módulo importa de outro **apenas** o contrato (`contracts/*.v1.ts`) ou, no caso de portas parciais da primeira entrega, o tipo `*PortU1` de `application/*-port.ts`; nunca o repositório ou a tabela do outro.
- `src/platform/events/registry.ts` é o único ponto que importa reações (`on-*.ts`) e repositórios de vários módulos, para montar as assinaturas.
- `src/app/_server/income-split-deps.ts` importa `Services` só como tipo, para que as composições de U6 e da Início não se importem em tempo de execução; `src/app/_server/personal-balance-deps.ts` segue a mesma regra para as portas do saldo da pessoa (U4 de 261206).
- A regra "nunca mês futuro" não tem dono único: está no MonthlyOverview (`resolveMonth`), no UiKit (`MonthNav`), no PersonalBalance (`checkPanelMonth`, `checkBalanceMonth`), no IncomeSplit (`income.futureMonth`), na camada web (`panelMonthOf`, `entriesMonthOf`) e no banco (`app.ensure_series_month` só garante até 12 meses à frente). Quem mudar o limite toca esses donos; ver `architecture.md`, Interação 8.
- A regra "em que mês um gasto conta" (2026-12-09) também tem vários donos: o domínio do Cards (`invoiceMonth`, `countingMonth`), o domínio do Ledger (`firstInstallmentMonth`, de que o Cards depende), o banco (`app.invoice_month`, o gatilho `app.transaction_card_guard` e a coluna `counting_month`, que os leitores de mês usam), e a "fatura atual" de `app.my_cards` (mês do calendário). A tela que registra não recebe nenhum desses meses (`toItems`); ver `architecture.md`, Interação 9.
- A única leitura cruzada de tabelas é feita pelas políticas RLS e pelas funções restritas no banco (por exemplo, `app.is_active_member` lê `membership`; `app.month_split` lê `membership`, `monthly_income`, `income_sharing_settings` e, por `private.split_expense_total`, `transaction`). Nota de 2026-12-09: `monthly_income` não existe mais no schema Drizzle (`src/platform/db/schema.ts`); a renda veio para `income_source`, `income_source_amount`, `income_source_adjustment` e `income_one_off` (PersonalIncome), e o saldo da pessoa usa `starting_wealth` e `balance_month_*`. As funções SQL e as chaves estrangeiras abaixo não foram revarridas.
- Não há dependência circular entre módulos de domínio em tempo de execução: Organizers ↔ Ledger se resolve porque Organizers recebe só `countOrganizerTransactions` por injeção e Ledger recebe `OrganizersPortV1` por injeção. Cards ↔ Ledger: o Cards importa só uma função pura do domínio do Ledger, e o Ledger recebe o dia de fechamento por injeção.
- **Quem lê o catálogo legal** (verificado em 2026-12-11): `src/proxy.ts` (`currentVersions`, a cada sessão sem cookie `session_meta` válido), `src/app/(auth)/auth-handlers.ts` (aceite do cadastro e destino depois de entrar), as páginas públicas pelos carregadores de `src/app/_server/legal-documents.ts`, o `PolicyAcceptance` do UiKit (só o tipo `LegalBlock`) e a semente de homologação (`scripts/seed-reference-versions.mjs`, conferida por `seed-versions.test.ts`). Uma versão nova de um texto alcança todos esses pontos pelo catálogo; o `next.config.ts` leva os `.md` ao pacote do servidor (`outputFileTracingIncludes`).
- **A data máxima de um gasto tem três donos** (2026-12-16): o domínio do Ledger (`validateOccurredOn`, `DATE_WINDOW_MONTHS`), `maxDate` no `QuickAdd` (L198 a L200) e `maxDate` no `EditScreen` (L191 a L193). Os outros campos de data têm limites próprios (lista em `component-inventory.md`, UiKit, "Campos de data"). Nota de 2026-12-20: os três donos continuam depois do `DateField`, que recebe o limite de cada tela.
- **De que o primeiro uso e o convite dependem** (verificado em 2026-12-20, intenção 261220-guided-onboarding):
  - `AccountActivated` → Organizers (cria o "Pessoal") → Categories, na mesma transação da ativação; uma falha desfaz tudo e a Início oferece "Tentar de novo".
  - A regra das boas-vindas junta três módulos na composição (`src/app/_server/personal-balance-use-cases.ts` L162 a L180): PersonalIncome (tem fonte), PersonalBalance (tem patrimônio) e Account (marca de "Fazer depois"). Um guia que inclua organizador e convite acrescenta o Organizers, e o Divisão, o IncomeSplit.
  - O cookie `invite_code` é escrito só por `convite/[codigo]/route.ts` (para onde a confirmação do cadastro com convite também manda) e lido só por `(auth)/actions.ts`, `InviteBanner` e `convite/`; nem o Google nem "Antes de começar" dependem dele (dívida 34 de `code-quality-assessment.md`).
  - O convite depende do Brevo: sem SMTP, o convite fica criado e a tela oferece "Reenviar", sem outro canal.

## Dependências da folha comum e do teclado (verificado em 2026-12-16, intenção 261215-keyboard-and-date)

```mermaid
flowchart TD
  Layout["src/app/layout.tsx"] --> VF["ui-kit ViewportFit"]
  Layout --> VP["generateViewport interactiveWidget resizes-content"]
  VF -->|escreve --app-vh e chama scrollIntoView| Html["html e campos focados em role=dialog"]
  Globals["src/app/globals.css"] -->|sheet-fit le --app-vh| Sheet["ui-kit Sheet"]
  Globals -->|motion-sheet e motion-overlay| Sheet
  Tokens["src/ui-kit/tokens.css"] -->|--layer-sheet e --motion-*| Sheet
  Sheet --> Radix["radix-ui Dialog"]
  Sheet --> Btn["ui-kit Button e Icon"]
  QA["ui-kit QuickAdd"] --> Sheet
  QA --> AF["ui-kit AmountField"]
  QA --> GBD["TransactionRow group-by-day dayLabel"]
  QA --> MR["shared-kernel month-ref"]
  Others["mais 12 folhas: CardDialog, CardShareDialog, IncomeSourceForm, MonthIncomeDialog, OneOffIncomeForm, OrganizerSwitcher, StartingWealthForm, SavingsDialogs, BenefitsDialogs, InviteDialog, CategoryDialog, EditScreen"] --> Sheet
  Home["inicio HomeScreen"] -->|next/dynamic| QA
  Panel["painel PanelQuickAdd"] -->|next/dynamic| QA
```

<!-- Text fallback: o layout raiz monta o ViewportFit e define o viewport com interactiveWidget resizes-content; o ViewportFit escreve --app-vh em html e rola o campo focado dentro de um diálogo; globals.css dá ao Sheet a utilidade sheet-fit (que lê --app-vh) e o movimento; tokens.css dá a camada e as durações; o Sheet usa o Dialog do Radix, o Button e o Icon; o QuickAdd usa o Sheet, o AmountField, o dayLabel de group-by-day e o month-ref do SharedKernel; outras 12 folhas usam o mesmo Sheet; a Início e o Painel carregam o QuickAdd por next/dynamic. -->

Texto alternativo e detalhes:

- **Quem usa o `Sheet`**: 13 arquivos importam `@/ui-kit/Sheet/Sheet` (busca de 2026-12-16): `QuickAdd`, `CardDialog`, `CardShareDialog`, `IncomeSourceForm`, `MonthIncomeDialog`, `OneOffIncomeForm`, `OrganizerSwitcher`, `StartingWealthForm` (em `src/ui-kit/`), e `SavingsDialogs`, `BenefitsDialogs`, `InviteDialog`, `CategoryDialog` e `EditScreen` (em `src/app/(app)/`). Mudar a posição, o foco inicial ou a rolagem do `Sheet` muda todas elas de uma vez.
- **Quem usa o `ViewportFit`**: só o layout raiz, uma vez, para toda página; ele age em qualquer `role="dialog"` ou `role="alertdialog"`, inclusive o `ConfirmDialog` e o `LegalDocumentDialog`, que não usam o `Sheet`.
- **Quem lê `--app-vh`**: só a utilidade `sheet-fit` e a altura máxima do `Sheet` a partir de 768 px (`md:max-h-[calc(var(--app-vh,100dvh)_-_48px)]`).
- **Data do registro rápido**: o rótulo "Hoje", "Ontem" ou "dd/mm" vem de `dayLabel` (`src/ui-kit/TransactionRow/group-by-day.ts` L10 a L14); a data inicial e o limite vêm de `month-ref` do SharedKernel (`addMonths`, `monthOfDate`, `dayOfDate`, `dateInMonth`) e das props `today` e `defaultDate` que a Início e o Painel passam.
- **Nota de 2026-12-20** (commit `d290546`): o `ViewportFit` não chama mais `scrollIntoView` e publica também `--keyboard-inset`, que só `sheet-fit` lê; o `QuickAdd`, o `EditScreen`, o `InvoiceRecordForm`, o `OneOffIncomeForm`, o `SavingsDialogs` e o `BenefitsDialogs` dependem do `DateField`, e nenhum componente usa mais `dayLabel` para a data do registro rápido (o rótulo vem de `DateField/date-shortcuts.ts`).

## Dependências da camada visual (verificado em 2026-12-14, intenção 261214-brand-identity)

Quem lê o quê na aparência do produto, nas pastas lidas a fundo (`src/ui-kit/`, `src/app/`, `design-system/`).

```mermaid
flowchart TD
  Tokens["src/ui-kit/tokens.css"] --> Globals["src/app/globals.css"]
  TwAnimate["tw-animate-css"] --> Globals
  Shadcn["shadcn/tailwind.css"] --> Globals
  Globals --> RootLayout["src/app/layout.tsx"]
  Fonts["next/font/google"] --> RootLayout
  Theme["src/account/domain/theme.ts"] --> RootLayout
  Theme --> ThemeSelector["ui-kit ThemeSelector"]
  Theme --> ProfilePage["perfil page e account-actions"]
  Consent["src/account/domain/cookie-consent.ts"] --> RootLayout
  Consent --> CookieNotice["ui-kit CookieNotice"]
  RootLayout --> Pages["paginas e componentes"]
  Pages --> UiKitComp["componentes do ui-kit"]
  UiKitComp --> Radix["radix-ui"]
  UiKitComp --> Lucide["lucide-react"]
  UiKitComp --> Cva["class-variance-authority"]
  Landing["src/app/_landing"] --> NextImage["next/image e screens/*.png"]
  OgImage["src/app/opengraph-image.tsx"] --> NextOg["next/og"]
  OgImage --> LandingContent["_landing/landing-content.ts"]
  Proto["design-system/Orcabeto"] -.->|so origem historica| Tokens
```

<!-- Text fallback: src/ui-kit/tokens.css, tw-animate-css e shadcn/tailwind.css entram em src/app/globals.css, importado pelo layout raiz; o layout raiz também usa next/font/google, theme.ts e cookie-consent.ts; theme.ts é lido também pelo ThemeSelector e pela página e ações do Perfil; cookie-consent.ts também pelo CookieNotice; as páginas usam os componentes do ui-kit, que usam radix-ui, lucide-react e class-variance-authority; a apresentação usa next/image e as capturas PNG; a imagem de compartilhamento usa next/og e os textos de landing-content.ts; o protótipo design-system/Orçabeto é só origem histórica, sem import. -->

Texto alternativo e detalhes:

- **Cor**: `src/ui-kit/tokens.css` é a única fonte das cores semânticas; `src/app/globals.css` importa o arquivo e expõe cada token como classe do Tailwind (`@theme inline`); componentes e páginas usam as classes. Quem lê os tokens crus ou cores fixas fora desse caminho está em `technology-stack.md` (Tokens e temas, "Exceções"). `tokens.test.ts` lê o próprio `tokens.css` como texto e confere valores, contraste e a ausência dos verdes antigos em `src/` e em `supabase/templates/`.
- **Fontes**: `next/font/google` em `src/app/layout.tsx` gera `--font-fraunces` e `--font-inter`; `globals.css` liga essas variáveis a `--font-display` e `--font-sans`; os componentes só usam as classes `font-display` e `font-sans`. `opengraph-image.tsx` não usa nenhuma das duas (fonte embutida do `next/og`).
- **Tema**: `src/account/domain/theme.ts` é lido por `src/app/layout.tsx` (classe de `<html>`), por `src/app/(app)/perfil/page.tsx` (valor inicial), pelo `ThemeSelector` (opções e rótulos) e por `handleSetTheme` (`src/app/(app)/perfil/account-handlers.ts`), chamado por `setThemeAction` em `src/app/(app)/perfil/account-actions.ts`. O CSS depende só das classes `.light` e `.dark` (`tokens.css` e o `@custom-variant dark` de `globals.css`); nenhum componente lê o tema em JavaScript, além do próprio `ThemeSelector`.
- **Aviso de cookies**: `src/account/domain/cookie-consent.ts` → layout raiz (decide se monta) e `CookieNotice` (texto e categorias); o `CookieNotice` publica `--cookie-notice-offset`, somado em `--bottom-nav-offset`, de que dependem `AppShell`, `BottomNav`, `Toast`, o (+) da Início e do Painel e o espaço de baixo da apresentação.
- **Marca**: o `BrandLockup` (em `src/ui-kit/AppShell/AppShell.tsx`) é importado pelo layout `(auth)`, pelas páginas `antes-de-comecar`, `auth/recuperar`, `boas-vindas`, `convite`, `nova-senha`, por `LegalPage.tsx`, pelo Painel e pela apresentação (`LandingPage.tsx`, que o passa ao `LandingHeader` e o repete no rodapé). `icon.svg` e `opengraph-image.tsx` repetem o desenho sem importar o `BrandLockup`.
- **Ícones**: `lucide-react` em 23 arquivos de `src/ui-kit/` e `src/app/`, sem contar testes (contagem de 2026-12-14); `TransactionRow/category-icon.tsx` liga o nome de cada categoria padrão a um ícone.
- **Capturas da apresentação**: `src/app/_landing/screens.ts` importa os quatro PNG de `screens/`, que dependem da aparência atual do produto e de `e2e/screenshots/landing-screens.spec.ts` para serem refeitos.
- **Protótipo**: nenhum arquivo de `src/` importa nada de `design-system/`; o cabeçalho de `tokens.css` e o comentário do `BrandLockup` só citam o protótipo como origem.

Nota de 2026-12-16: `globals.css` importa também `../ui-kit/BrandMascot/mascot.css`; as fontes são `--font-shantell` e `--font-atkinson` (ver `technology-stack.md`, nota de 2026-12-16); `design-system/` só tem o `README.md` que a declara obsoleta, sem nenhum arquivo que o código pudesse importar.

## Dependências de dados (chaves estrangeiras relevantes)

| Tabela | Aponta para | Como |
| --- | --- | --- |
| `user_profile` | `auth.users` | `person_id` (única referência a `auth.users`) |
| `card`, `policy_acceptance` | `user_profile` | `person_id` |
| `organizer` | `user_profile` | `personal_owner_id` (só no pessoal, único) |
| `membership` | `organizer`, `user_profile` | `organizer_id`; `person_id` zerado ao terminar |
| `invitation` | `membership` | `(organizer_id, invited_by_membership_id)` composta |
| `category` | `organizer` | `organizer_id` |
| `transaction`, `recurring_series`, `installment_purchase` | `category`, `membership` | `(organizer_id, category_id, kind)` e `(organizer_id, author_membership_id)` compostas |
| `transaction` | `recurring_series`, `installment_purchase` | `(organizer_id, recurring_series_id)` e `(organizer_id, installment_purchase_id)` compostas |
| `installment_purchase` | `card` | `card_id`, `on delete set null` |
| `monthly_income`, `income_sharing_settings` | `membership` | `(organizer_id, membership_id)` composta |
| `split_snapshot` | `membership` | `(organizer_id, reason_membership_id)` composta |
| `split_snapshot_share` | `split_snapshot`, `membership` | `snapshot_id`, `membership_id` |

As chaves de categoria em `transaction`, `recurring_series` e `installment_purchase` são `deferrable initially immediate`, para que a limpeza de `OrganizerDeleted` apague as categorias antes dos lançamentos.

Acrescentado pela U5 de 261206 (visto por cima em 2026-12-09, sem conferir cada chave): `transaction.card_id` (com `closing_day_used`, `invoice_month` e `counting_month`, índice `transaction_card_month_idx` e `transaction_counting_month_list_idx`), `card_share` (dona e convidado), `invoice_payment` e `invoice_transfer` por `(card_id, invoice_month)`.

## Dados do funil (verificado em 2026-12-13, intenção 261213-pre-release-admin)

Onde cada etapa do funil pedido aparece hoje, lido nas migrações U1, U3 e U7 de 261127 (e `card_share` da U5 de 261206, por cima). Todas as tabelas de `app` têm RLS ligada e forçada por pessoa ou por organizador; `app_server` não tem privilégio nelas; só o dono do banco ou uma função `SECURITY DEFINER` lê linhas de várias pessoas.

| Etapa | Onde está | Colunas de data e filtro | O que apaga o passado |
| --- | --- | --- | --- |
| Cadastro enviado | `auth.users` (Supabase Auth) | `created_at` | `private.cleanup_unactivated_users` (06:30 UTC) apaga quem não ativou em 7 dias; a exclusão de conta apaga a linha |
| Conta ativada | `app.user_profile` | `created_at`, `activated_at`; escrita na primeira entrada válida, junto do aceite (`activate-person.ts`) | exclusão de conta (`app.delete_my_account`) apaga a linha; `app.account_deletion_log` guarda só `person_id` e `deleted_at`, limpa por `private.purge_deletion_log` |
| Aceite da política e dos termos | `app.policy_acceptance` | `accepted_at`, `channel` (`signup-form` ou `before-you-start`), `policy_version`, `terms_version`; única por pessoa e par de versões | exclusão de conta apaga todas as linhas da pessoa |
| Organizador compartilhado criado | `app.organizer` | `kind = 'shared'`, `created_at` (a dona entra como `membership` `owner` no mesmo instante, `app.create_shared_organizer`) | `app.delete_organizer` e a exclusão da conta da única dona apagam o organizador |
| Convite enviado | `app.invitation` (`sent_at`, `created_at`, `expires_at` de 7 dias); `private.invite_quota` com `kind = 'app'` conta os emails do dia | — | a linha some ao ser aceita, ao vencer (na próxima tentativa ou na tela de membros, BR10.8), ao ser cancelada ou com o organizador |
| Convite aceito | não há registro próprio: `app.accept_invitation` insere `app.membership` (`role = 'member'`, `status = 'active'`, `joined_at = now()`) e apaga o convite | `membership.joined_at` de vínculo `member` em organizador `shared` | `app.end_membership` zera `person_id`, `display_name` e `last_used_at` (o vínculo fica, com `ended_at`); a passagem de posse pode trocar o `role` para `owner` |
| Primeiro gasto | `app.transaction` | `kind = 'expense'`, `created_at`, autor por `author_membership_id` → `membership.person_id` | lançamento excluído some; vínculo encerrado perde a pessoa; ocorrências recorrentes e parcelas são escritas pelo banco com `created_at` do momento em que foram geradas |
| Cartão compartilhado (fora do funil pedido) | `app.card_share` | `invited_at`, `answered_at`, `status` | — |

Consequência: contar hoje "quantos por dia" nas tabelas vivas dá o retrato do que sobrou, não a história; um agregado diário guardado no dia (sem pessoa, só números) preserva a série. O único precedente de registro diário sem pessoa é `private.job_run_log`, escrito pelas tarefas do `pg_cron` (`supabase/migrations/20261204011300_u7_account_security.sql`).

## Ordem exigida entre reações (contrato de eventos)

- `OrganizerDeleted`: Categories (U2) → Ledger (U4) → IncomeSplit (U6), publicado enquanto quem chama ainda é dono ativo e **antes** de apagar vínculos e organizador (as rendas e cotas congeladas apontam para os vínculos).
- `AccountDeleted`: Organizers (U3) → cartões ("Ledger (U4)"); Organizers marca `app.account_deleting = on` na transação, o que libera `delete_sole_organizer_on_account_deletion`, o esvaziamento de `installment_purchase.card_id` e `delete_my_account`.
- `MembershipEnded`: só IncomeSplit (U6), na mesma transação em que `app.end_membership` encerrou o vínculo (`ended_at = now()`). Nota de 2026-12-09: desde a U5 o Cards também assina `MembershipEnded` e `AccountDeleted`; a ordem entre assinantes não foi revarrida.
