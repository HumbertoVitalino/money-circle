# Estrutura do código

## Árvore principal

```text
./
├── src/
│   ├── proxy.ts                 # proxy do Next.js 16: correlação, origem, sessão, aceite
│   ├── platform/                # infraestrutura transversal
│   │   ├── db/                  # schema.ts, client.ts, person-transaction.ts, server-call.ts, errors.ts
│   │   ├── events/              # bus.ts, events.v1.ts, registry.ts, catalog.asyncapi.yaml
│   │   ├── auth/                # identity.ts, cookies.ts, supabase-server.ts, next-cookies.ts
│   │   ├── http/                # origin.ts, security-headers.ts
│   │   ├── rate-limit/          # limiter.ts, keys.ts
│   │   └── log/                 # logger.ts, observe.ts
│   ├── shared-kernel/           # money.ts, month-ref.ts, result.ts, format-brl.ts, amount-input.ts, contracts/result.v1.ts
│   ├── account/                 # domain/, application/, infrastructure/, contracts/, legal/
│   ├── organizers/              # domain/, application/, infrastructure/, contracts/
│   ├── categories/              # domain/, application/, infrastructure/, contracts/
│   ├── ledger/                  # domain/, application/, infrastructure/, contracts/
│   ├── income-split/            # domain/, application/, infrastructure/
│   ├── monthly-overview/        # domain/, application/, contracts/
│   ├── app/                     # App Router
│   │   ├── _server/             # composição por requisição (casos de uso sobre a transação)
│   │   ├── (app)/               # telas autenticadas: inicio, resumo, divisao, membros, lancamentos/[id], perfil/*
│   │   ├── (auth)/              # entrar, criar-conta, recuperar-senha
│   │   ├── auth/                # confirmar, google, recuperar, sair (route handlers)
│   │   ├── convite/, antes-de-comecar/, nova-senha/
│   │   ├── api/saude/           # saúde geral, configuração e email
│   │   └── termos-de-uso/, politica-de-privacidade/
│   ├── ui-kit/                  # componentes, tokens.css, contracts/extension-points.v1.ts, registrations/u1..u7.ts
│   ├── components/ui/, lib/     # gerados pelo shadcn/ui
│   └── testing/                 # dublês em memória e harnesses (só testes)
├── supabase/
│   ├── migrations/              # *_uN_*.sql (geradas) + *_uN_*_security.sql (à mão) + meta/
│   ├── config.jsonc             # stack local (Postgres 17, Auth, mail catcher)
│   └── templates/               # emails de confirmação e recuperação
├── tests/                       # integração (Vitest, Supabase local): u1..u7 e support/
├── e2e/                         # Playwright: u1..u7, support/ e homologacao/
├── scripts/                     # local-env, verify, auth config, backup, ops:redelete, seed-demo
├── docs/operacao/               # ambientes, backup, liberação, observabilidade, segredos, volta atrás
├── design-system/Orçabeto/      # protótipo do design system (tokens, previews)
└── .github/                     # ci.yml, deliver.yml, auth-config.yml, modelo de PR
```

## Organização por módulo de domínio

Cada módulo segue o mesmo esqueleto (organização por funcionalidade, não por camada global):

| Pasta | Classificação | Papel |
| --- | --- | --- |
| `domain/` | Service/UseCase puro e Model | Regras como funções puras que devolvem `Result`; sem I/O. |
| `application/` | Service/UseCase | Casos de uso que recebem dependências injetadas (repositórios, portas, `now`, `publish`) e rodam dentro de uma transação da pessoa. Inclui as reações a eventos (`on-*.ts`) e a implementação da porta do módulo (`*-port.ts`). |
| `infrastructure/` | Repository/DAO | Repositórios Drizzle criados sobre `PersonTx` (`createXRepository(tx)`), SQL cru quando os privilégios por coluna exigem listar só as colunas permitidas, e chamadas às funções restritas. |
| `contracts/` | Model (contrato) | Interfaces `*PortV1` versionadas, consumidas pelos outros módulos. |

Tamanho aproximado (linhas sem testes) e testes de unidade por módulo:

| Módulo | Linhas | Arquivos de teste |
| --- | --- | --- |
| `src/app` | 10.117 | 32 |
| `src/ui-kit` | 3.608 | 17 |
| `src/ledger` | 2.673 | 12 |
| `src/platform` | 2.261 | 12 |
| `src/testing` | 1.846 | 0 (é suporte) |
| `src/organizers` | 1.591 | 8 |
| `src/account` | 1.535 | 19 |
| `src/income-split` | 901 | 6 |
| `src/categories` | 638 | 5 |
| `src/monthly-overview` | 623 | 8 |
| `src/shared-kernel` | 378 | 6 |

## Classificação dos arquivos

