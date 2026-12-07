# Especificação de infraestrutura — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- o desenho não funcional de U2: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md` (com o desvio D-01), `observability-design.md` e `logical-components.md`;
- `functional-spec.md` de U2;
- `components.md` (ADR-016 e ADR-018) e `contract-summary` (contratos 1, 11 e 15);
- a especificação de infraestrutura de U1;
- `team.md` (Deployment) e `docs/operacao/ambientes.md`.

U2 não muda a infraestrutura. Ela usa a Vercel com as funções em `gru1` e os dois projetos Supabase em `sa-east-1`, como U1. O que muda é o conteúdo do banco, com uma migração que só acrescenta, e a conferência de homologação.

Não houve pergunta nesta etapa. A conferência de homologação segue a escolha feita em U1: uma passagem só de leitura, que não grava nada no ambiente.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções da Vercel (Next.js), sem mudança | NFR1.10 a NFR1.14 são atingidas sem cache nem processamento assíncrono (`performance-design.md`) |
| Rede | Navegador → Vercel (`gru1`) → pooler do Supabase (`sa-east-1`); o esquema `app` continua fora da API de dados | As funções restritas e a RLS só protegem se nenhum outro caminho chega ao banco |
| Armazenamento | Duas tabelas novas no PostgreSQL de cada ambiente: `app.income_source_adjustment` (chave `(source_id, month)`) e `app.income_one_off` (índice `(person_id, received_on)` e chave única `(person_id, idempotency_key)`) | NFR1.15, NFR3.7, NFR3.10 |
| Ambientes | Local (Supabase do `npm run db:start`), homologação (`develop`) e produção (`main`), com a mesma estrutura | Regra do time; a produção só recebe U2 junto com as quatro fatias |
| Infraestrutura como código | A migração nova em `supabase/migrations/`; `supabase/config.jsonc` e `vercel.json` não mudam | Não há recurso novo para descrever |
| Dimensionamento | Planos gratuitos, sem mudança. Com o volume de referência (6.000 avulsas por pessoa), uma pessoa ocupa menos de 1 MB nas tabelas novas | Escala por pessoa (`scalability-design.md`) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| PostgreSQL do Supabase | database | A migração de U2 cria as duas tabelas, com RLS forçada, privilégios por coluna e índices. Troca por `create or replace` os corpos de `app.person_month_incomes`, `app.month_split`, `app.freeze_split_on_exit` e `app.delete_my_income_on_account_deletion`, sem mudar assinaturas nem privilégios (D-01). Cria `app.my_month_split_targets`, com `execute` só para `authenticated` | Aplicada pelo `supabase db push` no merge; uma transação só; nenhuma função é solta |
| PostgreSQL do Supabase (local e CI) | database | `pg_stat_statements` para os testes de NFR1.16 a NFR1.18, ativado na sessão do teste como em U1 | Só nos testes |
| Vercel | compute | Sem variável nova; região `gru1` em `vercel.json` | NFR4.2, NFR5.2 |
| Supabase Auth | — | Sem mudança | — |
| Brevo (SMTP) | — | Sem mudança | U2 não envia email |

## Recursos compartilhados

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Tabelas de ajustes e de avulsas | U2 (PersonalIncome) | U4 (saldo), pela porta | `PersonalIncomePortV1` (`getMonthIncome`, `getMonthlyIncomeTotals`); a Divisão lê os ajustes só por `app.person_month_incomes` |
| `app.person_month_incomes` | U1 (PersonalIncome), corpo trocado por U2 | IncomeSplit (`app.month_split`, `app.freeze_split_on_exit`) | Interna: nenhum papel tem `execute` (NFR2.10) |
| `app.my_month_split_targets` | U2 (IncomeSplit) | WebApp (R4); U4 pode reusar no painel | `execute` só para `authenticated`; devolve só nome do organizador e se o mês está congelado |
| A linha do perfil como trava por pessoa | U1 | O salvar de R4, o encerramento de fonte e o congelamento | `for no key update` |

## Travas

A ordem única de U1 não muda: primeiro o vínculo, depois os perfis em ordem crescente de id. As escritas de U2 tomam só a trava do próprio perfil e nenhuma trava de vínculo:
- o salvar de R4;
- o "Voltar ao padrão" sozinho;
- o encerramento de fonte com a limpeza dos ajustes;
- as avulsas, que não precisam de trava, porque a chave única decide a repetição.

Por isso, U2 não cria ciclo de travas com o congelamento (NFR3.9).
