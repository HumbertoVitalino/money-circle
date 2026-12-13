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
- **Google Fonts, só no build** (verificado em 2026-12-11): `next/font/google` baixa Fraunces e Inter durante `next build`; em execução, o navegador só pede as fontes à própria aplicação.
- **Serviços de navegador de terceiros** (2026-12-11): nenhum. A CSP de `src/platform/http/security-headers.ts` só aceita a própria origem (com a exceção do `form-action` do Google e do Supabase do ambiente); qualquer serviço externo novo numa página (análise de visitas, pagamento, captação, vídeo, chat) passa a depender de uma mudança nessa política, só na diretiva necessária e com teste (ver `architecture.md`, "Superfície pública e CSP").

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

## Ordem exigida entre reações (contrato de eventos)

- `OrganizerDeleted`: Categories (U2) → Ledger (U4) → IncomeSplit (U6), publicado enquanto quem chama ainda é dono ativo e **antes** de apagar vínculos e organizador (as rendas e cotas congeladas apontam para os vínculos).
- `AccountDeleted`: Organizers (U3) → cartões ("Ledger (U4)"); Organizers marca `app.account_deleting = on` na transação, o que libera `delete_sole_organizer_on_account_deletion`, o esvaziamento de `installment_purchase.card_id` e `delete_my_account`.
- `MembershipEnded`: só IncomeSplit (U6), na mesma transação em que `app.end_membership` encerrou o vínculo (`ended_at = now()`). Nota de 2026-12-09: desde a U5 o Cards também assina `MembershipEnded` e `AccountDeleted`; a ordem entre assinantes não foi revarrida.