| Categoria | Onde |
| --- | --- |
| Model/Entity | `src/platform/db/schema.ts` (todas as tabelas do schema `app`), tipos de registro nos repositórios, `src/*/contracts/*.v1.ts`, `src/platform/events/events.v1.ts` |
| Controller/Handler | `src/app/**/actions.ts` e `*-actions.ts` (Server Actions finas), `src/app/**/*-handlers.ts` (validação zod, origem, `observe`, mapeamento de `Result`), `src/app/**/route.ts` |
| Service/UseCase | `src/*/application/*.ts`, `src/*/domain/*.ts`, `src/app/_server/*-use-cases.ts` (composição) |
| Repository/DAO | `src/*/infrastructure/*-repository.ts`, `src/ledger/infrastructure/ledger-cleanup.ts`, `src/income-split/infrastructure/split-repository.ts` |
| Utility/Helper | `src/shared-kernel/*`, `src/app/(app)/messages.ts` (textos pt-BR), `src/ui-kit/TransactionRow/group-by-day.ts`, `src/ui-kit/BalanceCard/balance-text.ts` |
| Configuration | arquivos da raiz, `supabase/config.jsonc`, `src/platform/http/security-headers.ts`, `src/ui-kit/extension-registry.ts` |
| Middleware | `src/proxy.ts`, `src/platform/log/observe.ts`, `src/platform/http/origin.ts`, `src/platform/rate-limit/` |
| Test | `src/**/*.test.ts(x)`, `tests/integration/**`, `e2e/**`, `scripts/*.test.mjs`, `src/testing/**`, `src/platform/db/testing/fake-postgres.ts` |
| Migration | `supabase/migrations/*.sql` e `meta/*.json` |
| Static/Asset | `src/app/globals.css`, `src/ui-kit/tokens.css`, `src/account/legal/**/*.md`, `supabase/templates/*.html`, `design-system/**` |

## Padrões de código recorrentes

- **`Result<T>`** (contrato 7) em todo o domínio: `ok(value)` ou `fail(code, reason, fields?)`, com `reason` como chave estável e sem dado pessoal. Exceções ficam para defeitos (dependência faltando, resposta inesperada do banco).
- **Injeção de dependências por objeto** (`deps`), inclusive `now` e `newId`, o que permite testes de unidade sobre os dublês em memória.
- **Composição por requisição** em `src/app/_server`: `servicesFor(tx, personId)` cria repositórios e portas sobre a mesma transação; `splitDepsFor` acrescenta os do IncomeSplit.
- **Server Action fina → handler testável**: a ação só junta `requestMeta`, cookies e identidade; o handler faz o resto e é testado sem Next.js.
- **Observabilidade padronizada**: `observe(route, …)` registra uma linha de log sem dados pessoais e a métrica `private.record_metric` depois da resposta; `reportCount` para contagens (meses garantidos, meses congelados).
- **Pontos de extensão por unidade**: abas (`OrganizerTabV1` com `visibleWhen`), itens do Perfil (`ProfileItemV1`), seções do formulário (`TransactionFormSectionV1`) e marcas (`TransactionMarkV1`) em `src/ui-kit/registrations/uN.ts`, agregados em `extension-registry.ts`.
- **Rastreabilidade em comentário**: cabeçalho de cada arquivo cita a unidade e as regras (BR, FR, NFR, ADR) que implementa.
- **Nomes**: código e comentários em inglês; textos de interface em pt-BR; pastas de componentes em PascalCase; tokens e assets em kebab-case.

## Arquivos centrais para a intenção 261206-account-income-evolution

| Assunto | Arquivos |
| --- | --- |
| Renda e divisão | `src/income-split/**`, `src/app/_server/income-split-*.ts`, `src/app/(app)/split-*.ts`, `src/app/(app)/divisao/**`, `src/ui-kit/IncomeDialog/`, `src/ui-kit/SplitPanel/`, `src/ui-kit/PendingIncomeBanner/`, `supabase/migrations/20261203200843_u6_income_split.sql`, `supabase/migrations/20261203200900_u6_income_split_security.sql` |
| Marca de divisão | `src/ledger/domain/transaction-rules.ts` (`resolveSplitMode`), `src/ledger/application/change-split-mode.ts`, `src/ui-kit/SplitMode/SplitModeSection.tsx`, `src/ui-kit/registrations/u6.ts` |
| Cartões e parcelas | `src/account/domain/card.ts`, `src/account/application/manage-cards.ts`, `src/account/infrastructure/card-repository.ts`, `src/ledger/domain/installment-rules.ts`, `src/ledger/infrastructure/installment-purchase-repository.ts`, `src/app/(app)/perfil/cartoes/**`, `src/ui-kit/CardDialog/`, `supabase/migrations/20261203025700_u4_ledger_security.sql` |
| Recorrentes | `src/ledger/domain/recurring-rules.ts`, `src/ledger/application/manage-recurring.ts`, `src/ledger/infrastructure/recurring-series-repository.ts`, `src/app/(app)/perfil/recorrentes/**` |
| Organizadores e vínculos | `src/organizers/**`, `supabase/migrations/20261129205800_u3_organizers_security.sql` |
| Início, abas e seletor | `src/app/(app)/inicio/**`, `src/app/_server/overview-use-cases.ts`, `src/app/_server/use-cases.ts`, `src/ui-kit/OrganizerTabs/`, `src/ui-kit/OrganizerSwitcher/`, `src/app/(app)/SwitchArea.tsx`, `src/ui-kit/BalanceCard/` |
| Perfil | `src/app/(app)/perfil/page.tsx`, `src/ui-kit/registrations/*.ts` (`ProfileItemV1`) |
| RLS e funções | `supabase/migrations/*_security.sql` |
