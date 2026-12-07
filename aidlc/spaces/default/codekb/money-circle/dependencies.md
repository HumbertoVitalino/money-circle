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
  Ledger --> Organizers
  Ledger --> Categories
  Ledger --> Account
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
  Platform --> SK["shared-kernel"]
  App --> UiKit["ui-kit"]
  UiKit --> SK
```

Texto alternativo: `src/app` chama a composição `_server`, que monta Account, Organizers, Categories, Ledger, IncomeSplit e MonthlyOverview. Ledger depende das portas de Organizers, Categories e Account; Categories depende de Organizers; IncomeSplit depende de Organizers e Ledger; MonthlyOverview depende de Ledger, Categories e Organizers; Organizers usa a contagem de lançamentos do Ledger. Todos usam Platform, que usa o SharedKernel; a UI usa o UiKit.

Regras de dependência observadas:

- Um módulo importa de outro **apenas** o contrato (`contracts/*.v1.ts`) ou, no caso de portas parciais da primeira entrega, o tipo `*PortU1` de `application/*-port.ts`; nunca o repositório ou a tabela do outro.
- `src/platform/events/registry.ts` é o único ponto que importa reações (`on-*.ts`) e repositórios de vários módulos, para montar as assinaturas.
- `src/app/_server/income-split-deps.ts` importa `Services` só como tipo, para que as composições de U6 e da Início não se importem em tempo de execução.
- A única leitura cruzada de tabelas é feita pelas políticas RLS e pelas funções restritas no banco (por exemplo, `app.is_active_member` lê `membership`; `app.month_split` lê `membership`, `monthly_income`, `income_sharing_settings` e, por `private.split_expense_total`, `transaction`).
- Não há dependência circular entre módulos de domínio em tempo de execução: Organizers ↔ Ledger se resolve porque Organizers recebe só `countOrganizerTransactions` por injeção e Ledger recebe `OrganizersPortV1` por injeção.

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

## Ordem exigida entre reações (contrato de eventos)

- `OrganizerDeleted`: Categories (U2) → Ledger (U4) → IncomeSplit (U6), publicado enquanto quem chama ainda é dono ativo e **antes** de apagar vínculos e organizador (as rendas e cotas congeladas apontam para os vínculos).
- `AccountDeleted`: Organizers (U3) → cartões ("Ledger (U4)"); Organizers marca `app.account_deleting = on` na transação, o que libera `delete_sole_organizer_on_account_deletion`, o esvaziamento de `installment_purchase.card_id` e `delete_my_account`.
- `MembershipEnded`: só IncomeSplit (U6), na mesma transação em que `app.end_membership` encerrou o vínculo (`ended_at = now()`).
